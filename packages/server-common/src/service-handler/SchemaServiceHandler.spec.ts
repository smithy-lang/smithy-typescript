import { NoOpLogger } from "@smithy/core/client";
import { HttpRequest, HttpResponse } from "@smithy/core/protocols";
import { TypeRegistry } from "@smithy/core/schema";
import type { Logger, MetricsRecorder, RequestOutcome, StaticOperationSchema } from "@smithy/types";
import { describe, expect, it, vi } from "vitest";

import type { Caller, RequestIdentity } from "../identity";
import type { RequestCompletionHook, SchemaServerInterceptor } from "../interceptors/schema-types";
import { AwsJsonRpcServerProtocol } from "../protocols-schema/layer-2-protocols/AwsJsonRpcServerProtocol";
import { AwsRestJsonServerProtocol } from "../protocols-schema/layer-2-protocols/AwsRestJsonServerProtocol";
import { SmithyRpcV2CborServerProtocol } from "../protocols-schema/layer-2-protocols/SmithyRpcV2CborServerProtocol";
import { SmithyRpcV2JsonServerProtocol } from "../protocols-schema/layer-2-protocols/SmithyRpcV2JsonServerProtocol";
import { SerializationException, ServiceException } from "../validation/errors";
import { SchemaServiceHandler } from "./SchemaServiceHandler";
import type { ServerOperationContext, ServerRequest } from "./types";

type TestIdentity = RequestIdentity;

type RecorderEvent =
  | { type: "begin" }
  | { type: "end" }
  | { type: "outcome"; outcome: RequestOutcome }
  | { type: "count"; name: string; value: number }
  | { type: "time"; name: string }
  | { type: "property"; name: string; value: string | null | undefined };

class TestRecorder implements MetricsRecorder<"native"> {
  public readonly events: RecorderEvent[] = [];

  public begin(): void {
    this.events.push({ type: "begin" });
  }

  public end(): void {
    this.events.push({ type: "end" });
  }

  public recordRequestOutcome(outcome: RequestOutcome): void {
    this.events.push({ type: "outcome", outcome });
  }

  public addCount(name: string, value: number): void {
    this.events.push({ type: "count", name, value });
  }

  public addTime(name: string): void {
    this.events.push({ type: "time", name });
  }

  public addLevel(): void {}
  public addMetric(): void {}
  public addRatio(): void {}

  public setProperty(name: string, value: string | null | undefined): void {
    this.events.push({ type: "property", name, value });
  }

  public getMetrics(): "native" {
    return "native";
  }
}

function makeOperationSchema(name: string): StaticOperationSchema {
  return [9, "test.ns", name, 0, "unit", "unit"];
}

function makeHttpRequest(operationName = "TestOperation"): HttpRequest {
  return new HttpRequest({
    method: "POST",
    path: `/service/test.ns%23TestService/operation/${operationName}`,
    headers: {
      "content-type": "application/cbor",
      "smithy-protocol": "rpc-v2-cbor",
      accept: "application/cbor",
    },
    body: new Uint8Array(0),
  });
}

function makeServerRequest(request = makeHttpRequest()): ServerRequest<TestIdentity> {
  return {
    request,
    identity: {},
    userAttributes: new Map(),
  };
}

function makeHandler(
  overrides: Partial<ConstructorParameters<typeof SchemaServiceHandler<TestIdentity, "native">>[0]> = {}
): SchemaServiceHandler<TestIdentity, "native"> {
  return new SchemaServiceHandler<TestIdentity, "native">({
    protocols: [new SmithyRpcV2CborServerProtocol({ defaultNamespace: "test.ns" })],
    operationSchemas: [makeOperationSchema("TestOperation")],
    handlers: {
      TestOperation: async () => ({}),
    },
    ...overrides,
  });
}

function countValue(recorder: TestRecorder, name: string): number | undefined {
  return recorder.events.find(
    (event): event is Extract<RecorderEvent, { type: "count" }> => event.type === "count" && event.name === name
  )?.value;
}

function makeLogger(): Logger {
  return {
    debug: vi.fn(),
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  };
}

describe("SchemaServiceHandler", () => {
  describe("construction", () => {
    it("requires a protocol", () => {
      expect(
        () =>
          new SchemaServiceHandler({
            protocols: [],
            operationSchemas: [makeOperationSchema("TestOperation")],
            handlers: { TestOperation: async () => ({}) },
          })
      ).toThrow(/at least one protocol/);
    });

    it("rejects duplicate protocol IDs", () => {
      expect(
        () =>
          new SchemaServiceHandler({
            protocols: [
              new SmithyRpcV2CborServerProtocol({
                defaultNamespace: "test.ns",
              }),
              new SmithyRpcV2CborServerProtocol({
                defaultNamespace: "test.ns",
              }),
            ],
            operationSchemas: [makeOperationSchema("TestOperation")],
            handlers: { TestOperation: async () => ({}) },
          })
      ).toThrow(/duplicate protocol IDs.*smithy\.protocols#rpcv2Cbor/);
    });

    it("requires exactly one handler for every operation schema", () => {
      expect(
        () =>
          new SchemaServiceHandler({
            protocols: [
              new SmithyRpcV2CborServerProtocol({
                defaultNamespace: "test.ns",
              }),
            ],
            operationSchemas: [makeOperationSchema("First"), makeOperationSchema("Second")],
            handlers: { First: async () => ({}) },
          })
      ).toThrow(/missing handlers.*Second/);

      expect(
        () =>
          new SchemaServiceHandler({
            protocols: [
              new SmithyRpcV2CborServerProtocol({
                defaultNamespace: "test.ns",
              }),
            ],
            operationSchemas: [makeOperationSchema("First")],
            handlers: {
              First: async () => ({}),
              Extra: async () => ({}),
            },
          })
      ).toThrow(/no corresponding operation schema.*Extra/);
    });
  });

  it("passes the generated operation definition and framework request context", async () => {
    let captured: ServerOperationContext<TestIdentity, "native"> | undefined;
    const operationDefinition = makeOperationSchema("TestOperation");
    const recorder = new TestRecorder();
    const logger = makeLogger();
    const handler = makeHandler({
      operationSchemas: [operationDefinition],
      metricsRecorderFactory: { create: () => recorder },
      logger,
      handlers: {
        TestOperation: async (_input, context) => {
          captured = context;
          return {};
        },
      },
    });

    await handler.handle(makeServerRequest());

    expect(captured?.operation).toBe("TestOperation");
    expect(captured?.operationDefinition).toBe(operationDefinition);
    expect(captured?.request.request.method).toBe("POST");
    expect(captured?.identity).toEqual({});
    expect(captured?.logger).toBe(logger);
    expect(captured?.metricsRecorder).toBe(recorder);
  });

  it("passes each handler's error registries to a shared protocol for returned and thrown errors", async () => {
    const protocol = new SmithyRpcV2CborServerProtocol({ defaultNamespace: "test.ns" });
    const serialize = vi.spyOn(protocol, "serializeResponse");
    const error = new ServiceException({ name: "TestError", $fault: "client" });
    const returned = TypeRegistry.for("test.returned");
    const thrown = TypeRegistry.for("test.thrown");
    const returningHandler = makeHandler({
      protocols: [protocol],
      errorTypeRegistries: [returned],
      handlers: { TestOperation: vi.fn().mockResolvedValue(error) },
    });
    const throwingHandler = makeHandler({
      protocols: [protocol],
      errorTypeRegistries: [thrown],
      handlers: { TestOperation: vi.fn().mockRejectedValue(error) },
    });

    await returningHandler.handle(makeServerRequest());
    await throwingHandler.handle(makeServerRequest());

    expect(serialize).toHaveBeenNthCalledWith(1, expect.anything(), expect.anything(), error, [returned]);
    expect(serialize).toHaveBeenNthCalledWith(2, expect.anything(), expect.anything(), error, [thrown]);
  });

  describe("logging", () => {
    it("uses the configured logger for protocol claiming and operation routing", async () => {
      const logger = makeLogger();
      const protocol = new SmithyRpcV2CborServerProtocol({ defaultNamespace: "test.ns" });
      const claim = vi.spyOn(protocol, "claim");
      const route = vi.spyOn(protocol, "route");
      const operationSchema = makeOperationSchema("TestOperation");
      const serverRequest = makeServerRequest();
      const handler = makeHandler({
        protocols: [protocol],
        operationSchemas: [operationSchema],
        logger,
      });

      const response = await handler.handle(serverRequest);

      expect(response.statusCode).toBe(200);
      expect(claim).toHaveBeenCalledWith(serverRequest.request, logger);
      expect(route).toHaveBeenCalledWith(serverRequest.request, { TestOperation: operationSchema }, logger);
      for (const method of Object.values(logger)) {
        expect(method).not.toHaveBeenCalled();
      }
    });

    it.each([
      { name: "Smithy RPC v2 CBOR", request: makeHttpRequest() },
      {
        name: "Smithy RPC v2 JSON",
        request: new HttpRequest({
          method: "POST",
          path: "/service/TestService/operation/TestOperation",
          headers: { "content-type": "application/json", "smithy-protocol": "rpc-v2-json" },
          body: "{}",
        }),
      },
      ...[false, true].map((isVersion1_1) => ({
        name: `AWS JSON ${isVersion1_1 ? "1.1" : "1.0"}`,
        request: new HttpRequest({
          method: "POST",
          path: "/",
          headers: {
            "content-type": `application/x-amz-json-${isVersion1_1 ? "1.1" : "1.0"}`,
            "x-amz-target": "TestService.TestOperation",
          },
          body: "{}",
        }),
      })),
      {
        name: "AWS REST JSON",
        request: new HttpRequest({
          method: "POST",
          path: "/test",
          headers: { "content-type": "application/json" },
          body: "{}",
        }),
      },
    ])("emits no framework logs for successful $name requests", async ({ request }) => {
      const logger = { ...makeLogger(), trace: vi.fn() };
      const schema = makeOperationSchema("TestOperation");
      schema[3] = { http: ["POST", "/test", 200] };
      const handler = makeHandler({
        logger,
        protocols: [
          new AwsRestJsonServerProtocol({ defaultNamespace: "test.ns" }),
          new AwsJsonRpcServerProtocol({ defaultNamespace: "test.ns", isVersion1_1: true }),
          new SmithyRpcV2JsonServerProtocol({ defaultNamespace: "test.ns", serviceName: "TestService" }),
          new AwsJsonRpcServerProtocol({ defaultNamespace: "test.ns" }),
          new SmithyRpcV2CborServerProtocol({ defaultNamespace: "test.ns" }),
        ],
        operationSchemas: [schema],
      });

      const response = await handler.handle(makeServerRequest(request));

      expect(response.statusCode).toBe(200);
      for (const method of Object.values(logger)) {
        expect(method).not.toHaveBeenCalled();
      }
    });

    it("provides a no-op logger when the service has no configured logger", async () => {
      const loggers: Array<Logger | undefined> = [];
      const handler = makeHandler({
        interceptors: [
          {
            readBeforeExecution({ logger }) {
              loggers.push(logger);
            },
            readAfterExecution({ logger }) {
              loggers.push(logger);
            },
          },
        ],
        handlers: {
          TestOperation: async (_input, { logger }) => {
            loggers.push(logger);
            logger?.trace?.("trace");
            logger?.debug("debug");
            logger?.info("info");
            logger?.warn("warn");
            logger?.error("error");
            return {};
          },
        },
      });

      const response = await handler.handle(makeServerRequest());

      expect(response.statusCode).toBe(200);
      expect(loggers).toHaveLength(3);
      expect(loggers[0]).toBeInstanceOf(NoOpLogger);
      for (const logger of loggers) {
        expect(logger).toBe(loggers[0]);
      }
    });

    it.each([
      { phase: "authentication", statusCode: 401, errorName: "UnauthenticatedException" },
      { phase: "routing", statusCode: 404, errorName: "UnknownOperationException" },
      { phase: "invocation", statusCode: 500, errorName: "Error" },
    ])("provides the logger to completion hooks after $phase errors", async ({ phase, statusCode, errorName }) => {
      const logger = makeLogger();
      const completed = vi.fn();
      const failed = vi.fn();
      const handler = makeHandler({
        logger,
        authSchemes: phase === "authentication" ? [{ name: "declined", authenticate: async () => undefined }] : [],
        handlers: {
          TestOperation: async () => {
            throw new Error("Operation failed");
          },
        },
        interceptors: [
          {
            modifyBeforeCompletion(hook) {
              completed(hook.logger);
              return hook.response;
            },
            readAfterExecution(hook) {
              failed(hook.logger, hook.error);
            },
          },
        ],
      });

      const request = makeHttpRequest(phase === "routing" ? "UnknownOperation" : "TestOperation");
      const response = await handler.handle(makeServerRequest(request));

      expect(response.statusCode).toBe(statusCode);
      expect(completed).toHaveBeenCalledWith(logger);
      expect(failed).toHaveBeenCalledWith(logger, expect.objectContaining({ name: errorName }));
      expect(logger.error).toHaveBeenCalledTimes(1);
      expect(logger.error).toHaveBeenCalledWith(expect.any(String), {
        operation: phase === "invocation" ? "TestOperation" : undefined,
        error: expect.objectContaining({ name: errorName }),
      });
    });

    it.each(["deserialization", "validation", "serialization", "completion"])(
      "logs exceptions from %s",
      async (phase) => {
        const logger = makeLogger();
        const protocol = new SmithyRpcV2CborServerProtocol({ defaultNamespace: "test.ns" });
        const exception = new Error("Pipeline failed");
        const schema = makeOperationSchema("TestOperation");
        if (phase === "validation") {
          schema[4] = [3, "test.ns", "RequiredInput", 0, ["value"], [0], 1];
          vi.spyOn(protocol, "deserializeRequest").mockResolvedValue({});
        } else if (phase === "deserialization") {
          vi.spyOn(protocol, "deserializeRequest").mockRejectedValue(exception);
        } else if (phase === "serialization") {
          vi.spyOn(protocol, "serializeResponse").mockRejectedValueOnce(exception);
        }
        const handler = makeHandler({
          logger,
          protocols: [protocol],
          operationSchemas: [schema],
          interceptors:
            phase === "completion"
              ? [
                  {
                    modifyBeforeCompletion() {
                      throw exception;
                    },
                  },
                ]
              : [],
        });

        const response = await handler.handle(makeServerRequest());

        expect(response.statusCode).toBe(phase === "validation" ? 400 : 500);
        expect(logger.error).toHaveBeenCalledTimes(1);
        expect(logger.error).toHaveBeenCalledWith(expect.any(String), {
          operation: "TestOperation",
          error: phase === "validation" ? expect.objectContaining({ name: "ValidationException" }) : exception,
        });
        expect(logger.debug).not.toHaveBeenCalled();
        expect(logger.info).not.toHaveBeenCalled();
        expect(logger.warn).not.toHaveBeenCalled();
      }
    );

    it.each(["claim", "serde setup", "metrics setup"])(
      "logs and preserves exceptions from %s before pipeline execution",
      async (phase) => {
        const logger = makeLogger();
        const protocol = new SmithyRpcV2CborServerProtocol({ defaultNamespace: "test.ns" });
        const exception = new Error("Setup failed");
        const fail = () => {
          throw exception;
        };
        if (phase === "claim") {
          vi.spyOn(protocol, "claim").mockImplementation(fail);
        } else if (phase === "serde setup") {
          vi.spyOn(protocol, "setSerdeContext").mockImplementation(fail);
        }
        const handler = makeHandler({
          logger,
          protocols: [protocol],
          metricsRecorderFactory: phase === "metrics setup" ? { create: fail } : undefined,
        });

        await expect(handler.handle(makeServerRequest())).rejects.toBe(exception);

        expect(logger.error).toHaveBeenCalledTimes(1);
        expect(logger.error).toHaveBeenCalledWith(expect.any(String), {
          operation: undefined,
          error: exception,
        });
      }
    );

    it("logs the original exception before onError replaces it", async () => {
      const logger = makeLogger();
      const original = new Error("Operation failed");
      const replacement = new ServiceException({ name: "ReplacementError", $fault: "client" });
      const onError = vi.fn(() => replacement);
      const handler = makeHandler({
        logger,
        onError,
        handlers: {
          TestOperation: async () => {
            throw original;
          },
        },
      });

      const response = await handler.handle(makeServerRequest());

      expect(response.statusCode).toBe(400);
      expect(onError).toHaveBeenCalledWith("TestOperation", original);
      expect(logger.error).toHaveBeenCalledExactlyOnceWith(expect.any(String), {
        operation: "TestOperation",
        error: original,
      });
      expect(vi.mocked(logger.error).mock.invocationCallOrder[0]).toBeLessThan(onError.mock.invocationCallOrder[0]);
    });

    it.each(["onError", "error serialization"])(
      "logs exceptions from %s without losing the original exception",
      async (phase) => {
        const logger = makeLogger();
        const original = new Error("Operation failed");
        const secondary = new Error("Error handling failed");
        const protocol = new SmithyRpcV2CborServerProtocol({ defaultNamespace: "test.ns" });
        if (phase === "error serialization") {
          vi.spyOn(protocol, "serializeResponse").mockRejectedValue(secondary);
        }
        const handler = makeHandler({
          logger,
          protocols: [protocol],
          onError:
            phase === "onError"
              ? () => {
                  throw secondary;
                }
              : undefined,
          handlers: {
            TestOperation: async () => {
              throw original;
            },
          },
        });

        await expect(handler.handle(makeServerRequest())).rejects.toBe(secondary);

        expect(logger.error).toHaveBeenCalledTimes(2);
        expect(logger.error).toHaveBeenNthCalledWith(1, expect.any(String), {
          operation: "TestOperation",
          error: original,
        });
        expect(logger.error).toHaveBeenNthCalledWith(2, expect.any(String), {
          operation: "TestOperation",
          error: secondary,
        });
      }
    );

    it("logs an exception once when error handling throws the same exception", async () => {
      const logger = makeLogger();
      const exception = new Error("Operation failed");
      const handler = makeHandler({
        logger,
        onError: () => {
          throw exception;
        },
        handlers: {
          TestOperation: async () => {
            throw exception;
          },
        },
      });

      await expect(handler.handle(makeServerRequest())).rejects.toBe(exception);

      expect(logger.error).toHaveBeenCalledExactlyOnceWith(expect.any(String), {
        operation: "TestOperation",
        error: exception,
      });
    });

    it("preserves the error response when the logger throws", async () => {
      const exception = new Error("Operation failed");
      const logger = makeLogger();
      vi.mocked(logger.error).mockImplementation(() => {
        throw new Error("Logger failed");
      });
      const handler = makeHandler({
        logger,
        handlers: {
          TestOperation: async () => {
            throw exception;
          },
        },
      });

      const response = await handler.handle(makeServerRequest());

      expect(response.statusCode).toBe(500);
      expect(logger.error).toHaveBeenCalledExactlyOnceWith(expect.any(String), {
        operation: "TestOperation",
        error: exception,
      });
    });

    it.each([false, true])("warns once for an unclaimed request (warning failure: %s)", async (warningFails) => {
      const logger = makeLogger();
      if (warningFails) {
        vi.mocked(logger.warn).mockImplementation(() => {
          throw new Error("Logger failed");
        });
      }
      const handler = makeHandler({ logger });
      const request = makeHttpRequest("private-operation");
      request.headers = { authorization: "private-token" };
      request.path = "/private-path";
      request.body = "private-body";
      request.query = { privateQuery: "private-query" };

      const response = await handler.handle(makeServerRequest(request));

      expect(response.statusCode).toBe(400);
      expect(response.body).toBe("Malformed request");
      expect(logger.warn).toHaveBeenCalledExactlyOnceWith(
        "@smithy/server-common::SchemaServiceHandler: no protocol accepted the request."
      );
      expect(logger.error).not.toHaveBeenCalled();
      expect(JSON.stringify(vi.mocked(logger.warn).mock.calls)).not.toContain("private-");
    });

    it("logs unknown operations without logging request content", async () => {
      const logger = makeLogger();
      const protocol = new SmithyRpcV2CborServerProtocol({ defaultNamespace: "test.ns" });
      const getShapeId = vi.spyOn(protocol, "getShapeId");
      const handler = makeHandler({ logger, protocols: [protocol] });
      expect(getShapeId).toHaveBeenCalledTimes(1);
      getShapeId.mockImplementation(() => {
        throw new Error("Do not call protocol methods while logging");
      });
      const request = makeHttpRequest("private-operation");
      request.headers.authorization = "private-token";
      request.query = { privateQuery: "private-query" };
      request.body = "private-body";

      const response = await handler.handle(makeServerRequest(request));

      expect(response.statusCode).toBe(404);
      expect(logger.error).toHaveBeenCalledExactlyOnceWith(expect.any(String), {
        operation: undefined,
        error: expect.objectContaining({ name: "UnknownOperationException" }),
      });
      expect(logger.warn).not.toHaveBeenCalled();
      expect(getShapeId).toHaveBeenCalledTimes(1);
      expect(JSON.stringify(vi.mocked(logger.error).mock.calls)).not.toContain("private-");
      expect(JSON.stringify(vi.mocked(logger.debug).mock.calls)).not.toContain("private-");
    });

    it.each(["begin", "addTime", "setProperty", "recordRequestOutcome", "addCount", "end"] as const)(
      "warns once when metrics %s fails and preserves the response",
      async (method) => {
        const logger = makeLogger();
        const recorder = new TestRecorder();
        const exception = new Error("Metrics failed");
        const fail = vi.spyOn(recorder, method).mockImplementation(() => {
          throw exception;
        });
        const end = method === "end" ? fail : vi.spyOn(recorder, "end");
        const handler = makeHandler({ logger, metricsRecorderFactory: { create: () => recorder } });

        const response = await handler.handle(makeServerRequest());

        expect(response.statusCode).toBe(200);
        expect(fail).toHaveBeenCalled();
        expect(end).toHaveBeenCalledTimes(1);
        expect(logger.warn).toHaveBeenCalledExactlyOnceWith(
          "@smithy/server-common::SchemaServiceHandler: metrics recording failed.",
          {
            operation: method === "begin" ? undefined : "TestOperation",
            error: exception,
          }
        );
        expect(logger.error).not.toHaveBeenCalled();
      }
    );

    it("limits metrics warnings to one per request across repeated and concurrent failures", async () => {
      const logger = makeLogger();
      const create = () => {
        const recorder = new TestRecorder();
        for (const method of ["begin", "addTime", "setProperty", "recordRequestOutcome", "addCount", "end"] as const) {
          vi.spyOn(recorder, method).mockImplementation(() => {
            throw new Error(`Metrics ${method} failed`);
          });
        }
        return recorder;
      };
      const handler = makeHandler({ logger, metricsRecorderFactory: { create } });

      const responses = await Promise.all([handler.handle(makeServerRequest()), handler.handle(makeServerRequest())]);

      expect(responses.map((response) => response.statusCode)).toEqual([200, 200]);
      expect(logger.warn).toHaveBeenCalledTimes(2);
      expect(logger.error).not.toHaveBeenCalled();
    });

    it.each([false, true])(
      "preserves the response when metrics and warning logging fail (operation failure: %s)",
      async (operationFails) => {
        const logger = makeLogger();
        const metricsError = new Error("Metrics failed");
        const operationError = new Error("Operation failed");
        const recorder = new TestRecorder();
        vi.spyOn(recorder, "addTime").mockImplementation(() => {
          throw metricsError;
        });
        vi.mocked(logger.warn).mockImplementation(() => {
          throw new Error("Logger failed");
        });
        const end = vi.spyOn(recorder, "end");
        const onError = vi.fn();
        const handler = makeHandler({
          logger,
          onError,
          metricsRecorderFactory: { create: () => recorder },
          handlers: {
            TestOperation: async () => {
              if (operationFails) {
                throw operationError;
              }
              return {};
            },
          },
        });

        const response = await handler.handle(makeServerRequest());

        expect(response.statusCode).toBe(operationFails ? 500 : 200);
        expect(logger.warn).toHaveBeenCalledTimes(1);
        expect(end).toHaveBeenCalledTimes(1);
        if (operationFails) {
          expect(onError).toHaveBeenCalledExactlyOnceWith("TestOperation", operationError);
          expect(logger.error).toHaveBeenCalledExactlyOnceWith(expect.any(String), {
            operation: "TestOperation",
            error: operationError,
          });
        } else {
          expect(onError).not.toHaveBeenCalled();
          expect(logger.error).not.toHaveBeenCalled();
        }
      }
    );
  });

  it("snapshots user attributes once and exposes the same view everywhere", async () => {
    const serverRequest = makeServerRequest();
    serverRequest.userAttributes.set("customId", "initial");
    const seen: ReadonlyMap<string | symbol, unknown>[] = [];
    const handler = makeHandler({
      interceptors: [
        {
          readBeforeExecution(hook) {
            seen.push(hook.userAttributes);
            serverRequest.userAttributes.set("customId", "changed-after-snapshot");
          },
          readBeforeInvocation(hook) {
            seen.push(hook.userAttributes);
          },
        },
      ],
      handlers: {
        TestOperation: async (_input, context) => {
          seen.push(context.userAttributes);
          expect(context.userAttributes.get("customId")).toBe("initial");
          return {};
        },
      },
    });

    await handler.handle(serverRequest);

    expect(seen).toHaveLength(3);
    expect(seen.every((attributes) => attributes === seen[0])).toBe(true);
    expect(serverRequest.userAttributes.get("customId")).toBe("changed-after-snapshot");
  });

  it("claims the framework request, then routes and deserializes the replacement", async () => {
    const frameworkRequest = makeHttpRequest("UnknownOperation");
    const replacementRequest = makeHttpRequest();
    replacementRequest.headers["x-replacement"] = "true";
    const protocol = new SmithyRpcV2CborServerProtocol({
      defaultNamespace: "test.ns",
    });
    const claim = vi.spyOn(protocol, "claim");
    const route = vi.spyOn(protocol, "route");
    const deserializeRequest = vi.spyOn(protocol, "deserializeRequest");
    let hookRequest: Readonly<HttpRequest> | undefined;
    let operationRequest: Readonly<HttpRequest> | undefined;
    const handler = makeHandler({
      protocols: [protocol],
      interceptors: [
        {
          modifyBeforeDeserialization() {
            return replacementRequest;
          },
          readAfterDeserialization(hook) {
            hookRequest = hook.request;
          },
        },
      ],
      handlers: {
        TestOperation: async (_input, context) => {
          operationRequest = context.request.request;
          return {};
        },
      },
    });

    await handler.handle(makeServerRequest(frameworkRequest));

    expect(claim).toHaveBeenCalledTimes(1);
    expect(claim.mock.calls[0][0]).toBe(frameworkRequest);
    expect(route).toHaveBeenCalledTimes(1);
    expect(route.mock.calls[0][0]).toBe(replacementRequest);
    expect(deserializeRequest).toHaveBeenCalledTimes(1);
    expect(deserializeRequest.mock.calls[0][2]).toBe(replacementRequest);
    expect(hookRequest).toBe(frameworkRequest);
    expect(operationRequest).toBe(frameworkRequest);
  });

  it("claims the protocol first, then follows the traditional auth, modification, and routing order", async () => {
    const calls: string[] = [];
    const protocol = new SmithyRpcV2CborServerProtocol({
      defaultNamespace: "test.ns",
    });
    const originalClaim = protocol.claim.bind(protocol);
    vi.spyOn(protocol, "claim").mockImplementation((request, logger) => {
      calls.push("claim");
      return originalClaim(request, logger);
    });
    const originalRoute = protocol.route.bind(protocol);
    vi.spyOn(protocol, "route").mockImplementation((request, operationSchemas, logger) => {
      calls.push("route");
      return originalRoute(request, operationSchemas, logger);
    });
    const handler = makeHandler({
      protocols: [protocol],
      metricsRecorderFactory: {
        create() {
          calls.push("recorder");
          return new TestRecorder();
        },
      },
      interceptors: [
        {
          readBeforeExecution() {
            calls.push("readBeforeExecution");
          },
          modifyBeforeDeserialization(hook) {
            calls.push("modifyBeforeDeserialization");
            return hook.request as HttpRequest;
          },
        },
      ],
      authSchemes: [
        {
          name: "auth",
          authenticate: async () => {
            calls.push("authenticate");
            return { principal: "user" };
          },
        },
      ],
    });

    await handler.handle(makeServerRequest());

    expect(calls.slice(0, 6)).toEqual([
      "claim",
      "recorder",
      "readBeforeExecution",
      "authenticate",
      "modifyBeforeDeserialization",
      "route",
    ]);
  });

  it("does not start hooks or authentication when no protocol claims the request", async () => {
    const protocol = new SmithyRpcV2CborServerProtocol({
      defaultNamespace: "test.ns",
    });
    vi.spyOn(protocol, "claim").mockReturnValue(false);
    const createRecorder = vi.fn(() => new TestRecorder());
    const readBeforeExecution = vi.fn();
    const authenticate = vi.fn(async () => ({ principal: "user" }));
    const handler = makeHandler({
      protocols: [protocol],
      metricsRecorderFactory: { create: createRecorder },
      interceptors: [{ readBeforeExecution }],
      authSchemes: [{ name: "auth", authenticate }],
    });

    const response = await handler.handle(makeServerRequest());

    expect(response.statusCode).toBe(400);
    expect(createRecorder).not.toHaveBeenCalled();
    expect(readBeforeExecution).not.toHaveBeenCalled();
    expect(authenticate).not.toHaveBeenCalled();
  });

  it("provides only available state to completion hooks after pipeline errors", async () => {
    const completionStates: RequestCompletionHook<TestIdentity, "native">[] = [];
    const interceptor: SchemaServerInterceptor<TestIdentity, "native"> = {
      modifyBeforeCompletion(hook) {
        completionStates.push(hook);
        return hook.response;
      },
    };

    const authResponse = await makeHandler({
      authSchemes: [{ name: "reject", authenticate: async () => null }],
      interceptors: [interceptor],
    }).handle(makeServerRequest());
    expect(authResponse.statusCode).toBe(401);
    expect(completionStates[0]?.operation).toBeUndefined();
    expect(completionStates[0]?.input).toBeUndefined();
    expect(completionStates[0]?.output).toBeUndefined();

    const routingResponse = await makeHandler({
      interceptors: [interceptor],
    }).handle(makeServerRequest(makeHttpRequest("UnknownOperation")));
    expect(routingResponse.statusCode).toBe(404);
    expect(completionStates[1]?.operation).toBeUndefined();
    expect(completionStates[1]?.input).toBeUndefined();
    expect(completionStates[1]?.output).toBeUndefined();

    const protocol = new SmithyRpcV2CborServerProtocol({
      defaultNamespace: "test.ns",
    });
    vi.spyOn(protocol, "deserializeRequest").mockRejectedValue(new SerializationException());
    const deserializationResponse = await makeHandler({
      protocols: [protocol],
      interceptors: [interceptor],
    }).handle(makeServerRequest());
    expect(deserializationResponse.statusCode).toBe(400);
    expect(completionStates[2]?.operation).toBe("TestOperation");
    expect(completionStates[2]?.input).toBeUndefined();
    expect(completionStates[2]?.output).toBeUndefined();
  });

  it("adds the authenticated caller to a new read-only identity after readBeforeExecution", async () => {
    let beforeIdentity: Readonly<TestIdentity> | undefined;
    let authenticatedIdentity: Readonly<TestIdentity> | undefined;
    let operationIdentity: Readonly<TestIdentity> | undefined;
    const authenticate = vi.fn(
      async (_request: Readonly<HttpRequest>, identity: Readonly<TestIdentity>): Promise<Caller> => {
        expect(identity).toEqual({});
        expect(Object.isFrozen(identity)).toBe(true);
        return { principal: "user-1" };
      }
    );
    const handler = makeHandler({
      authSchemes: [{ name: "test", authenticate }],
      interceptors: [
        {
          readBeforeExecution(hook) {
            beforeIdentity = hook.identity;
          },
          readAfterAuthentication(hook) {
            authenticatedIdentity = hook.identity;
            expect(hook.caller).toEqual({ principal: "user-1" });
          },
        },
      ],
      handlers: {
        TestOperation: async (_input, context) => {
          operationIdentity = context.identity;
          return {};
        },
      },
    });

    await handler.handle(makeServerRequest());

    expect(beforeIdentity).toEqual({});
    expect(authenticatedIdentity).toEqual({
      caller: { principal: "user-1" },
    });
    expect(operationIdentity).toBe(authenticatedIdentity);
    expect(beforeIdentity).not.toBe(authenticatedIdentity);
    expect(Object.isFrozen(authenticatedIdentity)).toBe(true);
    expect(Object.isFrozen(authenticatedIdentity?.caller)).toBe(true);
  });

  it("uses first-success authentication order", async () => {
    const calls: string[] = [];
    const handler = makeHandler({
      authSchemes: [
        {
          name: "first",
          authenticate: async () => {
            calls.push("first");
            return null;
          },
        },
        {
          name: "second",
          authenticate: async () => {
            calls.push("second");
            return { principal: "second" };
          },
        },
        {
          name: "third",
          authenticate: async () => {
            calls.push("third");
            return { principal: "third" };
          },
        },
      ],
    });

    await handler.handle(makeServerRequest());

    expect(calls).toEqual(["first", "second"]);
  });

  it("runs every traditional interceptor point in newest-registration-first order", async () => {
    const calls: string[] = [];
    const logger = makeLogger();
    const loggers: Array<Logger | undefined> = [];
    const makeInterceptor = (name: string): SchemaServerInterceptor<TestIdentity, "native"> => ({
      readBeforeExecution(hook) {
        loggers.push(hook.logger);
        calls.push(`${name}:readBeforeExecution`);
      },
      readAfterAuthentication(hook) {
        loggers.push(hook.logger);
        calls.push(`${name}:readAfterAuthentication`);
      },
      modifyBeforeDeserialization(hook) {
        loggers.push(hook.logger);
        calls.push(`${name}:modifyBeforeDeserialization`);
        return hook.request as HttpRequest;
      },
      readAfterDeserialization(hook) {
        loggers.push(hook.logger);
        calls.push(`${name}:readAfterDeserialization`);
      },
      modifyBeforeValidation(hook) {
        loggers.push(hook.logger);
        calls.push(`${name}:modifyBeforeValidation`);
        return hook.input;
      },
      readAfterValidation(hook) {
        loggers.push(hook.logger);
        calls.push(`${name}:readAfterValidation`);
      },
      readBeforeInvocation(hook) {
        loggers.push(hook.logger);
        calls.push(`${name}:readBeforeInvocation`);
      },
      readAfterInvocation(hook) {
        loggers.push(hook.logger);
        calls.push(`${name}:readAfterInvocation`);
      },
      modifyBeforeSerialization(hook) {
        loggers.push(hook.logger);
        calls.push(`${name}:modifyBeforeSerialization`);
        return hook.output;
      },
      readAfterSerialization(hook) {
        loggers.push(hook.logger);
        calls.push(`${name}:readAfterSerialization`);
      },
      modifyBeforeCompletion(hook) {
        loggers.push(hook.logger);
        calls.push(`${name}:modifyBeforeCompletion`);
        return hook.response;
      },
      readAfterExecution(hook) {
        loggers.push(hook.logger);
        calls.push(`${name}:readAfterExecution`);
      },
    });
    const handler = makeHandler({
      logger,
      authSchemes: [
        {
          name: "auth",
          authenticate: async () => ({ principal: "user" }),
        },
      ],
      interceptors: [makeInterceptor("first"), makeInterceptor("second")],
    });

    await handler.handle(makeServerRequest());

    expect(calls).toEqual(
      [
        "readBeforeExecution",
        "readAfterAuthentication",
        "modifyBeforeDeserialization",
        "readAfterDeserialization",
        "modifyBeforeValidation",
        "readAfterValidation",
        "readBeforeInvocation",
        "readAfterInvocation",
        "modifyBeforeSerialization",
        "readAfterSerialization",
        "modifyBeforeCompletion",
        "readAfterExecution",
      ].flatMap((hook) => [`second:${hook}`, `first:${hook}`])
    );
    expect(loggers).toHaveLength(24);
    for (const hookLogger of loggers) {
      expect(hookLogger).toBe(logger);
    }
  });

  it("creates and finalizes one recorder with traditional metric names", async () => {
    const recorder = new TestRecorder();
    const create = vi.fn(() => recorder);
    const logger = makeLogger();
    const handler = makeHandler({
      logger,
      metricsRecorderFactory: { create },
    });

    await handler.handle(makeServerRequest());

    expect(create).toHaveBeenCalledTimes(1);
    expect(recorder.events[0]).toEqual({ type: "begin" });
    expect(
      recorder.events
        .filter((event): event is Extract<RecorderEvent, { type: "time" }> => event.type === "time")
        .map((event) => event.name)
    ).toEqual(["DeserializationTime", "ValidationTime", "ActivityTime", "SerializationTime"]);
    expect(recorder.events).toContainEqual({
      type: "property",
      name: "Operation",
      value: "TestOperation",
    });
    expect(recorder.events).toContainEqual({
      type: "outcome",
      outcome: "Success",
    });
    expect(countValue(recorder, "Error")).toBe(0);
    expect(countValue(recorder, "Fault")).toBe(0);
    expect(countValue(recorder, "Failure")).toBe(0);
    expect(recorder.events.at(-1)).toEqual({ type: "end" });
    for (const method of Object.values(logger)) {
      expect(method).not.toHaveBeenCalled();
    }
  });

  it("classifies modeled, framework, and unhandled errors like the traditional pipeline", async () => {
    const modeledRecorder = new TestRecorder();
    const modeled = makeHandler({
      metricsRecorderFactory: { create: () => modeledRecorder },
      handlers: {
        TestOperation: async () => {
          throw new ServiceException({
            name: "ModeledError",
            $fault: "client",
          });
        },
      },
    });
    await modeled.handle(makeServerRequest());
    expect(countValue(modeledRecorder, "Error")).toBe(1);
    expect(countValue(modeledRecorder, "Fault")).toBe(0);
    expect(countValue(modeledRecorder, "Failure")).toBe(0);

    const frameworkRecorder = new TestRecorder();
    const framework = makeHandler({
      metricsRecorderFactory: { create: () => frameworkRecorder },
      authSchemes: [{ name: "reject", authenticate: async () => null }],
    });
    await framework.handle(makeServerRequest());
    expect(countValue(frameworkRecorder, "Error")).toBe(0);
    expect(countValue(frameworkRecorder, "Fault")).toBe(1);
    expect(countValue(frameworkRecorder, "Failure")).toBe(0);

    const failureRecorder = new TestRecorder();
    const failure = makeHandler({
      metricsRecorderFactory: { create: () => failureRecorder },
      handlers: {
        TestOperation: async () => {
          throw new Error("unhandled");
        },
      },
    });
    await failure.handle(makeServerRequest());
    expect(countValue(failureRecorder, "Error")).toBe(0);
    expect(countValue(failureRecorder, "Fault")).toBe(1);
    expect(countValue(failureRecorder, "Failure")).toBe(1);
  });

  it("runs readAfterExecution only for interceptors that entered the request", async () => {
    const calls: string[] = [];
    const handler = makeHandler({
      interceptors: [
        {
          readBeforeExecution() {
            calls.push("throws");
            throw new Error("stop");
          },
          readAfterExecution() {
            calls.push("throws:after");
          },
        },
        {
          readBeforeExecution() {
            calls.push("entered");
          },
          readAfterExecution() {
            calls.push("entered:after");
          },
        },
      ],
    });

    const response = await handler.handle(makeServerRequest());

    expect(response).toBeInstanceOf(HttpResponse);
    expect(calls).toEqual(["entered", "throws", "entered:after"]);
  });

  it("does not let readAfterExecution failures replace the response", async () => {
    const logger = makeLogger();
    const exception = new Error("Completion hook failed");
    const handler = makeHandler({
      logger,
      interceptors: [
        {
          readAfterExecution() {
            throw exception;
          },
        },
      ],
    });

    const response = await handler.handle(makeServerRequest());

    expect(response.statusCode).toBe(200);
    expect(logger.error).toHaveBeenCalledExactlyOnceWith(expect.any(String), {
      operation: "TestOperation",
      error: exception,
    });
  });
});
