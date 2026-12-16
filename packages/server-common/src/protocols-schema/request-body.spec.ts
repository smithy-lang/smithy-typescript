import { cbor } from "@smithy/core/cbor";
import { HttpRequest } from "@smithy/core/protocols";
import type { StaticOperationSchema, StaticStructureSchema } from "@smithy/types";
import { describe, expect, it, vi } from "vitest";

import { SchemaServiceHandler } from "../service-handler/SchemaServiceHandler";
import { createDefaultSerdeContext } from "../service-handler/serdeContext";
import { SerializationException } from "../validation/errors";
import type { HttpServerProtocol } from "./layer-0-interface-and-base/HttpServerProtocol";
import { AwsJsonRpcServerProtocol } from "./layer-2-protocols/AwsJsonRpcServerProtocol";
import { AwsRestJsonServerProtocol } from "./layer-2-protocols/AwsRestJsonServerProtocol";
import { SmithyRpcV2CborServerProtocol } from "./layer-2-protocols/SmithyRpcV2CborServerProtocol";
import { SmithyRpcV2JsonServerProtocol } from "./layer-2-protocols/SmithyRpcV2JsonServerProtocol";

const inputSchema: StaticStructureSchema = [3, "test", "Input", 0, ["name"], [0]];
const operationSchema: StaticOperationSchema = [
  9,
  "test",
  "CreateItem",
  { http: ["POST", "/items", 200] },
  () => inputSchema,
  "unit",
];
const jsonEncode = (value: unknown) => new TextEncoder().encode(JSON.stringify(value));
const jsonDecode = (bytes: Uint8Array) => JSON.parse(new TextDecoder().decode(bytes));
const options = { defaultNamespace: "test" };
const protocols: {
  name: string;
  create: () => HttpServerProtocol;
  path: string;
  headers: Record<string, string>;
  encode: (value: unknown) => Uint8Array;
  decode: (bytes: Uint8Array) => unknown;
}[] = [
  {
    name: "restJson1",
    create: () => new AwsRestJsonServerProtocol(options),
    path: "/items",
    headers: { "content-type": "application/json" },
    encode: jsonEncode,
    decode: jsonDecode,
  },
  ...[false, true].map((isVersion1_1) => ({
    name: isVersion1_1 ? "awsJson1_1" : "awsJson1_0",
    create: () => new AwsJsonRpcServerProtocol({ ...options, isVersion1_1 }),
    path: "/",
    headers: {
      "content-type": isVersion1_1 ? "application/x-amz-json-1.1" : "application/x-amz-json-1.0",
      "x-amz-target": "TestService.CreateItem",
    },
    encode: jsonEncode,
    decode: jsonDecode,
  })),
  {
    name: "rpcv2Json",
    create: () => new SmithyRpcV2JsonServerProtocol(options),
    path: "/service/TestService/operation/CreateItem",
    headers: { "content-type": "application/json", "smithy-protocol": "rpc-v2-json" },
    encode: jsonEncode,
    decode: jsonDecode,
  },
  {
    name: "rpcv2Cbor",
    create: () => new SmithyRpcV2CborServerProtocol(options),
    path: "/service/TestService/operation/CreateItem",
    headers: { "content-type": "application/cbor", "smithy-protocol": "rpc-v2-cbor" },
    encode: cbor.serialize,
    decode: cbor.deserialize,
  },
];

describe.each(protocols)("$name request bodies", ({ name, create, path, headers, encode, decode }) => {
  const makeRequest = (body?: Uint8Array) => new HttpRequest({ method: "POST", path, headers, body });

  const invalidBodies = [
    { description: "explicit null", body: encode(null) },
    ...(name === "rpcv2Cbor"
      ? [{ description: "CBOR undefined", body: new Uint8Array([0xf7]) }]
      : [{ description: "whitespace-padded null", body: new TextEncoder().encode(" \r\n null \t") }]),
  ];

  it.each(invalidBodies)("rejects $description with SerializationException", async ({ body }) => {
    const protocol = create();
    const context = createDefaultSerdeContext();
    protocol.setSerdeContext(context);

    await expect(protocol.deserializeRequest(operationSchema, context, makeRequest(body))).rejects.toBeInstanceOf(
      SerializationException
    );
  });

  it.each(invalidBodies)(
    "returns HTTP 400 without calling the operation handler for $description",
    async ({ body }) => {
      const operation = vi.fn(async () => ({}));
      const handler = new SchemaServiceHandler({
        protocols: [create()],
        operationSchemas: [operationSchema],
        handlers: { CreateItem: operation },
      });

      const response = await handler.handle({ request: makeRequest(body), identity: {}, userAttributes: new Map() });

      expect(response.statusCode).toBe(400);
      expect(decode(response.body)).toMatchObject({ __type: "SerializationException" });
      expect(operation).not.toHaveBeenCalled();
    }
  );

  it.each([
    { description: "missing body", body: undefined, expected: {} },
    { description: "empty body", body: new Uint8Array(0), expected: {} },
    { description: "empty structure", body: encode({}), expected: {} },
    { description: "structure with a member", body: encode({ name: "item" }), expected: { name: "item" } },
    { description: "null member", body: encode({ name: null }), expected: {} },
  ])("preserves $description", async ({ body, expected }) => {
    const protocol = create();
    const context = createDefaultSerdeContext();
    protocol.setSerdeContext(context);

    await expect(protocol.deserializeRequest(operationSchema, context, makeRequest(body))).resolves.toEqual(expected);
  });

  it.each([false, 0, "text", [], [1]].map((value) => ({ value })))(
    "preserves acceptance of the non-null body $value",
    async ({ value }) => {
      const protocol = create();
      const context = createDefaultSerdeContext();
      protocol.setSerdeContext(context);

      await expect(
        protocol.deserializeRequest(operationSchema, context, makeRequest(encode(value)))
      ).resolves.toBeDefined();
    }
  );
});

describe("restJson1 document payloads", () => {
  it.each([null, false, [], { name: "item" }].map((value) => ({ value })))(
    "preserves the document payload $value",
    async ({ value }) => {
      const payloadSchema: StaticStructureSchema = [3, "test", "PayloadInput", 0, ["body"], [[15, { httpPayload: 1 }]]];
      const payloadOperation: StaticOperationSchema = [9, "test", "PutDocument", 0, () => payloadSchema, "unit"];
      const protocol = new AwsRestJsonServerProtocol(options);
      const context = createDefaultSerdeContext();
      protocol.setSerdeContext(context);
      const request = new HttpRequest({
        method: "POST",
        path: "/document",
        headers: { "content-type": "application/json" },
        body: jsonEncode(value),
      });

      await expect(protocol.deserializeRequest(payloadOperation, context, request)).resolves.toEqual({ body: value });
    }
  );
});
