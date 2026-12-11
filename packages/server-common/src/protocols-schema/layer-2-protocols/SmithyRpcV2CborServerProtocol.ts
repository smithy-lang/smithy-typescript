import { CborCodec, CborShapeDeserializer2 } from "@smithy/core/cbor";
import { hasOwn } from "@smithy/core/serde";
import type {
  HttpRequest as IHttpRequest,
  HttpResponse as IHttpResponse,
  Logger,
  Schema,
  StaticOperationSchema,
} from "@smithy/types";
import type { HttpServerProtocolOptions } from "../layer-0-interface-and-base/HttpServerProtocol";
import { RpcServerProtocol } from "../layer-1-abstracts/RpcServerProtocol";
import { SerializationException } from "../../validation/errors";

const RPC_ROUTE = /\/service\/[^/]+\/operation\/([^/?]+)/;

/**
 * Server protocol implementation for Smithy RPCv2 CBOR.
 *
 * Uses CBOR serialization for request/response bodies.
 * Routing is path-based: /service/{ServiceName}/operation/{OperationName}
 *
 * @public
 */
export class SmithyRpcV2CborServerProtocol extends RpcServerProtocol {
  private codec = new CborCodec();
  protected serializer = this.codec.createSerializer();
  protected deserializer = this.codec.createDeserializer();

  public constructor(options: HttpServerProtocolOptions) {
    super(options);
  }

  /**
   * Enforces depth inside the CBOR decoder before it enters each container.
   * Decoder input errors produce a controlled client error. Internal errors retain their identity.
   */
  protected override readRequestBody(schema: Schema, bytes: Uint8Array): any {
    try {
      return this.deserializer.read(schema, bytes, this.maxNestingDepth);
    } catch (error) {
      if (CborShapeDeserializer2.isDecodingError(error)) {
        throw new SerializationException();
      }
      throw error;
    }
  }

  public override getShapeId(): string {
    return "smithy.protocols#rpcv2Cbor";
  }

  public override claim(request: IHttpRequest, logger?: Logger): boolean {
    const logPrefix = `@smithy/server-common::SmithyRpcV2CborServerProtocol`;
    if (this.getHeaderValue(request, "smithy-protocol") !== "rpc-v2-cbor") {
      logger?.debug?.(`${logPrefix}: smithy-protocol header not matched.`);
      return false;
    }

    logger?.debug?.(`${logPrefix}: protocol claimed.`);
    return true;
  }

  public override route(
    request: IHttpRequest,
    operationSchemas: Readonly<Record<string, StaticOperationSchema>>,
    logger?: Logger
  ): string | undefined {
    const logPrefix = `@smithy/server-common::SmithyRpcV2CborServerProtocol`;
    const match = RPC_ROUTE.exec(request.path);
    if (!match) {
      logger?.debug?.(`${logPrefix}: request path not matched.`);
      return undefined;
    }

    const requestedOperation = match[1];
    if (!requestedOperation) {
      logger?.debug?.(`${logPrefix}: request operation not found.`);
      return undefined;
    }

    const operationName = hasOwn(operationSchemas, requestedOperation) ? requestedOperation : undefined;
    logger?.debug?.(`${logPrefix}: routed ${operationName ? `operation ${operationName}` : "an unknown operation"}.`);
    return operationName;
  }

  protected override getDefaultContentType(): string {
    return "application/cbor";
  }

  /**
   * @override - Sets serde context on the codec and serializer/deserializer.
   */
  public override setSerdeContext(serdeContext: any): void {
    super.setSerdeContext(serdeContext);
    this.codec.setSerdeContext(serdeContext);
  }

  /**
   * @override - Validates protocol-specific request headers.
   *
   * Per the spec:
   * - Smithy-Protocol header MUST be present with value "rpc-v2-cbor".
   * - X-Amz-Target and X-Amzn-Target headers MUST NOT be present.
   */
  protected override validateContentType(request: IHttpRequest, allowEventStream = false): void {
    super.validateContentType(request, allowEventStream);
    this.validateProtocolHeaders(request);
  }

  /**
   * Validates protocol identity headers independently of Content-Type.
   * Called for all requests including event stream operations.
   */
  private validateProtocolHeaders(request: IHttpRequest): void {
    const smithyProtocol = this.getHeaderValue(request, "smithy-protocol");
    if (smithyProtocol !== "rpc-v2-cbor") {
      throw new SerializationException();
    }

    if (
      this.getHeaderValue(request, "x-amz-target") !== undefined ||
      this.getHeaderValue(request, "x-amzn-target") !== undefined
    ) {
      throw new SerializationException();
    }
  }

  /**
   * @override - For event stream operations, skip content-type validation but
   * still validate protocol identity headers.
   */
  public override async deserializeRequest<Input extends object>(
    operationSchema: any,
    context: any,
    request: IHttpRequest
  ): Promise<Input> {
    // Always validate protocol identity headers regardless of event stream.
    this.validateProtocolHeaders(request);
    return super.deserializeRequest(operationSchema, context, request);
  }

  /**
   * @override - Adds the smithy-protocol header to responses.
   */
  protected override async serializeSuccess<Output extends object>(
    operationSchema: any,
    context: any,
    output: Output
  ): Promise<IHttpResponse> {
    const response = await super.serializeSuccess(operationSchema, context, output);
    response.headers["smithy-protocol"] = "rpc-v2-cbor";
    return response;
  }

  /**
   * @override - Adds the smithy-protocol header to error responses.
   */
  protected override async serializeError<E extends Error>(
    operationSchema: any,
    context: any,
    error: E
  ): Promise<IHttpResponse> {
    const response = await super.serializeError(operationSchema, context, error);
    response.headers["smithy-protocol"] = "rpc-v2-cbor";
    return response;
  }

  /**
   * @override - Adds the smithy-protocol header to framework error responses.
   */
  protected override serializeFrameworkException(error: any): IHttpResponse {
    const response = super.serializeFrameworkException(error);
    response.headers["smithy-protocol"] = "rpc-v2-cbor";
    return response;
  }
}
