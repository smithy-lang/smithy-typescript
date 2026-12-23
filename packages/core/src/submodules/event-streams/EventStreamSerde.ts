import { hasOwn } from "@smithy/core/transport";
import { type NormalizedSchema, TypeRegistry } from "@smithy/core/schema";
import { fromUtf8, toUtf8 } from "@smithy/core/serde";
import type {
  DocumentSchema,
  EventStreamMarshaller,
  Message as EventStreamMessage,
  HttpRequest as IHttpRequest,
  HttpResponse as IHttpResponse,
  MessageHeaderValue,
  MessageHeaders,
  SerdeFunctions,
  ShapeDeserializer,
  ShapeSerializer,
  StaticErrorSchema,
  StaticStructureSchema,
} from "@smithy/types";

import { Int64 } from "./eventstream-codec/Int64";

/**
 * Separated module for async mixin of EventStream serde capability.
 * This is used by the HttpProtocol base class from \@smithy/core/protocols.
 *
 * @public
 */
export class EventStreamSerde {
  private readonly marshaller: EventStreamMarshaller;
  private readonly serializer: ShapeSerializer<string | Uint8Array>;
  private readonly deserializer: ShapeDeserializer<string | Uint8Array>;
  private readonly serdeContext?: SerdeFunctions;
  private readonly defaultContentType: string;
  private readonly compositeErrorRegistry?: TypeRegistry;

  /**
   * Properties are injected by the HttpProtocol.
   */
  public constructor({
    marshaller,
    serializer,
    deserializer,
    serdeContext,
    defaultContentType,
    compositeErrorRegistry,
  }: {
    marshaller: EventStreamMarshaller;
    serializer: ShapeSerializer<string | Uint8Array>;
    deserializer: ShapeDeserializer<string | Uint8Array>;
    serdeContext?: SerdeFunctions;
    defaultContentType: string;
    compositeErrorRegistry?: TypeRegistry;
  }) {
    this.marshaller = marshaller;
    this.serializer = serializer;
    this.deserializer = deserializer;
    this.serdeContext = serdeContext;
    this.defaultContentType = defaultContentType;
    this.compositeErrorRegistry = compositeErrorRegistry;
  }

  /**
   * @param eventStream - the iterable provided by the caller.
   * @param requestSchema - the schema of the event stream container (struct).
   * @param [initialRequest] - only provided if the initial-request is part of the event stream (RPC).
   *
   * @returns a stream suitable for the HTTP body of a request.
   */
  public async serializeEventStream({
    eventStream,
    requestSchema,
    initialRequest,
    initialMessageType,
  }: {
    eventStream: AsyncIterable<any>;
    requestSchema: NormalizedSchema;
    initialRequest?: any;
    /**
     * The :event-type header value for the initial message.
     * Defaults to "initial-request" (client→server).
     * Server→client should pass "initial-response".
     */
    initialMessageType?: string;
  }): Promise<IHttpRequest["body"] | Uint8Array> {
    const marshaller = this.marshaller;
    const eventStreamMember = requestSchema.getEventStreamMember();
    const unionSchema = requestSchema.getMemberSchema(eventStreamMember);

    const serializer = this.serializer;
    const defaultContentType = this.defaultContentType;

    const initialRequestMarker = Symbol("initialRequestMarker");

    const eventStreamIterable: AsyncIterable<any> = {
      async *[Symbol.asyncIterator]() {
        if (initialRequest) {
          const headers: MessageHeaders = {
            ":event-type": { type: "string", value: initialMessageType ?? "initial-request" },
            ":message-type": { type: "string", value: "event" },
            ":content-type": { type: "string", value: defaultContentType },
          };
          serializer.write(requestSchema, initialRequest);
          const body = serializer.flush();
          yield {
            [initialRequestMarker]: true,
            headers,
            body,
          };
        }

        for await (const page of eventStream) {
          yield page;
        }
      },
    };

    return marshaller.serialize(eventStreamIterable, (event: any): EventStreamMessage => {
      if (event[initialRequestMarker]) {
        return {
          headers: event.headers,
          body: event.body,
        };
      }

      let unionMember = "";
      for (const key in event) {
        if (!hasOwn(event, key)) {
          continue;
        }
        if (key !== "__type") {
          unionMember = key;
          break;
        }
      }
      const { additionalHeaders, body, eventType, explicitPayloadContentType, hasPayload } = this.writeEventBody(
        unionMember,
        unionSchema,
        event
      );

      const eventSchema = unionSchema.getMemberSchemas()[unionMember];
      const isError = Boolean(eventSchema?.isStructSchema() && eventSchema.getMergedTraits().error);

      const headers: MessageHeaders = {
        ...(isError
          ? {
              ":message-type": { type: "string", value: "exception" },
              ":exception-type": { type: "string", value: eventType },
            }
          : {
              ":event-type": { type: "string", value: eventType },
              ":message-type": { type: "string", value: "event" },
            }),
        ...(hasPayload
          ? { ":content-type": { type: "string", value: explicitPayloadContentType ?? defaultContentType } }
          : {}),
        ...additionalHeaders,
      };

      return {
        headers,
        body,
      };
    });
  }

  /**
   * @param response - http response from which to read the event stream.
   * @param unionSchema - schema of the event stream container (struct).
   * @param [initialResponseContainer] - provided and written to only if the initial response is part of the event stream (RPC).
   *
   * @returns the asyncIterable of the event stream for the end-user.
   */
  public async deserializeEventStream({
    response,
    responseSchema,
    initialResponseContainer,
    initialMessageType,
  }: {
    response: IHttpResponse;
    responseSchema: NormalizedSchema;
    initialResponseContainer?: any;
    /**
     * The :event-type header value to match as the initial message.
     * Defaults to "initial-response" (server→client).
     * Server-side deserialization of client requests should pass "initial-request".
     */
    initialMessageType?: string;
  }): Promise<AsyncIterable<{ [key: string]: any; $unknown?: unknown }>> {
    const marshaller = this.marshaller;
    const eventStreamMember = responseSchema.getEventStreamMember();
    const unionSchema = responseSchema.getMemberSchema(eventStreamMember);
    const memberSchemas = unionSchema.getMemberSchemas();

    const initialResponseMarker = Symbol("initialResponseMarker");

    const asyncIterable = marshaller.deserialize(response.body, async (event) => {
      let unionMember = "";
      for (const key in event) {
        if (!hasOwn(event, key)) {
          continue;
        }
        if (key !== "__type") {
          unionMember = key;
          break;
        }
      }

      const body = event[unionMember].body;

      if (unionMember === (initialMessageType ?? "initial-response")) {
        const dataObject = await this.deserializer.read(responseSchema, body);
        delete dataObject[eventStreamMember];
        return {
          [initialResponseMarker]: true,
          ...dataObject,
        };
      } else if (hasOwn(memberSchemas, unionMember)) {
        const eventStreamSchema = memberSchemas[unionMember];

        if (eventStreamSchema.isStructSchema()) {
          // check for event stream bindings
          const out = {} as any;
          let hasBindings = false;
          let hasExplicitPayload = false;

          for (const [name, member] of eventStreamSchema.structIterator()) {
            const { eventHeader, eventPayload } = member.getMergedTraits();
            hasBindings = hasBindings || Boolean(eventHeader || eventPayload);
            hasExplicitPayload = hasExplicitPayload || Boolean(eventPayload);
            if (eventPayload) {
              // https://smithy.io/2.0/spec/streaming.html#eventpayload-trait
              // structure > :test(member > :test(blob, string, structure, union))
              if (member.isBlobSchema()) {
                out[name] = body;
              } else if (member.isStringSchema()) {
                out[name] = (this.serdeContext?.utf8Encoder ?? toUtf8)(body);
              } else if (member.isStructSchema()) {
                out[name] = await this.deserializer.read(member, body);
              }
            } else if (eventHeader) {
              const value = event[unionMember].headers[name]?.value;
              if (value != null) {
                if (member.isNumericSchema()) {
                  if (value && typeof value === "object" && "bytes" in (value as Int64)) {
                    out[name] = BigInt(value.toString());
                  } else {
                    out[name] = Number(value);
                  }
                } else {
                  out[name] = value;
                }
              }
            }
          }

          if (hasBindings && !hasExplicitPayload && body.byteLength > 0) {
            // Members without event bindings form the implicit payload.
            const implicitPayload = await this.deserializer.read(eventStreamSchema, body);
            Object.assign(out, { ...implicitPayload, ...out });
          }

          return {
            [unionMember]: await this.readEventMember(eventStreamSchema, body, hasBindings, out),
          };
        }

        return {
          [unionMember]: await this.deserializer.read(eventStreamSchema, body),
        };
      } else {
        // todo(schema): This union convention is ignored by the event stream marshaller.
        // todo(schema): This should be returned to the user instead.
        // see "if (deserialized.$unknown) return;" in getUnmarshalledStream.ts
        return {
          $unknown: event,
        };
      }
    });

    const asyncIterator = asyncIterable[Symbol.asyncIterator]();
    const firstEvent = await asyncIterator.next();

    if (firstEvent.done) {
      return asyncIterable;
    }

    if (firstEvent.value?.[initialResponseMarker]) {
      // if the initial response is part of the event stream, we assume
      // that the response schema was provided because RpcProtocols are the only ones
      // that act in this way.
      if (!responseSchema) {
        throw new Error(
          "@smithy::core/protocols - initial-response event encountered in event stream but no response schema given."
        );
      }

      for (const key in firstEvent.value) {
        if (!hasOwn(firstEvent.value, key)) {
          continue;
        }
        initialResponseContainer[key] = firstEvent.value[key];
      }
    }

    return {
      async *[Symbol.asyncIterator]() {
        if (!firstEvent?.value?.[initialResponseMarker]) {
          yield firstEvent.value;
        }
        while (true) {
          const { done, value } = await asyncIterator.next();
          if (done) {
            break;
          }
          yield value;
        }
      },
    };
  }

  /**
   * Reads and returns an event member. For error schemas, resolves the registered
   * error constructor from the TypeRegistry and wraps the deserialized value
   * so that it can be thrown as a typed exception instance by the caller.
   */
  private async readEventMember(
    eventStreamSchema: NormalizedSchema,
    body: Uint8Array,
    hasBindings?: boolean,
    out?: any
  ): Promise<any> {
    let ErrCtor: any;
    const staticStructuralSchema = eventStreamSchema.getSchema() as StaticStructureSchema | StaticErrorSchema;
    if (Array.isArray(staticStructuralSchema) && staticStructuralSchema[0] === -3) {
      const namespace = staticStructuralSchema[1];
      const nsRegistry = TypeRegistry.for(namespace);
      this.compositeErrorRegistry?.copyFrom(nsRegistry);
      ErrCtor = (this.compositeErrorRegistry ?? nsRegistry)?.getErrorCtor(staticStructuralSchema);
    }

    const dataObject = hasBindings
      ? out
      : body.byteLength === 0
        ? {}
        : await this.deserializer.read(eventStreamSchema, body);

    // re: bytelength=0, this isn't correct w.r.t. the content-type,
    // since 0-length data is neither valid JSON nor CBOR,
    // but handles an existing compatibility issue in server-side implementations.

    if (ErrCtor) {
      const message = dataObject.message ?? dataObject.Message ?? "Unknown";
      const metadata = {} as { $fault?: string };
      const $fault = eventStreamSchema.getMergedTraits().error;
      if ($fault) {
        metadata.$fault = $fault;
      }
      return Object.assign(
        new ErrCtor({}),
        metadata,
        {
          message,
        },
        dataObject
      );
    }

    return dataObject;
  }

  /**
   * @param unionMember - member name within the structure that contains an event stream union.
   * @param unionSchema - schema of the union.
   * @param event
   *
   * @returns the event body (bytes) and event type (string).
   */
  private writeEventBody(unionMember: string, unionSchema: NormalizedSchema, event: any) {
    const serializer = this.serializer;
    let eventType = unionMember;
    let explicitPayloadMember = null as null | string;
    let explicitPayloadContentType: undefined | string;
    let hasPayload = true;

    const isKnownSchema = (() => {
      const struct = unionSchema.getSchema() as StaticStructureSchema;
      return struct[4].includes(unionMember);
    })();
    const additionalHeaders: MessageHeaders = {};

    if (!isKnownSchema) {
      // $unknown member
      const [type, value] = event[unionMember];
      eventType = type;
      serializer.write(15 satisfies DocumentSchema, value);
    } else {
      const eventSchema = unionSchema.getMemberSchema(unionMember);

      if (eventSchema.isStructSchema()) {
        for (const [memberName, memberSchema] of eventSchema.structIterator()) {
          const { eventHeader, eventPayload } = memberSchema.getMergedTraits();

          if (eventPayload) {
            explicitPayloadMember = memberName;
          } else if (eventHeader) {
            const value = event[unionMember][memberName];
            let type = "binary" as MessageHeaderValue["type"];
            let headerValue = value;
            if (memberSchema.isNumericSchema()) {
              if ((-2) ** 31 <= value && value <= 2 ** 31 - 1) {
                type = "integer";
                headerValue = Number(value);
              } else {
                type = "long";
                headerValue = value == null ? value : toInt64(value);
              }
            } else if (memberSchema.isTimestampSchema()) {
              type = "timestamp";
            } else if (memberSchema.isStringSchema()) {
              type = "string";
            } else if (memberSchema.isBooleanSchema()) {
              type = "boolean";
            }

            if (value != null) {
              additionalHeaders[memberName] = {
                type,
                value: headerValue,
              };
              delete event[unionMember][memberName];
            }
          }
        }

        let hasPayloadMembers = false;
        for (const [, memberSchema] of eventSchema.structIterator()) {
          if (!memberSchema.getMergedTraits().eventHeader) {
            hasPayloadMembers = true;
            break;
          }
        }

        if (!hasPayloadMembers) {
          // An event whose members are all headers is sent with no payload.
          hasPayload = false;
        } else if (explicitPayloadMember !== null) {
          const payloadSchema = eventSchema.getMemberSchema(explicitPayloadMember);
          if (payloadSchema.isBlobSchema()) {
            explicitPayloadContentType = "application/octet-stream";
          } else if (payloadSchema.isStringSchema()) {
            explicitPayloadContentType = "text/plain";
          }
          serializer.write(payloadSchema, event[unionMember][explicitPayloadMember]);
        } else {
          serializer.write(eventSchema, event[unionMember]);
        }
      } else if (eventSchema.isUnitSchema()) {
        serializer.write(eventSchema, {});
      } else {
        throw new Error("@smithy/core/event-streams - non-struct member not supported in event stream union.");
      }
    }

    const messageSerialization: string | Uint8Array = hasPayload
      ? (serializer.flush() ?? new Uint8Array())
      : new Uint8Array();

    const body =
      typeof messageSerialization === "string"
        ? (this.serdeContext?.utf8Decoder ?? fromUtf8)(messageSerialization)
        : messageSerialization;

    return {
      body,
      eventType,
      explicitPayloadContentType,
      additionalHeaders,
      hasPayload,
    };
  }
}

function toInt64(value: number | bigint): Int64 {
  if (typeof value === "bigint") {
    const bytes = new Uint8Array(8);
    new DataView(bytes.buffer).setBigInt64(0, value);
    return new Int64(bytes);
  }
  return Int64.fromNumber(value);
}
