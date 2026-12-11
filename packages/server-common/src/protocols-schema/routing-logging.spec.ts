import { HttpRequest } from "@smithy/core/protocols";
import type { Logger, StaticOperationSchema } from "@smithy/types";
import { describe, expect, it, vi } from "vitest";

import { AwsJsonRpcServerProtocol } from "./layer-2-protocols/AwsJsonRpcServerProtocol";
import { AwsRestJsonServerProtocol } from "./layer-2-protocols/AwsRestJsonServerProtocol";
import { SmithyRpcV2CborServerProtocol } from "./layer-2-protocols/SmithyRpcV2CborServerProtocol";
import { SmithyRpcV2JsonServerProtocol } from "./layer-2-protocols/SmithyRpcV2JsonServerProtocol";

function makeRequest(path: string, headers: Record<string, string> = {}): HttpRequest {
  return new HttpRequest({
    method: "POST",
    path,
    headers: { authorization: "private-token", ...headers },
    query: { privateQuery: "private-query" },
    body: "private-body",
  });
}

const operationSchema: StaticOperationSchema = [9, "test", "MyOp", { http: ["POST", "/items", 200] }, "unit", "unit"];
const operationSchemas = { MyOp: operationSchema };
const awsJson = new AwsJsonRpcServerProtocol({ defaultNamespace: "test" });
const cbor = new SmithyRpcV2CborServerProtocol({ defaultNamespace: "test" });
const rpcJson = new SmithyRpcV2JsonServerProtocol({ defaultNamespace: "test", serviceName: "MyService" });
const restJson = new AwsRestJsonServerProtocol({ defaultNamespace: "test" });

describe("protocol routing diagnostics", () => {
  it.each([
    {
      name: "missing AWS JSON target",
      protocol: awsJson,
      request: makeRequest("/"),
      message: "X-Amz-Target header not found while routing.",
    },
    {
      name: "malformed AWS JSON target",
      protocol: awsJson,
      request: makeRequest("/", { "x-amz-target": "private-target" }),
      message: "malformed X-Amz-Target header.",
    },
    {
      name: "unknown AWS JSON operation",
      protocol: awsJson,
      request: makeRequest("/", { "x-amz-target": "MyService.private-operation" }),
      message: "routed an unknown operation.",
    },
    {
      name: "invalid CBOR path",
      protocol: cbor,
      request: makeRequest("/private-path"),
      message: "request path not matched.",
    },
    {
      name: "unknown CBOR operation",
      protocol: cbor,
      request: makeRequest("/service/MyService/operation/private-operation"),
      message: "routed an unknown operation.",
    },
    {
      name: "invalid RPC JSON path",
      protocol: rpcJson,
      request: makeRequest("/private-path"),
      message: "request path not matched.",
    },
    {
      name: "wrong RPC JSON service",
      protocol: rpcJson,
      request: makeRequest("/service/private-service/operation/MyOp"),
      message: "request service name did not match.",
    },
    {
      name: "unknown RPC JSON operation",
      protocol: rpcJson,
      request: makeRequest("/service/MyService/operation/private-operation"),
      message: "routed an unknown operation.",
    },
    {
      name: "unmatched REST path",
      protocol: restJson,
      request: makeRequest("/private-path"),
      message: "request did not match an operation.",
    },
  ])("logs the reason for $name without logging request content", ({ protocol, request, message }) => {
    const logger = {
      debug: vi.fn(),
      info: vi.fn(),
      warn: vi.fn(),
      error: vi.fn(),
    } satisfies Logger;

    expect(protocol.route(request, operationSchemas, logger)).toBeUndefined();

    expect(logger.debug).toHaveBeenCalledExactlyOnceWith(
      `@smithy/server-common::${protocol.constructor.name}: ${message}`
    );
    expect(logger.info).not.toHaveBeenCalled();
    expect(logger.warn).not.toHaveBeenCalled();
    expect(logger.error).not.toHaveBeenCalled();
    expect(JSON.stringify(logger.debug.mock.calls)).not.toContain("private-");
  });
});
