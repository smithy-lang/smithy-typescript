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
import { hasOwn } from "@smithy/core/serde";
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

import type { SchemaFrameworkException } from "../../validation/errors";
import {
  defineErrorProperty,
  getErrorMessage,
  getErrorName,
  getModeledErrorBody,
  resolveErrorSchema,
} from "../error-schema";
import { resolveErrorStatusCode } from "../error-status";
import type { HttpServerProtocolOptions } from "../layer-0-interface-and-base/HttpServerProtocol";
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
  private readonly errorSerializer = new JsonShapeSerializer2({ ...REST_JSON_SETTINGS, ownPropertiesOnly: true });
  private readonly errorHeaderSerializer = new ToStringShapeSerializer({
    httpBindings: true,
    timestampFormat: { useTrait: true, default: 6 },
  });
  protected serializer: ShapeSerializer<Uint8Array> = this.codec.createSerializer();
  protected deserializer: ShapeDeserializer<Uint8Array> = this.codec.createDeserializer() as ShapeDeserializer<any>;
  protected stringDeserializer: FromStringShapeDeserializer = new FromStringShapeDeserializer(REST_JSON_SETTINGS);

  public constructor(options: HttpServerProtocolOptions) {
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

  protected override serializeFrameworkException(error: SchemaFrameworkException): IHttpResponse {
    if (error.name !== "ValidationException") {
      return super.serializeFrameworkException(error);
    }
    this.serializer.write(15 satisfies DocumentSchema, {
      message: error.message ?? error.name,
      ...(error.fieldList ? { fieldList: error.fieldList } : {}),
    });
    return new HttpResponse({
      statusCode: error.statusCode,
      headers: { "content-type": this.getDefaultContentType(), "x-amzn-errortype": error.name },
      body: this.serializer.flush(),
    });
  }

  /**
   * Serializes an operation error as a restJson1 error response.
   */
  protected override async serializeError<E extends Error>(
    _operationSchema: StaticOperationSchema,
    context: SerdeFunctions,
    error: E,
    errorSchema = resolveErrorSchema(error)
  ): Promise<IHttpResponse> {
    const errorName = errorSchema?.[2] ?? getErrorName(error);
    const response = new HttpResponse({
      statusCode: resolveErrorStatusCode(error, errorSchema),
      headers: {},
      body: undefined,
    });
    this.errorSerializer.setSerdeContext(context);
    if (errorSchema) {
      this.errorHeaderSerializer.setSerdeContext(context);
      this.writeModeledError(errorSchema, error, response);
    } else {
      const message = getErrorMessage(error);
      this.errorSerializer.write(15 satisfies DocumentSchema, message ? { message } : {});
      response.body = this.errorSerializer.flush();
      defineErrorProperty(response.headers, "content-type", this.getDefaultContentType());
    }
    defineErrorProperty(response.headers, "x-amzn-errortype", errorName);
    return response;
  }

  private writeModeledError(schema: StaticErrorSchema, error: Error, response: IHttpResponse): void {
    const { headers } = response;
    const ns = NormalizedSchema.of(schema);
    const members = getModeledErrorBody(schema, error, REST_JSON_SETTINGS.jsonName);
    const document: Record<string, unknown> = {};
    let payload: NormalizedSchema | undefined;

    for (const [name, member] of ns.structIterator()) {
      const traits = member.getMergedTraits();
      const value = hasOwn(members, name) ? members[name] : undefined;
      if (traits.httpPayload) {
        payload = member;
      } else if (value != null) {
        if (traits.httpHeader) {
          this.errorHeaderSerializer.write(member, value);
          const key = traits.httpHeader.toLowerCase();
          defineErrorProperty(headers, key, this.errorHeaderSerializer.flush());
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
            const headerName = (traits.httpPrefixHeaders + key).toLowerCase();
            defineErrorProperty(headers, headerName, this.errorHeaderSerializer.flush());
          }
        } else if (!traits.httpResponseCode) {
          defineErrorProperty(document, name, value);
        }
      }
    }

    if (!payload) {
      if (Object.keys(document).length || !hasOwn(headers, "content-type")) {
        defineErrorProperty(headers, "content-type", this.getDefaultContentType());
      }
      this.errorSerializer.write(schema, document);
      response.body = this.errorSerializer.flush();
      return;
    }

    const payloadName = payload.getMemberName();
    const value = hasOwn(members, payloadName) ? members[payloadName] : undefined;
    if (value == null) {
      return;
    }
    if (!hasOwn(headers, "content-type")) {
      const contentType =
        payload.getMergedTraits().mediaType ??
        (payload.isStringSchema()
          ? "text/plain"
          : payload.isBlobSchema()
            ? "application/octet-stream"
            : this.getDefaultContentType());
      defineErrorProperty(headers, "content-type", contentType);
    }
    this.errorSerializer.write(payload, value);
    response.body = this.errorSerializer.flush();
  }
}
