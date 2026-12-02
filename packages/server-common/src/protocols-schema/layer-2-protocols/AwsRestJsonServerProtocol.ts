/*
 * Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
 * SPDX-License-Identifier: Apache-2.0
 */

import { JsonCodec2 } from "@aws-sdk/core/protocols";
import {
  FromStringShapeDeserializer,
  HttpResponse,
  JsonShapeSerializer2,
  ToStringShapeSerializer,
} from "@smithy/core/protocols";
import { NormalizedSchema } from "@smithy/core/schema";
import type {
  DocumentSchema,
  HttpResponse as IHttpResponse,
  SerdeFunctions,
  ShapeDeserializer,
  ShapeSerializer,
  StaticErrorSchema,
  StaticOperationSchema,
} from "@smithy/types";

import { getErrorMessage, getErrorName, getModeledErrorBody, resolveErrorSchema } from "../error-schema";
import { resolveErrorStatusCode } from "../error-status";
import { RestServerProtocol } from "../layer-1-abstracts/RestServerProtocol";

/**
 * JSON settings for AWS restJson1.
 *
 * Per the spec, timestamps default to epoch-seconds in JSON payloads,
 * and the jsonName trait is honored for property naming.
 */
const REST_JSON_SETTINGS = {
  timestampFormat: {
    useTrait: true,
    default: 7 as const, // epoch-seconds
  },
  jsonName: true,
} as const;

/**
 * Server protocol implementation for AWS restJson1.
 *
 * Uses JSON serialization for request/response bodies with HTTP binding traits
 * for routing members across path, query, headers, and body.
 *
 * The `X-Amzn-Errortype` response header contains the error shape name.
 *
 * @see https://smithy.io/2.0/aws/protocols/aws-restjson1-protocol.html
 *
 * @public
 */
export class AwsRestJsonServerProtocol extends RestServerProtocol {
  private codec = new JsonCodec2(REST_JSON_SETTINGS);
  private readonly errorSerializer = new JsonShapeSerializer2(REST_JSON_SETTINGS);
  private readonly errorHeaderSerializer = new ToStringShapeSerializer({
    httpBindings: true,
    timestampFormat: { useTrait: true, default: 6 },
  });
  protected serializer: ShapeSerializer<Uint8Array> = this.codec.createSerializer();
  protected deserializer: ShapeDeserializer<Uint8Array> = this.codec.createDeserializer() as ShapeDeserializer<any>;
  protected stringDeserializer: FromStringShapeDeserializer = new FromStringShapeDeserializer(REST_JSON_SETTINGS);

  public constructor(options: { defaultNamespace: string }) {
    super(options);
  }

  public override getShapeId(): string {
    return "aws.protocols#restJson1";
  }

  protected override getDefaultContentType(): string {
    return "application/json";
  }

  /**
   * Sets serde context on the codec and string deserializer.
   */
  public override setSerdeContext(serdeContext: SerdeFunctions): void {
    super.setSerdeContext(serdeContext);
    this.codec.setSerdeContext(serdeContext);
    this.stringDeserializer.setSerdeContext(serdeContext);
  }

  /**
   * Serializes an operation error as a restJson1 error response.
   */
  protected override async serializeError<E extends Error>(
    _operationSchema: StaticOperationSchema,
    context: SerdeFunctions,
    error: E
  ): Promise<IHttpResponse> {
    const errorSchema = resolveErrorSchema(error);
    const errorName = getErrorName(error);
    const response = new HttpResponse({
      statusCode: resolveErrorStatusCode(error, errorSchema),
      headers: Object.create(null),
      body: undefined,
    });
    this.errorSerializer.setSerdeContext(context);
    if (errorSchema) {
      this.errorHeaderSerializer.setSerdeContext(context);
      await this.writeModeledError(errorSchema, error, response);
    } else {
      const message = getErrorMessage(error);
      this.errorSerializer.write(15 satisfies DocumentSchema, message ? { message } : {});
      response.body = this.errorSerializer.flush();
      response.headers["content-type"] = this.getDefaultContentType();
    }
    response.headers["x-amzn-errortype"] = errorName;
    return response;
  }

  private async writeModeledError(schema: StaticErrorSchema, error: Error, response: IHttpResponse): Promise<void> {
    const { headers } = response;
    const ns = NormalizedSchema.of(schema);
    const members = getModeledErrorBody(schema, error);
    const document: Record<string, unknown> = Object.create(null);
    let payload: NormalizedSchema | undefined;

    for (const [name, member] of ns.structIterator()) {
      const traits = member.getMergedTraits();
      const value = members[name];
      if (traits.httpPayload) {
        payload = member;
      } else if (value != null) {
        if (traits.httpHeader) {
          this.errorHeaderSerializer.write(member, value);
          headers[traits.httpHeader.toLowerCase()] = this.errorHeaderSerializer.flush();
        } else if (typeof traits.httpPrefixHeaders === "string") {
          const entry = member.getValueSchema();
          // Map values need a header binding for list quoting and media type encoding.
          const headerValue = NormalizedSchema.of([
            3,
            "",
            "PrefixHeader",
            0,
            ["value"],
            [[entry.getSchema(), { ...entry.getMergedTraits(), httpHeader: "value" }]],
          ]).getMemberSchema("value");
          for (const [key, item] of Object.entries(value)) {
            this.errorHeaderSerializer.write(headerValue, item);
            headers[(traits.httpPrefixHeaders + key).toLowerCase()] = this.errorHeaderSerializer.flush();
          }
        } else if (!traits.httpResponseCode) {
          document[name] = value;
        }
      }
    }

    if (!payload) {
      if (Object.keys(document).length || headers["content-type"] === undefined) {
        headers["content-type"] = this.getDefaultContentType();
      }
      this.errorSerializer.write(schema, document);
      response.body = this.errorSerializer.flush();
      return;
    }

    const value = members[payload.getMemberName()];
    if (value == null) {
      return;
    }
    if (payload.isStreaming()) {
      if (payload.isStructSchema()) {
        headers["content-type"] = "application/vnd.amazon.eventstream";
        response.body = await this.serializeEventStream({ eventStream: value, responseSchema: ns });
      } else {
        response.body = value;
      }
      return;
    }
    headers["content-type"] ??=
      payload.getMergedTraits().mediaType ??
      (payload.isStringSchema()
        ? "text/plain"
        : payload.isBlobSchema()
          ? "application/octet-stream"
          : this.getDefaultContentType());
    this.errorSerializer.write(payload, value);
    response.body = this.errorSerializer.flush();
  }
}
