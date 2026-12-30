import http from "node:http";
import http2 from "node:http2";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createXYZServiceHandler } from "xyz-schema-server";
import {
  XYZServiceClient,
  GetNumbersCommand,
  CamelCaseOperationCommand,
  HttpLabelCommandCommand,
  ValidatedOperationCommand,
  TradeEventStreamCommand,
} from "xyz-schema";
import {
  SmithyRpcV2CborServerProtocol,
  SmithyRpcV2JsonServerProtocol,
  AwsRestJsonServerProtocol,
  AwsJsonRpcServerProtocol,
  SchemaServiceHandler,
} from "../src/index";
import { HttpRequest, SmithyRpcV2JsonProtocol } from "@smithy/core/protocols";
import { nv } from "@smithy/core/serde";
import { AwsRestJsonProtocol, AwsJson1_0Protocol } from "@aws-sdk/core/protocols";
import { GetNumbers$, camelCaseOperation$ } from "xyz-schema-server";
import { createServerRequest, writeResponse } from "@smithy/server-node";
import { NodeHttpHandler } from "@smithy/node-http-handler";

/**
 * End-to-end integration test that stands up a real Node.js HTTP server
 * backed by the schema-based server handler with BOTH SmithyRpcV2Cbor and
 * AwsRestJson1 protocols registered. The server routes requests to the
 * appropriate protocol based on headers.
 *
 * Two clients are created: one using the default CBOR protocol and one
 * overridden to use restJson1. Both hit the same server.
 */
describe("Multi-protocol schema SSDK over HTTP", () => {
  let server: http.Server;
  let cborClient: XYZServiceClient;
  let jsonClient: XYZServiceClient;
  let jsonRpcClient: XYZServiceClient;
  let rpcV2JsonClient: XYZServiceClient;
  let baseUrl: string;

  const handler = createXYZServiceHandler({
    protocols: [
      new SmithyRpcV2CborServerProtocol({ defaultNamespace: "org.xyz.v1" }),
      new SmithyRpcV2JsonServerProtocol({ defaultNamespace: "org.xyz.v1" }),
      new AwsRestJsonServerProtocol({ defaultNamespace: "org.xyz.v1" }),
      new AwsJsonRpcServerProtocol({ defaultNamespace: "org.xyz.v1" }),
    ],
    handlers: {
      async GetNumbers(input) {
        const inputNumbers = input.numbers ?? {};
        const doubled = Object.values(inputNumbers).map((n) => n * 2);
        return {
          numbers: doubled,
          nextToken: input.startToken ? `next-${input.startToken}` : undefined,
          bigInteger: input.bigInteger ? input.bigInteger * BigInt(2) : undefined,
          // Echo bigDecimal back unchanged to exercise arbitrary-precision round-trip.
          bigDecimal: input.bigDecimal,
        };
      },
      async camelCaseOperation(input) {
        const reversed = input.token ? input.token.split("").reverse().join("") : "empty";
        return {
          token: reversed,
          results: [new Uint8Array([1, 2, 3]), new Uint8Array([4, 5, 6])],
        };
      },
      async HttpLabelCommand(_input) {
        return {};
      },
      async ListFacets(_input) {
        return {};
      },
      async HostPrefixOperation(_input) {
        return {};
      },
      async TradeEventStream(input) {
        // Echo the event stream back, prefixed with the sessionId from the initial message.
        const prefix = input.sessionId ?? "no-session";
        const inputEvents = input.eventStream;
        const outputEvents = (async function* () {
          if (inputEvents) {
            for await (const event of inputEvents) {
              if (event.alpha) {
                yield { alpha: { ...event.alpha, id: `${prefix}:${event.alpha.id}` } };
              } else if (event.gamma) {
                yield { gamma: event.gamma };
              } else if (event.delta) {
                yield { delta: { ...event.delta, name: `${prefix}:${event.delta.name}` } };
              } else {
                yield event;
              }
            }
          }
        })();
        return {
          sessionId: `ack-${prefix}`,
          eventStream: outputEvents,
        };
      },
      async PublishEvents() {
        return { eventCount: 0, message: "not tested over h1" };
      },
      async SubscribeToEvents() {
        return { subscriptionId: "n/a", events: (async function* () {})() };
      },
      async ValidatedOperation(input) {
        return {
          message: `Hello, ${input.username}! You are ${input.age} years old.`,
        };
      },
      async UnionMemberCollisionOperation(input) {
        return { thing: input.thing };
      },
    },
  });

  beforeAll(async () => {
    server = http.createServer(async (req, res) => {
      const httpResponse = await handler.handle(createServerRequest(req));
      writeResponse(httpResponse, res);
    });

    await new Promise<void>((resolve) => {
      server.listen(0, "127.0.0.1", () => resolve());
    });

    const addr = server.address() as { port: number };
    baseUrl = `http://127.0.0.1:${addr.port}`;

    // CBOR client — uses default protocol. Override requestHandler to HTTP/1.1
    // since the main test server is H1 (event stream tests use a separate H2 server).
    cborClient = new XYZServiceClient({
      endpoint: baseUrl,
      apiKey: { apiKey: "test-key" },
      requestHandler: new NodeHttpHandler(),
    });

    // restJson1 client — overrides protocol.
    jsonClient = new XYZServiceClient({
      endpoint: baseUrl,
      apiKey: { apiKey: "test-key" },
      protocol: AwsRestJsonProtocol,
      protocolSettings: {
        defaultNamespace: "org.xyz.v1",
      },
      requestHandler: new NodeHttpHandler(),
    });

    // AWS JSON 1.0 RPC client — overrides protocol.
    jsonRpcClient = new XYZServiceClient({
      endpoint: baseUrl,
      apiKey: { apiKey: "test-key" },
      protocol: AwsJson1_0Protocol,
      protocolSettings: {
        defaultNamespace: "org.xyz.v1",
        serviceTarget: "XYZService",
      },
      requestHandler: new NodeHttpHandler(),
    });

    // Smithy RPCv2 JSON client — overrides protocol.
    rpcV2JsonClient = new XYZServiceClient({
      endpoint: baseUrl,
      apiKey: { apiKey: "test-key" },
      protocol: SmithyRpcV2JsonProtocol,
      protocolSettings: {
        defaultNamespace: "org.xyz.v1",
      },
      requestHandler: new NodeHttpHandler(),
    });
  });

  afterAll(async () => {
    cborClient.destroy();
    jsonClient.destroy();
    jsonRpcClient.destroy();
    rpcV2JsonClient.destroy();
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  });

  describe("CBOR protocol (smithy.protocols#rpcv2Cbor)", () => {
    it("GetNumbers: doubles input numbers", async () => {
      const response = await cborClient.send(
        new GetNumbersCommand({
          numbers: { a: 5, b: 10, c: 25 },
          startToken: "page1",
        })
      );
      expect(response.numbers).toEqual([10, 20, 50]);
      expect(response.nextToken).toBe("next-page1");
    });

    it("GetNumbers: handles bigInteger round-trip", async () => {
      const response = await cborClient.send(
        new GetNumbersCommand({
          bigInteger: BigInt("9007199254740993"),
        })
      );
      expect(response.bigInteger).toBe(BigInt("18014398509481986"));
    });

    it("camelCaseOperation: reverses the token", async () => {
      const response = await cborClient.send(new CamelCaseOperationCommand({ token: "smithy" }));
      expect(response.token).toBe("yhtims");
      expect(response.results).toHaveLength(2);
    });

    it("HttpLabelCommand: round-trips successfully", async () => {
      const response = await cborClient.send(
        new HttpLabelCommandCommand({ LabelDoesNotApplyToRpcProtocol: "my-label-value" })
      );
      expect(response).toBeDefined();
    });

    it("unknown operation returns an error", async () => {
      const response = await new Promise<{ statusCode: number }>((resolve, reject) => {
        const req = http.request(
          `${baseUrl}/service/org.xyz.v1%23XYZService/operation/NonExistent`,
          {
            method: "POST",
            headers: {
              "content-type": "application/cbor",
              "smithy-protocol": "rpc-v2-cbor",
            },
          },
          (res) => {
            res.resume();
            res.on("end", () => resolve({ statusCode: res.statusCode! }));
          }
        );
        req.on("error", reject);
        req.end();
      });
      expect(response.statusCode).toBeGreaterThanOrEqual(400);
    });
  });

  describe("restJson1 protocol (aws.protocols#restJson1)", () => {
    it("GetNumbers: doubles input numbers", async () => {
      const response = await jsonClient.send(
        new GetNumbersCommand({
          numbers: { a: 3, b: 7 },
          startToken: "tok",
        })
      );
      expect(response.numbers).toEqual([6, 14]);
      expect(response.nextToken).toBe("next-tok");
    });

    it("GetNumbers: returns empty list when no input", async () => {
      const response = await jsonClient.send(new GetNumbersCommand({}));
      expect(response.numbers).toEqual([]);
      expect(response.nextToken).toBeUndefined();
    });

    it("camelCaseOperation: reverses the token", async () => {
      const response = await jsonClient.send(new CamelCaseOperationCommand({ token: "hello" }));
      expect(response.token).toBe("olleh");
    });

    it("camelCaseOperation: returns 'empty' when no token", async () => {
      const response = await jsonClient.send(new CamelCaseOperationCommand({}));
      expect(response.token).toBe("empty");
    });

    it("HttpLabelCommand: round-trips successfully", async () => {
      const response = await jsonClient.send(
        new HttpLabelCommandCommand({ LabelDoesNotApplyToRpcProtocol: "json-label" })
      );
      expect(response).toBeDefined();
    });
  });

  describe("awsJson1_0 protocol (aws.protocols#awsJson1_0)", () => {
    it("GetNumbers: doubles input numbers", async () => {
      const response = await jsonRpcClient.send(
        new GetNumbersCommand({
          numbers: { x: 4, y: 8 },
          startToken: "rpc-tok",
        })
      );
      expect(response.numbers).toEqual([8, 16]);
      expect(response.nextToken).toBe("next-rpc-tok");
    });

    it("GetNumbers: returns empty list when no input", async () => {
      const response = await jsonRpcClient.send(new GetNumbersCommand({}));
      expect(response.numbers).toEqual([]);
      expect(response.nextToken).toBeUndefined();
    });

    it("camelCaseOperation: reverses the token", async () => {
      const response = await jsonRpcClient.send(new CamelCaseOperationCommand({ token: "rpc" }));
      expect(response.token).toBe("cpr");
    });

    it("camelCaseOperation: returns 'empty' when no token", async () => {
      const response = await jsonRpcClient.send(new CamelCaseOperationCommand({}));
      expect(response.token).toBe("empty");
    });

    it("ValidatedOperation: accepts valid input", async () => {
      const response = await jsonRpcClient.send(
        new ValidatedOperationCommand({
          username: "charlie",
          age: 40,
          email: "charlie@test.com",
          tags: ["ops"],
          address: { zipCode: "55555", state: "MN" },
        })
      );
      expect(response.message).toBe("Hello, charlie! You are 40 years old.");
    });

    it("ValidatedOperation: server rejects invalid input", async () => {
      await expect(
        jsonRpcClient.send(
          new ValidatedOperationCommand({
            username: "",
            age: 0,
            email: "bad",
            tags: [],
          })
        )
      ).rejects.toThrow();
    });
  });

  describe("rpcv2Json protocol (smithy.protocols#rpcv2Json)", () => {
    it("GetNumbers: doubles input numbers", async () => {
      const response = await rpcV2JsonClient.send(
        new GetNumbersCommand({
          numbers: { p: 6, q: 9 },
          startToken: "json-tok",
        })
      );
      expect(response.numbers).toEqual([12, 18]);
      expect(response.nextToken).toBe("next-json-tok");
    });

    it("GetNumbers: returns empty list when no input", async () => {
      const response = await rpcV2JsonClient.send(new GetNumbersCommand({}));
      expect(response.numbers).toEqual([]);
      expect(response.nextToken).toBeUndefined();
    });

    it("camelCaseOperation: reverses the token", async () => {
      const response = await rpcV2JsonClient.send(new CamelCaseOperationCommand({ token: "rpcv2json" }));
      expect(response.token).toBe("nosj2vcpr");
    });

    it("GetNumbers: bigInteger round-trips with full precision (exceeds Number range)", async () => {
      // Value larger than Number.MAX_SAFE_INTEGER; RPCv2 JSON transmits it as a
      // string, so precision must survive the client -> server -> client round-trip.
      const response = await rpcV2JsonClient.send(
        new GetNumbersCommand({
          bigInteger: BigInt("9223372036854775807"),
        })
      );
      // Server doubles it: 9223372036854775807 * 2 = 18446744073709551614.
      expect(response.bigInteger).toBe(BigInt("18446744073709551614"));
    });

    it("GetNumbers: bigDecimal round-trips with full precision", async () => {
      // High-precision decimal transmitted as a JSON string per the spec; the
      // server echoes it back unchanged.
      const response = await rpcV2JsonClient.send(
        new GetNumbersCommand({
          bigDecimal: nv("0.10000000000000000000000054321"),
        })
      );
      expect(response.bigDecimal?.string).toBe("0.10000000000000000000000054321");
    });

    it("ValidatedOperation: accepts valid input", async () => {
      const response = await rpcV2JsonClient.send(
        new ValidatedOperationCommand({
          username: "dana",
          age: 33,
          email: "dana@test.com",
          tags: ["dev"],
          address: { zipCode: "10001", state: "NY" },
        })
      );
      expect(response.message).toBe("Hello, dana! You are 33 years old.");
    });

    it("ValidatedOperation: server rejects invalid input", async () => {
      await expect(
        rpcV2JsonClient.send(
          new ValidatedOperationCommand({
            username: "",
            age: 0,
            email: "bad",
            tags: [],
          })
        )
      ).rejects.toThrow();
    });
  });

  describe("protocol routing", () => {
    it("same server handles CBOR, restJson1, awsJson1_0, and rpcv2Json requests concurrently", async () => {
      const [cborResult, jsonResult, rpcResult, rpcV2JsonResult] = await Promise.all([
        cborClient.send(new CamelCaseOperationCommand({ token: "cbor" })),
        jsonClient.send(new CamelCaseOperationCommand({ token: "json" })),
        jsonRpcClient.send(new CamelCaseOperationCommand({ token: "rpc1" })),
        rpcV2JsonClient.send(new CamelCaseOperationCommand({ token: "jsonv2" })),
      ]);
      expect(cborResult.token).toBe("robc");
      expect(jsonResult.token).toBe("nosj");
      expect(rpcResult.token).toBe("1cpr");
      expect(rpcV2JsonResult.token).toBe("2vnosj");
    });
  });

  describe("constraint validation (shared across protocols)", () => {
    it("CBOR client: server validates input constraints", async () => {
      const response = await cborClient.send(
        new ValidatedOperationCommand({
          username: "alice",
          age: 30,
          email: "alice@example.com",
          tags: ["admin"],
          address: { zipCode: "12345", state: "WA" },
        })
      );
      expect(response.message).toBe("Hello, alice! You are 30 years old.");
    });

    it("JSON client: server validates input constraints", async () => {
      const response = await jsonClient.send(
        new ValidatedOperationCommand({
          username: "bob",
          age: 25,
          email: "bob@test.com",
          tags: ["user"],
          address: { zipCode: "98101", state: "WA" },
        })
      );
      expect(response.message).toBe("Hello, bob! You are 25 years old.");
    });

    it("CBOR client: server rejects invalid input", async () => {
      await expect(
        cborClient.send(
          new ValidatedOperationCommand({
            username: "",
            age: 0,
            email: "invalid",
            tags: [],
          })
        )
      ).rejects.toThrow();
    });

    it("JSON client: server rejects invalid input", async () => {
      await expect(
        jsonClient.send(
          new ValidatedOperationCommand({
            username: "",
            age: 0,
            email: "invalid",
            tags: [],
          })
        )
      ).rejects.toThrow();
    });
  });

  describe("Event stream (bidirectional)", () => {
    let h2Server: http2.Http2Server;
    let h2CborClient: XYZServiceClient;
    let h2JsonRpcClient: XYZServiceClient;
    let h2RestJsonClient: XYZServiceClient;
    let h2RpcV2JsonClient: XYZServiceClient;

    async function collectEvents(iterable: AsyncIterable<any>): Promise<any[]> {
      const events: any[] = [];
      for await (const event of iterable) {
        events.push(event);
      }
      return events;
    }

    beforeAll(async () => {
      const h2Handler = createXYZServiceHandler({
        protocols: [
          new SmithyRpcV2CborServerProtocol({ defaultNamespace: "org.xyz.v1" }),
          new SmithyRpcV2JsonServerProtocol({ defaultNamespace: "org.xyz.v1", serviceName: "XYZService" }),
          new AwsJsonRpcServerProtocol({ defaultNamespace: "org.xyz.v1" }),
          new AwsRestJsonServerProtocol({ defaultNamespace: "org.xyz.v1" }),
        ],
        validationEnabled: false,
        handlers: {
          async GetNumbers() {
            return {};
          },
          async camelCaseOperation() {
            return {};
          },
          async HttpLabelCommand() {
            return {};
          },
          async ListFacets() {
            return {};
          },
          async HostPrefixOperation() {
            return {};
          },
          async TradeEventStream(input) {
            const prefix = input.sessionId ?? "no-session";
            const inputEvents = input.eventStream;
            const outputEvents = (async function* () {
              if (inputEvents) {
                for await (const event of inputEvents) {
                  if (event.alpha) {
                    yield { alpha: { ...event.alpha, id: `${prefix}:${event.alpha.id}` } };
                  } else if (event.gamma) {
                    yield { gamma: event.gamma };
                  } else if (event.delta) {
                    yield { delta: { ...event.delta, name: `${prefix}:${event.delta.name}` } };
                  } else {
                    yield event;
                  }
                }
              }
            })();
            return {
              sessionId: `ack-${prefix}`,
              eventStream: outputEvents,
            };
          },
          async PublishEvents(input) {
            // Input-only stream: consume events and return a summary.
            const events = await collectEvents(input.events ?? (async function* () {})());
            return {
              eventCount: events.length,
              message: `Received ${events.length} events on channel ${input.channel ?? "default"}`,
            };
          },
          async SubscribeToEvents(input) {
            // Output-only stream: return a stream of events based on the request.
            const max = input.maxEvents ?? 3;
            const channel = input.channel ?? "default";
            const outputEvents = (async function* () {
              for (let i = 0; i < max; ++i) {
                yield { notification: { topic: channel, payload: `event-${i}` } };
              }
            })();
            return {
              subscriptionId: `sub-${channel}`,
              events: outputEvents,
            };
          },
          async ValidatedOperation(input) {
            return { message: `Hello, ${input.username}!` };
          },
          async UnionMemberCollisionOperation(input) {
            return { thing: input.thing };
          },
        },
      });

      h2Server = http2.createServer();
      h2Server.on("stream", async (stream, headers) => {
        stream.on("error", () => {});
        const method = headers[":method"] as string;
        const path = headers[":path"] as string;
        const reqHeaders: Record<string, string> = {};
        for (const [key, value] of Object.entries(headers)) {
          if (!key.startsWith(":") && value !== undefined) {
            reqHeaders[key] = Array.isArray(value) ? value.join(", ") : value;
          }
        }

        const httpRequest = new HttpRequest({
          method,
          path,
          headers: reqHeaders,
          body: stream,
        });

        try {
          const httpResponse = await h2Handler.handle(createServerRequest(httpRequest));

          const responseHeaders: Record<string, string | number> = {
            ":status": httpResponse.statusCode,
          };
          for (const [key, value] of Object.entries(httpResponse.headers)) {
            responseHeaders[key] = value;
          }
          stream.respond(responseHeaders);

          if (httpResponse.body) {
            if (typeof httpResponse.body[Symbol.asyncIterator] === "function") {
              for await (const chunk of httpResponse.body as AsyncIterable<Uint8Array>) {
                stream.write(chunk);
              }
              stream.end();
            } else {
              stream.end(httpResponse.body);
            }
          } else {
            stream.end();
          }
        } catch (err: any) {
          if (!stream.destroyed) {
            stream.respond({ ":status": 500 });
            stream.end(err.message);
          }
        }
      });

      await new Promise<void>((resolve) => {
        h2Server.listen(0, "127.0.0.1", () => resolve());
      });
      const h2Port = (h2Server.address() as { port: number }).port;
      const h2BaseUrl = `http://127.0.0.1:${h2Port}`;

      h2CborClient = new XYZServiceClient({
        endpoint: h2BaseUrl,
        apiKey: { apiKey: "test-key" },
      });

      h2JsonRpcClient = new XYZServiceClient({
        endpoint: h2BaseUrl,
        apiKey: { apiKey: "test-key" },
        protocol: AwsJson1_0Protocol,
        protocolSettings: {
          defaultNamespace: "org.xyz.v1",
          serviceTarget: "XYZService",
        },
      });

      h2RestJsonClient = new XYZServiceClient({
        endpoint: h2BaseUrl,
        apiKey: { apiKey: "test-key" },
        protocol: AwsRestJsonProtocol,
        protocolSettings: {
          defaultNamespace: "org.xyz.v1",
        },
      });

      // Smithy RPCv2 JSON client — mirrors rpcV2JsonClient, over HTTP/2.
      h2RpcV2JsonClient = new XYZServiceClient({
        endpoint: h2BaseUrl,
        apiKey: { apiKey: "test-key" },
        protocol: SmithyRpcV2JsonProtocol,
        protocolSettings: {
          defaultNamespace: "org.xyz.v1",
        },
      });
    });

    afterAll(async () => {
      h2CborClient.destroy();
      h2JsonRpcClient.destroy();
      h2RestJsonClient.destroy();
      h2RpcV2JsonClient.destroy();
      await new Promise<void>((resolve, reject) => {
        h2Server.close((err) => (err ? reject(err) : resolve()));
      });
    });

    // --- Bidirectional (TradeEventStream) ---

    it("CBOR: bidirectional event stream with initial message", async () => {
      const response = await h2CborClient.send(
        new TradeEventStreamCommand({
          sessionId: "cbor-session",
          eventStream: (async function* () {
            yield { alpha: { id: "evt-1" } };
            yield { delta: { name: "trade-1", number: 42 } };
          })(),
        })
      );
      expect(response.sessionId).toBe("ack-cbor-session");
      const events = await collectEvents(response.eventStream!);
      expect(events).toHaveLength(2);
      expect(events[0].alpha?.id).toBe("cbor-session:evt-1");
      expect(events[1].delta?.name).toBe("cbor-session:trade-1");
      expect(events[1].delta?.number).toBe(42);
    });

    it("CBOR: eventHeader and eventPayload (gamma)", async () => {
      const response = await h2CborClient.send(
        new TradeEventStreamCommand({
          sessionId: "gamma-test",
          eventStream: (async function* () {
            yield { gamma: { sequenceNumber: 7, payload: { message: "hello", values: [1, 2, 3] } } };
          })(),
        })
      );
      expect(response.sessionId).toBe("ack-gamma-test");
      const events = await collectEvents(response.eventStream!);
      expect(events).toHaveLength(1);
      expect(events[0].gamma?.sequenceNumber).toBe(7);
      expect(events[0].gamma?.payload?.message).toBe("hello");
      expect(events[0].gamma?.payload?.values).toEqual([1, 2, 3]);
    });

    it("JSON RPC: bidirectional event stream with initial message", async () => {
      const response = await h2JsonRpcClient.send(
        new TradeEventStreamCommand({
          sessionId: "json-rpc-session",
          eventStream: (async function* () {
            yield { alpha: { id: "json-evt-1" } };
            yield { delta: { name: "json-trade", number: 99 } };
          })(),
        })
      );
      expect(response.sessionId).toBe("ack-json-rpc-session");
      const events = await collectEvents(response.eventStream!);
      expect(events).toHaveLength(2);
      expect(events[0].alpha?.id).toBe("json-rpc-session:json-evt-1");
      expect(events[1].delta?.name).toBe("json-rpc-session:json-trade");
    });

    it("REST JSON: bidirectional event stream with initial message in headers", async () => {
      const response = await h2RestJsonClient.send(
        new TradeEventStreamCommand({
          sessionId: "rest-session",
          eventStream: (async function* () {
            yield { alpha: { id: "rest-evt-1" } };
            yield { delta: { name: "rest-trade", number: 77 } };
          })(),
        })
      );
      // REST protocol: sessionId is in HTTP headers, not initial-response event.
      expect(response.sessionId).toBe("ack-rest-session");
      const events = await collectEvents(response.eventStream!);
      expect(events).toHaveLength(2);
      expect(events[0].alpha?.id).toBe("rest-session:rest-evt-1");
      expect(events[1].delta?.name).toBe("rest-session:rest-trade");
      expect(events[1].delta?.number).toBe(77);
    });

    it("CBOR: empty event stream returns no events", async () => {
      const response = await h2CborClient.send(
        new TradeEventStreamCommand({
          sessionId: "empty-stream",
          eventStream: (async function* () {})(),
        })
      );
      expect(response.sessionId).toBe("ack-empty-stream");
      const events = await collectEvents(response.eventStream!);
      expect(events).toHaveLength(0);
    });

    // --- Input-only stream (PublishEvents) ---

    it("CBOR: input-only event stream", async () => {
      const { PublishEventsCommand } = await import("xyz-schema");
      const response = await h2CborClient.send(
        new PublishEventsCommand({
          channel: "metrics",
          events: (async function* () {
            yield { log: { level: "INFO", message: "started" } };
            yield { metric: { name: "cpu", value: 0.75 } };
            yield { log: { level: "WARN", message: "high load" } };
          })(),
        })
      );
      expect(response.eventCount).toBe(3);
      expect(response.message).toBe("Received 3 events on channel metrics");
    });

    it("JSON RPC: input-only event stream", async () => {
      const { PublishEventsCommand } = await import("xyz-schema");
      const response = await h2JsonRpcClient.send(
        new PublishEventsCommand({
          channel: "logs",
          events: (async function* () {
            yield { log: { level: "ERROR", message: "oops" } };
          })(),
        })
      );
      expect(response.eventCount).toBe(1);
      expect(response.message).toBe("Received 1 events on channel logs");
    });

    it("REST JSON: input-only event stream", async () => {
      const { PublishEventsCommand } = await import("xyz-schema");
      const response = await h2RestJsonClient.send(
        new PublishEventsCommand({
          channel: "telemetry",
          events: (async function* () {
            yield { metric: { name: "latency", value: 123.4 } };
            yield { metric: { name: "errors", value: 0 } };
          })(),
        })
      );
      expect(response.eventCount).toBe(2);
      expect(response.message).toBe("Received 2 events on channel telemetry");
    });

    // --- Output-only stream (SubscribeToEvents) ---

    it("CBOR: output-only event stream", async () => {
      const { SubscribeToEventsCommand } = await import("xyz-schema");
      const response = await h2CborClient.send(
        new SubscribeToEventsCommand({
          channel: "news",
          maxEvents: 3,
        })
      );
      expect(response.subscriptionId).toBe("sub-news");
      const events = await collectEvents(response.events!);
      expect(events).toHaveLength(3);
      expect(events[0].notification?.topic).toBe("news");
      expect(events[0].notification?.payload).toBe("event-0");
      expect(events[2].notification?.payload).toBe("event-2");
    });

    it("JSON RPC: output-only event stream", async () => {
      const { SubscribeToEventsCommand } = await import("xyz-schema");
      const response = await h2JsonRpcClient.send(
        new SubscribeToEventsCommand({
          channel: "alerts",
          maxEvents: 2,
        })
      );
      expect(response.subscriptionId).toBe("sub-alerts");
      const events = await collectEvents(response.events!);
      expect(events).toHaveLength(2);
      expect(events[0].notification?.topic).toBe("alerts");
      expect(events[1].notification?.payload).toBe("event-1");
    });

    it("REST JSON: output-only event stream", async () => {
      const { SubscribeToEventsCommand } = await import("xyz-schema");
      const response = await h2RestJsonClient.send(
        new SubscribeToEventsCommand({
          channel: "updates",
          maxEvents: 4,
        })
      );
      // REST protocol: subscriptionId is in HTTP header.
      expect(response.subscriptionId).toBe("sub-updates");
      const events = await collectEvents(response.events!);
      expect(events).toHaveLength(4);
      expect(events[0].notification?.topic).toBe("updates");
      expect(events[3].notification?.payload).toBe("event-3");
    });

    // --- Smithy RPC v2 JSON (smithy.protocols#rpcv2Json) ---

    it("RPC v2 JSON: bidirectional event stream with initial message", async () => {
      const response = await h2RpcV2JsonClient.send(
        new TradeEventStreamCommand({
          sessionId: "rpcv2-json-session",
          eventStream: (async function* () {
            yield { alpha: { id: "rpcv2-evt-1" } };
            yield { delta: { name: "rpcv2-trade", number: 64 } };
          })(),
        })
      );
      expect(response.sessionId).toBe("ack-rpcv2-json-session");
      const events = await collectEvents(response.eventStream!);
      expect(events).toHaveLength(2);
      expect(events[0].alpha?.id).toBe("rpcv2-json-session:rpcv2-evt-1");
      expect(events[1].delta?.name).toBe("rpcv2-json-session:rpcv2-trade");
      expect(events[1].delta?.number).toBe(64);
    });

    it("RPC v2 JSON: eventHeader and eventPayload (gamma)", async () => {
      const response = await h2RpcV2JsonClient.send(
        new TradeEventStreamCommand({
          sessionId: "rpcv2-gamma",
          eventStream: (async function* () {
            yield { gamma: { sequenceNumber: 7, payload: { message: "hello", values: [1, 2, 3] } } };
          })(),
        })
      );
      expect(response.sessionId).toBe("ack-rpcv2-gamma");
      const events = await collectEvents(response.eventStream!);
      expect(events).toHaveLength(1);
      expect(events[0].gamma?.sequenceNumber).toBe(7);
      expect(events[0].gamma?.payload?.message).toBe("hello");
      expect(events[0].gamma?.payload?.values).toEqual([1, 2, 3]);
    });

    it("RPC v2 JSON: empty event stream returns no events", async () => {
      const response = await h2RpcV2JsonClient.send(
        new TradeEventStreamCommand({
          sessionId: "rpcv2-empty-stream",
          eventStream: (async function* () {})(),
        })
      );
      expect(response.sessionId).toBe("ack-rpcv2-empty-stream");
      const events = await collectEvents(response.eventStream!);
      expect(events).toHaveLength(0);
    });

    it("RPC v2 JSON: input-only event stream", async () => {
      const { PublishEventsCommand } = await import("xyz-schema");
      const response = await h2RpcV2JsonClient.send(
        new PublishEventsCommand({
          channel: "rpcv2-metrics",
          events: (async function* () {
            yield { log: { level: "INFO", message: "started" } };
            yield { metric: { name: "cpu", value: 0.5 } };
          })(),
        })
      );
      expect(response.eventCount).toBe(2);
      expect(response.message).toBe("Received 2 events on channel rpcv2-metrics");
    });

    it("RPC v2 JSON: output-only event stream", async () => {
      const { SubscribeToEventsCommand } = await import("xyz-schema");
      const response = await h2RpcV2JsonClient.send(
        new SubscribeToEventsCommand({
          channel: "rpcv2-news",
          maxEvents: 3,
        })
      );
      expect(response.subscriptionId).toBe("sub-rpcv2-news");
      const events = await collectEvents(response.events!);
      expect(events).toHaveLength(3);
      expect(events[0].notification?.topic).toBe("rpcv2-news");
      expect(events[0].notification?.payload).toBe("event-0");
      expect(events[2].notification?.payload).toBe("event-2");
    });
  });

  describe("interceptor modify hooks", () => {
    let interceptorServer: http.Server;
    let interceptorClient: XYZServiceClient;
    let interceptorBaseUrl: string;
    const hooksCalled: string[] = [];

    beforeAll(async () => {
      const interceptorHandler = createXYZServiceHandler({
        protocols: [new SmithyRpcV2CborServerProtocol({ defaultNamespace: "org.xyz.v1" })],
        interceptors: [
          {
            modifyBeforeDeserialization(hook) {
              hooksCalled.push("modifyBeforeDeserialization");
              return hook.request as HttpRequest;
            },
            modifyBeforeValidation(hook) {
              hooksCalled.push("modifyBeforeValidation");
              if (hook.operation === "camelCaseOperation" && (hook.input as any).token === "intercept-me") {
                return { ...(hook.input as any), token: "intercepted" };
              }
              return hook.input;
            },
            modifyBeforeSerialization(hook) {
              hooksCalled.push("modifyBeforeSerialization");
              if (hook.operation === "camelCaseOperation") {
                return { ...(hook.output as any), token: (hook.output as any).token + "-modified" };
              }
              return hook.output;
            },
            modifyBeforeCompletion(hook) {
              hooksCalled.push("modifyBeforeCompletion");
              hook.response.headers["x-intercepted"] = "true";
              return hook.response;
            },
          },
        ],
        handlers: {
          async GetNumbers(input) {
            return {
              numbers: Object.values(input.numbers ?? {}).map((n: number) => n * 2),
            };
          },
          async camelCaseOperation(input) {
            return { token: input.token ?? "empty" };
          },
          async HttpLabelCommand() {
            return {};
          },
          async ListFacets() {
            return {};
          },
          async HostPrefixOperation() {
            return {};
          },
          async TradeEventStream(input) {
            return { sessionId: input.sessionId, eventStream: (async function* () {})() };
          },
          async PublishEvents() {
            return { eventCount: 0, message: "" };
          },
          async SubscribeToEvents() {
            return { subscriptionId: "", events: (async function* () {})() };
          },
          async ValidatedOperation(input) {
            return { message: `Hello, ${input.username}!` };
          },
          async UnionMemberCollisionOperation(input) {
            return { thing: input.thing };
          },
        },
      });

      interceptorServer = http.createServer(async (req, res) => {
        const httpResponse = await interceptorHandler.handle(createServerRequest(req));
        writeResponse(httpResponse, res);
      });

      await new Promise<void>((resolve) => {
        interceptorServer.listen(0, "127.0.0.1", () => resolve());
      });

      const addr = interceptorServer.address() as { port: number };
      interceptorBaseUrl = `http://127.0.0.1:${addr.port}`;

      interceptorClient = new XYZServiceClient({
        endpoint: interceptorBaseUrl,
        apiKey: { apiKey: "test-key" },
        requestHandler: new NodeHttpHandler(),
      });
    });

    afterAll(async () => {
      interceptorClient.destroy();
      await new Promise<void>((resolve, reject) => {
        interceptorServer.close((err) => (err ? reject(err) : resolve()));
      });
    });

    it("modifyBeforeValidation can replace handler input", async () => {
      hooksCalled.length = 0;
      const response = await interceptorClient.send(new CamelCaseOperationCommand({ token: "intercept-me" }));
      // The interceptor replaces "intercept-me" with "intercepted" before the handler runs,
      // then modifyBeforeSerialization appends "-modified".
      expect(response.token).toBe("intercepted-modified");
    });

    it("modifyBeforeSerialization can modify handler output", async () => {
      hooksCalled.length = 0;
      const response = await interceptorClient.send(new CamelCaseOperationCommand({ token: "hello" }));
      // Handler returns "hello", modifyBeforeSerialization appends "-modified".
      expect(response.token).toBe("hello-modified");
    });

    it("all four modify hooks are called in order", async () => {
      hooksCalled.length = 0;
      await interceptorClient.send(new CamelCaseOperationCommand({ token: "test" }));
      expect(hooksCalled).toEqual([
        "modifyBeforeDeserialization",
        "modifyBeforeValidation",
        "modifyBeforeSerialization",
        "modifyBeforeCompletion",
      ]);
    });
  });

  describe("direct SchemaServiceHandler instantiation (no subclass)", () => {
    let directServer: http.Server;
    let directClient: XYZServiceClient;
    let directBaseUrl: string;

    beforeAll(async () => {
      const directHandler = new SchemaServiceHandler({
        protocols: [new SmithyRpcV2CborServerProtocol({ defaultNamespace: "org.xyz.v1" })],
        operationSchemas: [GetNumbers$, camelCaseOperation$],
        handlers: {
          GetNumbers: async (input: any) => {
            const inputNumbers = input.numbers ?? {};
            const tripled = Object.values(inputNumbers).map((n: any) => n * 3);
            return { numbers: tripled };
          },
          camelCaseOperation: async (input: any) => {
            return { token: `direct-${input.token ?? "none"}` };
          },
        },
      });

      directServer = http.createServer(async (req, res) => {
        const httpResponse = await directHandler.handle(createServerRequest(req));
        writeResponse(httpResponse, res);
      });

      await new Promise<void>((resolve) => {
        directServer.listen(0, "127.0.0.1", () => resolve());
      });

      const addr = directServer.address() as { port: number };
      directBaseUrl = `http://127.0.0.1:${addr.port}`;

      directClient = new XYZServiceClient({
        endpoint: directBaseUrl,
        apiKey: { apiKey: "test-key" },
        requestHandler: new NodeHttpHandler(),
      });
    });

    afterAll(async () => {
      directClient.destroy();
      await new Promise<void>((resolve, reject) => {
        directServer.close((err) => (err ? reject(err) : resolve()));
      });
    });

    it("GetNumbers: triples input numbers", async () => {
      const response = await directClient.send(new GetNumbersCommand({ numbers: { a: 2, b: 5 } }));
      expect(response.numbers).toEqual([6, 15]);
    });

    it("camelCaseOperation: prefixes token with 'direct-'", async () => {
      const response = await directClient.send(new CamelCaseOperationCommand({ token: "hello" }));
      expect(response.token).toBe("direct-hello");
    });

    it("returns error for operations not in the subset", async () => {
      // ValidatedOperation is not registered on this handler
      await expect(
        directClient.send(
          new ValidatedOperationCommand({
            username: "alice",
            age: 30,
            email: "a@b.com",
            tags: ["x"],
            address: { zipCode: "12345", state: "WA" },
          })
        )
      ).rejects.toThrow();
    });
  });
});
