import { describe, expect, it, vi } from "vitest";
import type { StaticOperationSchema } from "@smithy/types";
import { CborCodec, CborShapeDeserializer2, cbor } from "@smithy/core/cbor";
import { EventStreamCodec } from "@smithy/core/event-streams";
import { HttpRequest, JsonCodec2 } from "@smithy/core/protocols";
import { fromUtf8, toUtf8 } from "@smithy/core/serde";
import { SchemaServiceHandler } from "../service-handler/SchemaServiceHandler";
import { AwsRestJsonServerProtocol } from "./layer-2-protocols/AwsRestJsonServerProtocol";
import { SmithyRpcV2JsonServerProtocol } from "./layer-2-protocols/SmithyRpcV2JsonServerProtocol";
import { AwsJsonRpcServerProtocol } from "./layer-2-protocols/AwsJsonRpcServerProtocol";
import { SmithyRpcV2CborServerProtocol } from "./layer-2-protocols/SmithyRpcV2CborServerProtocol";
import type { HttpServerProtocol } from "./layer-0-interface-and-base/HttpServerProtocol";
import { SerializationException } from "../validation/errors";

const input: any = [3, "nesting.test", "Input", 0, ["name"], [0]];
const operation: StaticOperationSchema = [
  9,
  "nesting.test",
  "Op",
  { http: ["POST", "/service/Service/operation/Op", 200] },
  () => input,
  "unit",
];
const context: any = { streamCollector: async (body: Uint8Array) => body };

function request(body: Uint8Array, headers: Record<string, string>) {
  return new HttpRequest({ method: "POST", path: "/service/Service/operation/Op", headers, query: {}, body });
}

describe("server request nesting depth", () => {
  it("rejects two million JSON array levels under an unmodeled member before parsing", async () => {
    const protocol = new AwsJsonRpcServerProtocol({ defaultNamespace: "nesting.test" });
    protocol.setSerdeContext(context);
    const body = new TextEncoder().encode('{"unknown":' + "[".repeat(2_000_000) + "0" + "]".repeat(2_000_000) + "}");
    const read = vi.spyOn(protocol["deserializer"], "read");
    await expect(protocol.deserializeRequest(operation, context, request(body, {}))).rejects.toBeInstanceOf(
      SerializationException
    );
    expect(read).not.toHaveBeenCalled();
  }, 30_000);

  it("rejects recursive CBOR under an unmodeled member before decoding", async () => {
    const protocol = new SmithyRpcV2CborServerProtocol({ defaultNamespace: "nesting.test" });
    protocol.setSerdeContext(context);
    const body = Uint8Array.from([
      0xa1,
      0x67,
      ...new TextEncoder().encode("unknown"),
      ...new Array(20_000).fill(0x81),
      0xf6,
    ]);
    const read = vi.spyOn(protocol["deserializer"], "read");
    await expect(
      protocol.deserializeRequest(operation, context, request(body, { "smithy-protocol": "rpc-v2-cbor" }))
    ).rejects.toBeInstanceOf(SerializationException);
    expect(read).toHaveBeenCalledWith(expect.anything(), body);
  });
});

const jsonProtocols: {
  name: string;
  create: (maxNestingDepth?: number) => HttpServerProtocol;
  headers: Record<string, string>;
}[] = [
  {
    name: "restJson1",
    create: (maxNestingDepth?: number) =>
      new AwsRestJsonServerProtocol({ defaultNamespace: "nesting.test", maxNestingDepth }),
    headers: {},
  },
  {
    name: "awsJson1_0",
    create: (maxNestingDepth?: number) =>
      new AwsJsonRpcServerProtocol({ defaultNamespace: "nesting.test", maxNestingDepth }),
    headers: { "x-amz-target": "Service.Op" },
  },
  {
    name: "awsJson1_1",
    create: (maxNestingDepth?: number) =>
      new AwsJsonRpcServerProtocol({ defaultNamespace: "nesting.test", maxNestingDepth, isVersion1_1: true }),
    headers: { "x-amz-target": "Service.Op" },
  },
  {
    name: "rpcv2Json",
    create: (maxNestingDepth?: number) =>
      new SmithyRpcV2JsonServerProtocol({ defaultNamespace: "nesting.test", maxNestingDepth }),
    headers: { "smithy-protocol": "rpc-v2-json" },
  },
];
const nestedJson = (arrays: number) =>
  fromUtf8('{"name":"ok","unknown":' + "[".repeat(arrays) + "0" + "]".repeat(arrays) + "}");

describe.each(jsonProtocols)("$name depth enforcement", ({ create, headers }) => {
  it("accepts exactly 1000 levels and rejects level 1001 before the codec reads", async () => {
    const protocol = create();
    protocol.setSerdeContext(context);
    await expect(protocol.deserializeRequest(operation, context, request(nestedJson(999), headers))).resolves.toEqual({
      name: "ok",
    });
    const read = vi.spyOn(protocol["deserializer"], "read");
    await expect(
      protocol.deserializeRequest(operation, context, request(nestedJson(1000), headers))
    ).rejects.toBeInstanceOf(SerializationException);
    expect(read).not.toHaveBeenCalled();
  });

  it("applies lower and higher configured limits", async () => {
    for (const limit of [1, 2, 1200]) {
      const protocol = create(limit);
      protocol.setSerdeContext(context);
      await expect(
        protocol.deserializeRequest(operation, context, request(nestedJson(limit - 1), headers))
      ).resolves.toEqual({ name: "ok" });
      await expect(
        protocol.deserializeRequest(operation, context, request(nestedJson(limit), headers))
      ).rejects.toBeInstanceOf(SerializationException);
    }
  });

  it("returns HTTP 400 without calling the operation handler", async () => {
    const handle = vi.fn(async () => ({}));
    const handler = new SchemaServiceHandler({
      protocols: [create()],
      operationSchemas: [operation],
      handlers: { Op: handle },
    });
    const response = await handler.handle({
      request: new HttpRequest(request(nestedJson(1000), headers)),
      identity: {},
      userAttributes: new Map(),
    });
    expect(response.statusCode).toBe(400);
    expect(JSON.parse(toUtf8(response.body as Uint8Array)).__type).toBe("SerializationException");
    expect(handle).not.toHaveBeenCalled();
  });

  it.each([0, -1, 1.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1])("rejects invalid limit %s", (limit) => {
    expect(() => create(limit)).toThrow(RangeError);
  });
});

describe("REST payloads", () => {
  function payloadOperation(schema: any): StaticOperationSchema {
    const payloadInput: any = [3, "nesting.test", "PayloadInput", 0, ["payload"], [[schema, { httpPayload: 1 }]]];
    return [9, "nesting.test", "Op", { http: ["POST", "/", 200] }, () => payloadInput, "unit"];
  }

  it("checks a document payload before parsing", async () => {
    const protocol = new AwsRestJsonServerProtocol({ defaultNamespace: "nesting.test", maxNestingDepth: 2 });
    protocol.setSerdeContext(context);
    const op = payloadOperation(15);
    await expect(protocol.deserializeRequest(op, context, request(fromUtf8("[[0]]"), {}))).resolves.toEqual({
      payload: [[0]],
    });
    await expect(protocol.deserializeRequest(op, context, request(fromUtf8("[[[0]]]"), {}))).rejects.toBeInstanceOf(
      SerializationException
    );
  });

  it.each(["missing", "empty"])("preserves a %s raw string payload", async (kind) => {
    const protocol = new AwsRestJsonServerProtocol({ defaultNamespace: "nesting.test" });
    protocol.setSerdeContext(context);
    const req = request(new Uint8Array(), {});
    if (kind === "missing") {
      req.body = undefined;
    }
    await expect(protocol.deserializeRequest(payloadOperation(0), context, req)).resolves.toEqual({});
    const requiredInput: any = [3, "nesting.test", "RequiredPayload", 0, ["payload"], [[0, { httpPayload: 1 }]], 1];
    const requiredOperation: StaticOperationSchema = [
      9,
      "nesting.test",
      "Op",
      { http: ["POST", "/", 200] },
      () => requiredInput,
      "unit",
    ];
    const handle = vi.fn(async () => ({}));
    const handler = new SchemaServiceHandler({
      protocols: [protocol],
      operationSchemas: [requiredOperation],
      handlers: { Op: handle },
    });
    req.path = "/";
    const response = await handler.handle({ request: req, identity: {}, userAttributes: new Map() });
    expect(response.statusCode).toBe(400);
    expect(handle).not.toHaveBeenCalled();
  });

  it.each([0, 21])("preserves raw payload schema %s", async (schema) => {
    const protocol = new AwsRestJsonServerProtocol({ defaultNamespace: "nesting.test", maxNestingDepth: 1 });
    protocol.setSerdeContext(context);
    const body = nestedJson(1200);
    const result: any = await protocol.deserializeRequest(payloadOperation(schema), context, request(body, {}));
    expect(result.payload).toEqual(schema === 0 ? toUtf8(body) : body);
  });
});

describe("CBOR server depth", () => {
  it("rejects excessive server depth before calling the shared client decoder", async () => {
    const protocol = new SmithyRpcV2CborServerProtocol({ defaultNamespace: "nesting.test", maxNestingDepth: 2 });
    protocol.setSerdeContext(context);
    const decode = vi.spyOn(CborShapeDeserializer2.prototype, "read");
    try {
      await expect(
        protocol.deserializeRequest(
          operation,
          context,
          request(Uint8Array.from([0xa1, 0x67, ...fromUtf8("unknown"), 0x81, 0x81, 0xf6]), {
            "smithy-protocol": "rpc-v2-cbor",
          })
        )
      ).rejects.toBeInstanceOf(SerializationException);
      expect(decode).not.toHaveBeenCalled();
    } finally {
      decode.mockRestore();
    }
  });
  const headers = { "smithy-protocol": "rpc-v2-cbor" };
  const nested = (count: number) =>
    Uint8Array.from([0xa1, 0x67, ...fromUtf8("unknown"), ...new Array(count).fill(0x81), 0xf6]);
  it("applies default and configured limits", async () => {
    for (const limit of [1, 1000, 1200]) {
      const protocol = new SmithyRpcV2CborServerProtocol({ defaultNamespace: "nesting.test", maxNestingDepth: limit });
      protocol.setSerdeContext(context);
      await expect(
        protocol.deserializeRequest(operation, context, request(nested(limit - 1), headers))
      ).resolves.toEqual({});
      await expect(
        protocol.deserializeRequest(operation, context, request(nested(limit), headers))
      ).rejects.toBeInstanceOf(SerializationException);
    }
  });

  it.each(["invalid bignum payload", "trailing data"])("returns HTTP 400 for %s", async (kind) => {
    const body =
      kind === "invalid bignum payload"
        ? Uint8Array.from([0xa1, 0x67, ...fromUtf8("unknown"), 0xc2, ...new Array(20).fill(0x81), 0xf6])
        : Uint8Array.from([0xa0, ...new Array(20).fill(0x81), 0xf6]);
    const handle = vi.fn(async () => ({}));
    const handler = new SchemaServiceHandler({
      protocols: [new SmithyRpcV2CborServerProtocol({ defaultNamespace: "nesting.test", maxNestingDepth: 2 })],
      operationSchemas: [operation],
      handlers: { Op: handle },
    });
    const response = await handler.handle({ request: request(body, headers), identity: {}, userAttributes: new Map() });
    expect(response.statusCode).toBe(400);
    expect(cbor.deserialize(response.body as Uint8Array).__type).toBe("SerializationException");
    expect(handle).not.toHaveBeenCalled();
  });

  it.each([
    [0xc4, 0xf6],
    [0xc4, 0x80],
    [0xc1, 0xa0],
  ])("returns HTTP 400 for malformed semantic tags: %j", async (...tag) => {
    const handle = vi.fn(async () => ({}));
    const handler = new SchemaServiceHandler({
      protocols: [new SmithyRpcV2CborServerProtocol({ defaultNamespace: "nesting.test" })],
      operationSchemas: [operation],
      handlers: { Op: handle },
    });
    const body = Uint8Array.from([0xa1, 0x67, ...fromUtf8("unknown"), ...tag]);
    const response = await handler.handle({ request: request(body, headers), identity: {}, userAttributes: new Map() });
    expect(response.statusCode).toBe(400);
    expect(cbor.deserialize(response.body as Uint8Array).__type).toBe("SerializationException");
    expect(handle).not.toHaveBeenCalled();
  });

  it("preserves internal schema errors as server failures", async () => {
    const defect = new TypeError("internal schema defect");
    const child: any = [
      3,
      "nesting.test",
      "Child",
      0,
      ["field"],
      [
        () => {
          throw defect;
        },
      ],
    ];
    const model: any = [3, "nesting.test", "Parent", 0, ["child"], [child]];
    const op: StaticOperationSchema = [9, "nesting.test", "Op", 0, () => model, "unit"];
    const onError = vi.fn();
    const handle = vi.fn(async () => ({}));
    const handler = new SchemaServiceHandler({
      protocols: [new SmithyRpcV2CborServerProtocol({ defaultNamespace: "nesting.test" })],
      operationSchemas: [op],
      handlers: { Op: handle },
      onError,
    });
    const response = await handler.handle({
      request: request(cbor.serialize({ child: { field: "x" } }), headers),
      identity: {},
      userAttributes: new Map(),
    });
    expect(response.statusCode).toBe(500);
    expect(onError).toHaveBeenCalledWith("Op", defect);
    expect(handle).not.toHaveBeenCalled();
  });

  it("returns HTTP 400 for recursive CBOR", async () => {
    const handle = vi.fn(async () => ({}));
    const protocol = new SmithyRpcV2CborServerProtocol({ defaultNamespace: "nesting.test" });
    const handler = new SchemaServiceHandler({
      protocols: [protocol],
      operationSchemas: [operation],
      handlers: { Op: handle },
    });
    const response = await handler.handle({
      request: new HttpRequest(request(nested(1000), headers)),
      identity: {},
      userAttributes: new Map(),
    });
    expect(response.statusCode).toBe(400);
    expect(cbor.deserialize(response.body as Uint8Array).__type).toBe("SerializationException");
    expect(handle).not.toHaveBeenCalled();
  });
});

describe("event documents", () => {
  const event: any = [3, "nesting.events", "Event", 0, ["name"], [0]];
  const union: any = [3, "nesting.events", "Events", { streaming: 1 }, ["Event"], [event]];
  const streamInput: any = [3, "nesting.events", "Input", 0, ["events", "name"], [union, 0]];
  const streamOperation: StaticOperationSchema = [9, "nesting.events", "Op", 0, () => streamInput, "unit"];
  const codec = new EventStreamCodec(toUtf8, fromUtf8);

  function eventBody(type: string, body: Uint8Array) {
    return {
      async *[Symbol.asyncIterator]() {
        yield codec.encode({
          headers: {
            ":message-type": { type: "string", value: "event" },
            ":event-type": { type: "string", value: type },
          },
          body,
        });
      },
    };
  }

  it.each(["initial-request", "Event"])("checks the JSON %s body", async (type) => {
    const protocol = new AwsJsonRpcServerProtocol({ defaultNamespace: "nesting.events", maxNestingDepth: 2 });
    protocol.setSerdeContext(context);
    await expect(
      protocol.deserializeRequest(streamOperation, context, {
        ...request(new Uint8Array(), {}),
        body: eventBody(type, nestedJson(2)),
      })
    ).rejects.toBeInstanceOf(SerializationException);
  });

  it("preserves a valid JSON initial request and event", async () => {
    const protocol = new AwsJsonRpcServerProtocol({ defaultNamespace: "nesting.events", maxNestingDepth: 2 });
    protocol.setSerdeContext(context);
    const result: any = await protocol.deserializeRequest(streamOperation, context, {
      ...request(new Uint8Array(), {}),
      body: eventBody("Event", fromUtf8('{"name":"ok"}')),
    });
    const events = [];
    for await (const event of result.events) {
      events.push(event);
    }
    expect(events).toEqual([{ Event: { name: "ok" } }]);
  });

  const formats = ["json", "cbor"] as const;
  function eventProtocol(format: (typeof formats)[number]) {
    const options = { defaultNamespace: "nesting.events", maxNestingDepth: 2 };
    return format === "json" ? new AwsJsonRpcServerProtocol(options) : new SmithyRpcV2CborServerProtocol(options);
  }
  function eventHeaders(format: (typeof formats)[number]): Record<string, string> {
    return format === "json" ? { "x-amz-target": "Service.Op" } : { "smithy-protocol": "rpc-v2-cbor" };
  }
  function documentBody(format: (typeof formats)[number], deep: boolean) {
    return format === "json"
      ? deep
        ? nestedJson(2)
        : fromUtf8('{"name":"ok"}')
      : deep
        ? Uint8Array.from([0xa1, 0x67, ...fromUtf8("unknown"), 0x81, 0x81, 0xf6])
        : cbor.serialize({ name: "ok" });
  }

  describe.each(formats)("null %s event documents", (format) => {
    it.each(["initial-request", "Event", "structured payload"])("returns HTTP 400 for %s", async (type) => {
      const handle = vi.fn(async () => ({}));
      const handler = new SchemaServiceHandler({
        protocols: [eventProtocol(format)],
        operationSchemas: [type === "structured payload" ? payloadStreamOperation(input) : streamOperation],
        handlers: { Op: handle },
      });
      const body = format === "json" ? fromUtf8("null") : cbor.serialize(null);
      const response = await handler.handle({
        request: new HttpRequest({
          ...request(new Uint8Array(), eventHeaders(format)),
          body: eventBody(type === "structured payload" ? "Event" : type, body),
        }),
        identity: {},
        userAttributes: new Map(),
      });
      expect(response.statusCode).toBe(400);
      const error =
        format === "json"
          ? JSON.parse(toUtf8(response.body as Uint8Array))
          : cbor.deserialize(response.body as Uint8Array);
      expect(error.__type).toBe("SerializationException");
      expect(handle).not.toHaveBeenCalled();
    });

    it("rejects a later null event after a valid event", async () => {
      let received = 0;
      const handler = new SchemaServiceHandler({
        protocols: [eventProtocol(format)],
        operationSchemas: [streamOperation],
        validationEnabled: false,
        handlers: {
          Op: async (input: any) => {
            for await (const event of input.events) {
              expect(event.Event.name).toBe("ok");
              ++received;
            }
            return {};
          },
        },
      });
      const body = {
        async *[Symbol.asyncIterator]() {
          yield* eventBody("Event", documentBody(format, false));
          yield* eventBody("Event", format === "json" ? fromUtf8("null") : cbor.serialize(null));
        },
      };
      const response = await handler.handle({
        request: new HttpRequest({ ...request(new Uint8Array(), eventHeaders(format)), body }),
        identity: {},
        userAttributes: new Map(),
      });
      expect(response.statusCode).toBe(400);
      expect(received).toBe(1);
    });
  });

  it.each(formats)("returns HTTP 400 for a later %s event", async (format) => {
    let received = 0;
    const handler = new SchemaServiceHandler({
      protocols: [eventProtocol(format)],
      operationSchemas: [streamOperation],
      validationEnabled: false,
      handlers: {
        Op: async (input: any) => {
          for await (const event of input.events) {
            expect(event.Event.name).toBe("ok");
            ++received;
          }
          return {};
        },
      },
    });
    const body = {
      async *[Symbol.asyncIterator]() {
        yield* eventBody("Event", documentBody(format, false));
        yield* eventBody("Event", documentBody(format, true));
      },
    };
    const response = await handler.handle({
      request: new HttpRequest({ ...request(new Uint8Array(), eventHeaders(format)), body }),
      identity: {},
      userAttributes: new Map(),
    });
    expect(response.statusCode).toBe(400);
    const error =
      format === "json"
        ? JSON.parse(toUtf8(response.body as Uint8Array))
        : cbor.deserialize(response.body as Uint8Array);
    expect(error.__type).toBe("SerializationException");
    expect(received).toBe(1);
  });

  function payloadStreamOperation(schema: any): StaticOperationSchema {
    const event: any = [3, "nesting.payload", "Event", 0, ["payload"], [[schema, { eventPayload: 1 }]]];
    const union: any = [3, "nesting.payload", "Events", { streaming: 1 }, ["Event"], [event]];
    const input: any = [3, "nesting.payload", "Input", 0, ["events"], [union]];
    return [9, "nesting.payload", "Op", 0, () => input, "unit"];
  }

  it.each(formats)("checks a structured %s event payload", async (format) => {
    const protocol = eventProtocol(format);
    protocol.setSerdeContext(context);
    await expect(
      protocol.deserializeRequest(payloadStreamOperation(input), context, {
        ...request(new Uint8Array(), eventHeaders(format)),
        body: eventBody("Event", documentBody(format, true)),
      })
    ).rejects.toBeInstanceOf(SerializationException);
  });

  describe.each(formats)("raw %s event payloads", (format) => {
    it.each([0, 21])("preserves payload schema %s", async (schema) => {
      const protocol = eventProtocol(format);
      protocol.setSerdeContext(context);
      const raw = nestedJson(1200);
      const result: any = await protocol.deserializeRequest(payloadStreamOperation(schema), context, {
        ...request(new Uint8Array(), eventHeaders(format)),
        body: eventBody("Event", raw),
      });
      const events = [];
      for await (const event of result.events) {
        events.push(event);
      }
      expect(events).toEqual([{ Event: { payload: schema === 0 ? toUtf8(raw) : raw } }]);
    });
  });

  it.each(["initial-request", "Event", "structured payload"])("rejects malformed CBOR in %s", async (type) => {
    const protocol = new SmithyRpcV2CborServerProtocol({ defaultNamespace: "nesting.events", maxNestingDepth: 2 });
    protocol.setSerdeContext(context);
    const body = Uint8Array.from([0xa0, 0x81, 0xf6]);
    const op = type === "structured payload" ? payloadStreamOperation(input) : streamOperation;
    await expect(
      protocol.deserializeRequest(op, context, {
        ...request(new Uint8Array(), eventHeaders("cbor")),
        body: eventBody(type === "structured payload" ? "Event" : type, body),
      })
    ).rejects.toBeInstanceOf(SerializationException);
  });

  it("checks CBOR initial request documents", async () => {
    const protocol = new SmithyRpcV2CborServerProtocol({ defaultNamespace: "nesting.events", maxNestingDepth: 2 });
    protocol.setSerdeContext(context);
    const body = Uint8Array.from([0xa1, 0x67, ...fromUtf8("unknown"), 0x81, 0x81, 0xf6]);
    await expect(
      protocol.deserializeRequest(streamOperation, context, {
        ...request(new Uint8Array(), { "smithy-protocol": "rpc-v2-cbor" }),
        body: eventBody("initial-request", body),
      })
    ).rejects.toBeInstanceOf(SerializationException);
  });
});

it("preserves client JSON deserialization above the server default", async () => {
  const codec = new JsonCodec2({ timestampFormat: { useTrait: true, default: 7 }, jsonName: false });
  await expect(codec.createDeserializer().read(input, toUtf8(nestedJson(1200)))).resolves.toEqual({ name: "ok" });
});

it("preserves client CBOR deserialization above the server default", () => {
  const body = Uint8Array.from([0xa1, 0x67, ...fromUtf8("unknown"), ...new Array(1200).fill(0x81), 0xf6]);
  expect(new CborCodec().createDeserializer().read(input, body)).toEqual({});
});

describe.each(["json", "cbor"])("%s modeled depth boundaries", (format) => {
  const recursiveStruct: any = [3, "nesting.model", "Node", 0, ["next"], [() => recursiveStruct]];
  const recursiveList: any = [1, "nesting.model", "List", 0, () => recursiveList];
  const recursiveMap: any = [2, "nesting.model", "Map", 0, 0, () => recursiveMap];
  it.each([
    ["document arrays", 15, true],
    ["document maps", 15, false],
    ["recursive structure", recursiveStruct, false],
    ["recursive list", recursiveList, true],
    ["recursive map", recursiveMap, false],
  ])("accepts 1000 levels and rejects 1001: %s", async (_name, schema, array) => {
    const model: any = [3, "nesting.model", "Input", 0, ["value"], [schema]];
    const op: StaticOperationSchema = [9, "nesting.model", "Op", 0, () => model, "unit"];
    for (const depth of [1000, 1001]) {
      const protocol =
        format === "json"
          ? new AwsJsonRpcServerProtocol({ defaultNamespace: "nesting.model" })
          : new SmithyRpcV2CborServerProtocol({ defaultNamespace: "nesting.model" });
      const handle = vi.fn(async () => ({}));
      const handler = new SchemaServiceHandler({
        protocols: [protocol],
        operationSchemas: [op],
        handlers: { Op: handle },
      });
      const body =
        format === "json"
          ? fromUtf8(
              '{"value":' +
                (array ? "[" : '{"next":').repeat(depth - 2) +
                (array ? "[]" : "{}") +
                (array ? "]" : "}").repeat(depth - 2) +
                "}"
            )
          : Uint8Array.from([
              0xa1,
              0x65,
              ...fromUtf8("value"),
              ...Array.from({ length: depth - 2 }, () => (array ? [0x81] : [0xa1, 0x64, ...fromUtf8("next")])).flat(),
              array ? 0x80 : 0xa0,
            ]);
      const headers: Record<string, string> =
        format === "json" ? { "x-amz-target": "Service.Op" } : { "smithy-protocol": "rpc-v2-cbor" };
      const response = await handler.handle({
        request: request(body, headers),
        identity: {},
        userAttributes: new Map(),
      });
      expect(response.statusCode).toBe(depth === 1000 ? 200 : 400);
      expect(handle).toHaveBeenCalledTimes(depth === 1000 ? 1 : 0);
    }
  });
});

describe("unused request bodies", () => {
  it.each(["REST empty", "REST all-bound", "RPC JSON unit", "RPC CBOR unit"])(
    "does not decode %s documents",
    async (kind) => {
      const binary = kind === "RPC CBOR unit";
      const options = { defaultNamespace: "nesting.unused", maxNestingDepth: 1 };
      const protocol: HttpServerProtocol = kind.startsWith("REST")
        ? new AwsRestJsonServerProtocol(options)
        : binary
          ? new SmithyRpcV2CborServerProtocol(options)
          : new AwsJsonRpcServerProtocol(options);
      const schema: any = kind.startsWith("RPC")
        ? "unit"
        : kind === "REST empty"
          ? [3, "nesting.unused", "Empty", 0, [], []]
          : [3, "nesting.unused", "Bound", 0, ["name"], [[0, { httpHeader: "name" }]]];
      const op: StaticOperationSchema = [9, "nesting.unused", "Op", 0, () => schema, "unit"];
      protocol.setSerdeContext(context);
      const read = vi.spyOn(protocol["deserializer"], "read");
      const body = binary ? Uint8Array.from([...new Array(20_000).fill(0x81), 0xf6]) : nestedJson(2_000_000);
      const headers: Record<string, string> = binary ? { "smithy-protocol": "rpc-v2-cbor" } : {};
      await expect(protocol.deserializeRequest(op, context, request(body, headers))).resolves.toEqual({});
      expect(read).not.toHaveBeenCalled();
    }
  );
});
