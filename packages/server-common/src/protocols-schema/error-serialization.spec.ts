import { cbor } from "@smithy/core/cbor";
import { TypeRegistry } from "@smithy/core/schema";
import type { StaticErrorSchema, StaticOperationSchema } from "@smithy/types";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { createDefaultSerdeContext } from "../service-handler/serdeContext";
import { ServiceException } from "../validation/errors";
import { AwsJsonRpcServerProtocol } from "./layer-2-protocols/AwsJsonRpcServerProtocol";
import { AwsRestJsonServerProtocol } from "./layer-2-protocols/AwsRestJsonServerProtocol";
import { SmithyRpcV2CborServerProtocol } from "./layer-2-protocols/SmithyRpcV2CborServerProtocol";
import { SmithyRpcV2JsonServerProtocol } from "./layer-2-protocols/SmithyRpcV2JsonServerProtocol";

const namespace = "smithy.test.errorSerialization";
const operation = [9, namespace, "RejectActivity", 0, "unit", "unit"] satisfies StaticOperationSchema;
const errorSchema = [
  -3,
  namespace,
  "ActivityRejectedException",
  { error: "client", httpError: 422 },
  ["message", "activity"],
  [0, 0],
] satisfies StaticErrorSchema;

class ActivityRejectedException extends ServiceException {
  activity = "TriggerModeledException";
  internalDebug = "not present in the Smithy model";

  constructor() {
    super({ name: "ActivityRejectedException", $fault: "client", message: "Activity rejected" });
    Object.setPrototypeOf(this, ActivityRejectedException.prototype);
  }
}

const protocols = [
  { name: "restJson1", create: () => new AwsRestJsonServerProtocol({ defaultNamespace: namespace }) },
  { name: "awsJson1_0", create: () => new AwsJsonRpcServerProtocol({ defaultNamespace: namespace }) },
  {
    name: "awsJson1_1",
    create: () => new AwsJsonRpcServerProtocol({ defaultNamespace: namespace, isVersion1_1: true }),
  },
  { name: "rpcv2Json", create: () => new SmithyRpcV2JsonServerProtocol({ defaultNamespace: namespace }) },
];

const decodeBody = (body: Uint8Array) => JSON.parse(new TextDecoder().decode(body));

describe.each(protocols)("$name error member filtering", ({ name, create }) => {
  const registry = TypeRegistry.for(namespace);

  beforeEach(() => {
    registry.clear();
    registry.registerError(errorSchema, ActivityRejectedException);
  });

  afterEach(() => registry.clear());

  it("serializes modeled members without internal properties", async () => {
    const protocol = create();
    const context = createDefaultSerdeContext();
    protocol.setSerdeContext(context);
    const response = await protocol.serializeResponse(operation, context, new ActivityRejectedException());
    const body = decodeBody(response.body);

    expect(response.statusCode).toBe(422);
    expect(body.message).toBe("Activity rejected");
    expect(body.activity).toBe("TriggerModeledException");
    expect(body).not.toHaveProperty("internalDebug");
    expect(body).not.toHaveProperty("$fault");
    if (name === "restJson1") {
      expect(body).not.toHaveProperty("__type");
    }
  });

  it("filters nested structures, lists, and maps while preserving documents", async () => {
    const detail: any = [3, namespace, "Detail", 0, ["publicDetail"], [0]];
    registry.clear();
    registry.registerError(
      [
        -3,
        namespace,
        "ActivityRejectedException",
        0,
        ["message", "detail", "details", "byName", "document"],
        [
          0,
          () => detail,
          [1, namespace, "Details", 0, () => detail],
          [2, namespace, "DetailsByName", 0, 0, () => detail],
          15,
        ],
      ],
      ActivityRejectedException
    );
    const injected = { publicDetail: "visible", __type: "Injected", internalDebug: "hidden" };
    const error = Object.assign(new ActivityRejectedException(), {
      __type: "Injected",
      detail: injected,
      details: [injected],
      byName: { first: injected },
      document: { arbitrary: "permitted by document schema" },
    });
    Object.defineProperty(error, "unmodeledGetter", {
      enumerable: true,
      get: () => {
        throw new Error("Unmodeled getter must not run");
      },
    });
    const context = createDefaultSerdeContext();
    const protocol = create();
    protocol.setSerdeContext(context);
    const response = await protocol.serializeResponse(operation, context, error);
    const body = decodeBody(response.body);

    expect(body.detail).toEqual({ publicDetail: "visible" });
    expect(body.details).toEqual([{ publicDetail: "visible" }]);
    expect(body.byName).toEqual({ first: { publicDetail: "visible" } });
    expect(body.document).toEqual({ arbitrary: "permitted by document schema" });
    expect(body).not.toHaveProperty("internalDebug");
    expect(body.__type).not.toBe("Injected");
  });

  it("removes array subclass serialization hooks from modeled lists", async () => {
    registry.clear();
    registry.registerError(
      [-3, namespace, "ActivityRejectedException", 0, ["labels"], [[1, namespace, "Labels", 0, 0]]],
      ActivityRejectedException
    );
    class DiagnosticLabels extends Array<string> {
      toJSON() {
        return { internalDebug: "private array state" };
      }
    }
    const error = Object.assign(new ActivityRejectedException(), { labels: new DiagnosticLabels("public label") });
    const context = createDefaultSerdeContext();
    const protocol = create();
    protocol.setSerdeContext(context);
    const response = await protocol.serializeResponse(operation, context, error);
    const body = decodeBody(response.body);

    expect(body.labels).toEqual(["public label"]);
  });

  it.each([false, true])("does not call an inherited array serialization hook for numeric list %s", async (numeric) => {
    registry.clear();
    registry.registerError(
      [-3, namespace, "ActivityRejectedException", 0, ["labels"], [[1, namespace, "Labels", 0, numeric ? 1 : 0]]],
      ActivityRejectedException
    );
    const previous = Object.getOwnPropertyDescriptor(Array.prototype, "toJSON");
    let response;
    try {
      Object.defineProperty(Array.prototype, "toJSON", {
        configurable: true,
        value: () => ({ internalDebug: "private array prototype data" }),
      });
      const context = createDefaultSerdeContext();
      const protocol = create();
      protocol.setSerdeContext(context);
      const error = Object.assign(new ActivityRejectedException(), {
        labels: numeric ? [Infinity, NaN] : ["public label"],
      });
      response = await protocol.serializeResponse(operation, context, error);
    } finally {
      if (previous) {
        Object.defineProperty(Array.prototype, "toJSON", previous);
      } else {
        delete (Array.prototype as any).toJSON;
      }
    }
    const expected = numeric ? ["Infinity", "NaN"] : ["public label"];
    expect(decodeBody(response.body).labels).toEqual(expected);
  });

  it.each([false, true])("does not serialize inherited enumerable properties with empty schema %s", async (empty) => {
    if (empty) {
      registry.clear();
      registry.registerError([-3, namespace, "ActivityRejectedException", 0, [], []], ActivityRejectedException);
    }
    const previousType = Object.getOwnPropertyDescriptor(Object.prototype, "__type");
    const previousDebug = Object.getOwnPropertyDescriptor(Object.prototype, "internalDebug");
    try {
      Object.defineProperty(Object.prototype, "__type", {
        configurable: true,
        enumerable: true,
        writable: true,
        value: "Injected",
      });
      Object.defineProperty(Object.prototype, "internalDebug", {
        configurable: true,
        enumerable: true,
        writable: true,
        value: "private prototype data",
      });
      const context = createDefaultSerdeContext();
      const protocol = create();
      protocol.setSerdeContext(context);
      const response = await protocol.serializeResponse(operation, context, new ActivityRejectedException());
      const body = decodeBody(response.body);

      expect(Object.prototype.hasOwnProperty.call(body, "internalDebug")).toBe(false);
      if (name === "restJson1") {
        expect(Object.prototype.hasOwnProperty.call(body, "__type")).toBe(false);
      }
      if (empty) {
        expect(Object.prototype.hasOwnProperty.call(body, "message")).toBe(false);
        expect(Object.prototype.hasOwnProperty.call(body, "activity")).toBe(false);
      } else {
        expect(body.message).toBe("Activity rejected");
        expect(body.activity).toBe("TriggerModeledException");
      }
    } finally {
      for (const [key, descriptor] of [
        ["__type", previousType],
        ["internalDebug", previousDebug],
      ] as const) {
        if (descriptor) {
          Object.defineProperty(Object.prototype, key, descriptor);
        } else {
          delete (Object.prototype as any)[key];
        }
      }
    }
  });

  it("preserves jsonName settings and typed member encoding", async () => {
    registry.clear();
    registry.registerError(
      [
        -3,
        namespace,
        "ActivityRejectedException",
        0,
        ["message", "activity", "timestamp", "bytes", "sensitiveValue"],
        [0, [0, { jsonName: "wireActivity" }], 4, 21, [0, { sensitive: 1 }]],
      ],
      ActivityRejectedException
    );
    const error = Object.assign(new ActivityRejectedException(), {
      message: "",
      timestamp: new Date("2020-01-01T00:00:00Z"),
      bytes: new Uint8Array([1, 2, 3]),
      sensitiveValue: "modeled wire value",
    });
    const context = createDefaultSerdeContext();
    const protocol = create();
    protocol.setSerdeContext(context);
    const response = await protocol.serializeResponse(operation, context, error);
    const body = decodeBody(response.body);

    expect(body.message).toBe("");
    expect(body[name === "restJson1" ? "wireActivity" : "activity"]).toBe("TriggerModeledException");
    expect(body).not.toHaveProperty(name === "restJson1" ? "activity" : "wireActivity");
    expect(body.timestamp).toBe(1577836800);
    expect(body.bytes).toBe("AQID");
    expect(body.sensitiveValue).toBe("modeled wire value");
    expect(body).not.toHaveProperty("internalDebug");
  });

  it("does not serialize message when the error schema declares no members", async () => {
    registry.clear();
    registry.registerError([-3, namespace, "ActivityRejectedException", 0, [], []], ActivityRejectedException);
    const context = createDefaultSerdeContext();
    const protocol = create();
    protocol.setSerdeContext(context);
    const response = await protocol.serializeResponse(operation, context, new ActivityRejectedException());
    const body = decodeBody(response.body);

    expect(Object.keys(body)).toEqual(name === "restJson1" ? [] : ["__type"]);
  });

  it("does not copy extra properties without a registered schema", async () => {
    registry.clear();
    const protocol = create();
    const context = createDefaultSerdeContext();
    protocol.setSerdeContext(context);
    const response = await protocol.serializeResponse(operation, context, new ActivityRejectedException());
    const body = decodeBody(response.body);

    expect(body.message).toBe("Activity rejected");
    expect(body).not.toHaveProperty("internalDebug");
    expect(body).not.toHaveProperty("activity");
  });
});

describe("REST error HTTP bindings", () => {
  const registry = TypeRegistry.for(namespace);
  afterEach(() => registry.clear());

  it("sends header members only in headers", async () => {
    registry.registerError(
      [
        -3,
        namespace,
        "ActivityRejectedException",
        { httpError: 422 },
        ["message", "activity", "trace", "metadata"],
        [
          0,
          [0, { jsonName: "wireActivity" }],
          [0, { httpHeader: "X-Trace" }],
          [[2, namespace, "Metadata", 0, 0, 0], { httpPrefixHeaders: "X-Meta-" }],
        ],
      ],
      ActivityRejectedException
    );
    const context = createDefaultSerdeContext();
    const protocol = new AwsRestJsonServerProtocol({ defaultNamespace: namespace });
    protocol.setSerdeContext(context);
    const error = Object.assign(new ActivityRejectedException(), { trace: "trace-1", metadata: { a: "value" } });
    const response = await protocol.serializeResponse(operation, context, error);

    expect(response.headers["x-trace"]).toBe("trace-1");
    expect(response.headers["x-meta-a"]).toBe("value");
    expect(response.statusCode).toBe(422);
    expect(JSON.parse(new TextDecoder().decode(response.body))).toEqual({
      message: "Activity rejected",
      wireActivity: "TriggerModeledException",
    });
  });

  it("preserves string conversion for modeled list headers", async () => {
    registry.registerError(
      [
        -3,
        namespace,
        "ActivityRejectedException",
        0,
        ["message", "labels"],
        [0, [[1, namespace, "Labels", 0, 0], { httpHeader: "X-Labels" }]],
      ],
      ActivityRejectedException
    );
    const context = createDefaultSerdeContext();
    const protocol = new AwsRestJsonServerProtocol({ defaultNamespace: namespace });
    protocol.setSerdeContext(context);
    const error = Object.assign(new ActivityRejectedException(), { labels: ["one", "two"] });
    const response = await protocol.serializeResponse(operation, context, error);

    expect(response.headers["x-labels"]).toBe("one, two");
    expect(JSON.parse(new TextDecoder().decode(response.body))).toEqual({ message: "Activity rejected" });
  });

  it.each([21, 0] as const)("preserves an absent optional HTTP payload with schema %i", async (payloadSchema) => {
    registry.registerError(
      [-3, namespace, "ActivityRejectedException", 0, ["payload"], [[payloadSchema, { httpPayload: 1 }]]],
      ActivityRejectedException
    );
    const context = createDefaultSerdeContext();
    const protocol = new AwsRestJsonServerProtocol({ defaultNamespace: namespace });
    protocol.setSerdeContext(context);
    const response = await protocol.serializeResponse(operation, context, new ActivityRejectedException());

    expect(response.body).toBeUndefined();
  });

  it("serializes only the modeled HTTP payload", async () => {
    const payload: any = [3, namespace, "Payload", 0, ["publicDetail"], [0]];
    registry.registerError(
      [
        -3,
        namespace,
        "ActivityRejectedException",
        0,
        ["payload", "trace"],
        [
          [() => payload, { httpPayload: 1 }],
          [0, { httpHeader: "X-Trace" }],
        ],
      ],
      ActivityRejectedException
    );
    const context = createDefaultSerdeContext();
    const protocol = new AwsRestJsonServerProtocol({ defaultNamespace: namespace });
    protocol.setSerdeContext(context);
    const error = Object.assign(new ActivityRejectedException(), {
      payload: { publicDetail: "visible", __type: "Injected", internalDebug: "hidden" },
      trace: "trace-1",
    });
    const response = await protocol.serializeResponse(operation, context, error);

    expect(response.headers["x-trace"]).toBe("trace-1");
    expect(JSON.parse(new TextDecoder().decode(response.body))).toEqual({ publicDetail: "visible" });
  });
});

describe("CBOR error response", () => {
  const registry = TypeRegistry.for(namespace);
  afterEach(() => registry.clear());

  const serialize = async (error: ActivityRejectedException) => {
    const context = createDefaultSerdeContext();
    const protocol = new SmithyRpcV2CborServerProtocol({ defaultNamespace: namespace });
    protocol.setSerdeContext(context);
    const response = await protocol.serializeResponse(operation, context, error);
    return cbor.deserialize(response.body);
  };

  it("preserves the discriminator and message without adding modeled fields to CBOR", async () => {
    registry.registerError(errorSchema, ActivityRejectedException);
    const body = await serialize(new ActivityRejectedException());
    expect(Object.keys(body)).toEqual(["__type", "message"]);
    expect(body.message).toBe("Activity rejected");
  });

  it("retains an inherited empty string and uses the CBOR default for a missing message", async () => {
    registry.registerError(errorSchema, ActivityRejectedException);
    const error = new ActivityRejectedException();
    Reflect.deleteProperty(error, "message");
    expect((await serialize(error)).message).toBe("");
    Object.defineProperty(error, "message", { value: undefined });
    expect((await serialize(error)).message).toBe("Unknown error");
  });

  it("preserves the CBOR protocol message when the error schema has no members", async () => {
    registry.registerError([-3, namespace, "ActivityRejectedException", 0, [], []], ActivityRejectedException);
    const body = await serialize(new ActivityRejectedException());
    expect(Object.keys(body)).toEqual(["__type", "message"]);
    expect(body.message).toBe("Activity rejected");
  });
});
