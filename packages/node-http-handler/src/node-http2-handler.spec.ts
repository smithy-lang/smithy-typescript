import { hasOwn } from "@smithy/core/transport";
import { rejects } from "node:assert";
import http2, {
  type ClientHttp2Session,
  type ClientHttp2Stream,
  type Http2Server,
  type Http2ServerRequest,
  type Http2ServerResponse,
  type Http2Stream,
  type ServerHttp2Stream,
} from "node:http2";
import { Duplex, PassThrough } from "node:stream";
import { promisify } from "node:util";
import { AbortController as AbortControllerPolyfill } from "@smithy/abort-controller";
import { HttpRequest, type HttpResponse } from "@smithy/core/protocols";
import { isTransientError } from "@smithy/core/retry";
import { streamCollector } from "@smithy/core/serde";
import type { Mutable } from "@smithy/types";
import getPort, { portNumbers } from "get-port";
import { afterEach, beforeEach, describe, expect, test as it, vi } from "vitest";

import type { ClientHttp2SessionRef } from "./http2/ClientHttp2SessionRef";
import type { NodeHttp2ConnectionManager } from "./node-http2-connection-manager";
import { NodeHttp2ConnectionPool } from "./node-http2-connection-pool";
import { NodeHttp2Handler, type NodeHttp2HandlerOptions } from "./node-http2-handler";
import { createMockHttp2Server, createResponseFunction, createResponseFunctionWithDelay } from "./server.mock";
import { timing } from "./timing";

const { constants } = http2;

const getConnectionManager = (handler: NodeHttp2Handler) =>
  (handler as any).connectionManager as NodeHttp2ConnectionManager;

const getConnectionPools = (handler: NodeHttp2Handler) =>
  (getConnectionManager(handler) as any).connectionPools as Map<string, NodeHttp2ConnectionPool>;

const getSessions = (handler: NodeHttp2Handler, authority: string) =>
  (getConnectionPools(handler).get(authority) as any).sessions as ClientHttp2SessionRef[];

const getFirstSession = (handler: NodeHttp2Handler, authority: string) => getSessions(handler, authority)[0];

describe(NodeHttp2Handler.name, () => {
  let nodeH2Handler: NodeHttp2Handler;

  const protocol = "http:";
  const hostname = "localhost";
  let port1: number = 0;
  let port2: number = 0;
  let port3: number = 0;

  let mockH2Server: any = undefined;
  const mockH2Servers: Record<string, Http2Server> = {};

  let authority: string;
  const getMockReqOptions = () => ({
    protocol,
    hostname,
    port: port1,
    method: "GET",
    path: "/",
    headers: {},
  });

  const mockResponse = {
    statusCode: 200,
    headers: {},
    body: "test",
  };

  beforeEach(async () => {
    for (let i = 0; i < 3; ++i) {
      const port = await getPort({ port: portNumbers(45_341, 50_000) });
      mockH2Servers[port] = createMockHttp2Server().listen(port);
    }

    [port1, port2, port3] = Object.keys(mockH2Servers).map(Number);
    authority = `${protocol}//${hostname}:${port1}/`;

    mockH2Server = mockH2Servers[port1];
    mockH2Server.on("request", createResponseFunction(mockResponse));
  });

  afterEach(() => {
    mockH2Server.removeAllListeners("request");
    vi.clearAllMocks();
    for (const p in mockH2Servers) {
      if (!hasOwn(mockH2Servers, p)) {
        continue;
      }
      mockH2Servers[p].removeAllListeners("request");
      mockH2Servers[p].close();
    }
    Object.keys(mockH2Servers).forEach((key) => {
      delete mockH2Servers[key];
    });
  });

  describe.each([
    ["undefined", undefined],
    ["empty object", {}],
    ["undefined provider", async () => void 0],
    ["empty object provider", async () => ({})],
  ])("without options in constructor parameter of %s", (_, option) => {
    let createdSessions!: ClientHttp2Session[];
    const connectReal = http2.connect;
    let connectSpy!: typeof http2.connect;

    beforeEach(() => {
      createdSessions = [];
      connectSpy = vi.spyOn(http2, "connect").mockImplementation((...args: any[]) => {
        const session = connectReal(args[0], args[1]);
        vi.spyOn(session, "ref");
        vi.spyOn(session, "unref");
        vi.spyOn(session, "settings");
        createdSessions.push(session);
        return session;
      }) as any;

      nodeH2Handler = new NodeHttp2Handler(option);
    });

    const closeConnection = async (response: HttpResponse) => {
      const responseBody = response.body as ClientHttp2Stream;
      const closePromise = new Promise((resolve) => responseBody.once("close", resolve));
      responseBody.destroy();
      await closePromise;
    };

    // Keeping node alive while request is open.
    // With ref-counting: constructor calls unref once, each get() calls ref once.
    const expectSessionCreatedAndReferred = (session: ClientHttp2Session, requestCount = 1) => {
      expect(session.ref).toHaveBeenCalledTimes(requestCount);
      expect(session.unref).toHaveBeenCalledTimes(1); // initial unref in constructor
    };

    // No longer keeping node alive.
    // With ref-counting: constructor calls unref once, each get() calls ref once,
    // free() calls unref when refcount reaches zero.
    const expectSessionCreatedAndUnreffed = (session: ClientHttp2Session, requestCount = 1) => {
      expect(session.ref).toHaveBeenCalledTimes(requestCount);
      // 1 (constructor) + 1 (final free reaching zero)
      expect(session.unref).toHaveBeenCalledTimes(2);
    };

    // Session was destroyed (e.g. goaway/error), free() is a no-op on destroyed sessions.
    const expectSessionCreatedAndDestroyed = (session: ClientHttp2Session, requestCount = 1) => {
      expect(session.ref).toHaveBeenCalledTimes(requestCount);
      expect(session.unref).toHaveBeenCalledTimes(1); // only constructor unref
    };

    afterEach(() => {
      nodeH2Handler.destroy();
    });

    it("has metadata", () => {
      expect(nodeH2Handler.metadata.handlerProtocol).toContain("h2");
    });

    describe("number calls to http2.connect", () => {
      it("is zero on initialization", () => {
        expect(connectSpy).not.toHaveBeenCalled();
      });

      it("is one when request is made", async () => {
        // Make single request.
        const { response } = await nodeH2Handler.handle(new HttpRequest(getMockReqOptions()), {});

        expect(connectSpy).toHaveBeenCalledTimes(1);
        expect(connectSpy).toHaveBeenCalledWith(authority);

        expectSessionCreatedAndReferred(createdSessions[0]);
        await closeConnection(response);
        expectSessionCreatedAndUnreffed(createdSessions[0]);
      });

      it("is one if multiple requests are made on same URL", async () => {
        const connectSpy = vi.spyOn(http2, "connect");

        // Make two requests.
        const { response: response1 } = await nodeH2Handler.handle(new HttpRequest(getMockReqOptions()), {});
        const { response: response2 } = await nodeH2Handler.handle(new HttpRequest(getMockReqOptions()), {});

        expect(connectSpy).toHaveBeenCalledTimes(1);
        expect(connectSpy).toHaveBeenCalledWith(authority);

        expectSessionCreatedAndReferred(createdSessions[0], 2);
        await closeConnection(response1);
        await closeConnection(response2);
        expectSessionCreatedAndUnreffed(createdSessions[0], 2);
      });

      it("is many if requests are made on different URLs", async () => {
        const connectSpy = vi.spyOn(http2, "connect");

        // Make first request on default URL.
        const { response: response1 } = await nodeH2Handler.handle(new HttpRequest(getMockReqOptions()), {});

        const mockH2Server2 = mockH2Servers[port2];
        mockH2Server2.on("request", createResponseFunction(mockResponse));

        // Make second request on URL with port2.
        const { response: response2 } = await nodeH2Handler.handle(
          new HttpRequest({ ...getMockReqOptions(), port: port2 }),
          {}
        );

        const authorityPrefix = `${protocol}//${hostname}`;
        expect(connectSpy).toHaveBeenCalledTimes(2);
        expect(connectSpy).toHaveBeenNthCalledWith(1, `${authorityPrefix}:${port1}/`);
        expect(connectSpy).toHaveBeenNthCalledWith(2, `${authorityPrefix}:${port2}/`);
        mockH2Server2.close();

        expectSessionCreatedAndReferred(createdSessions[0]);
        expectSessionCreatedAndReferred(createdSessions[1]);
        await closeConnection(response1);
        await closeConnection(response2);
        expectSessionCreatedAndUnreffed(createdSessions[0]);
        expectSessionCreatedAndUnreffed(createdSessions[1]);
      });
    });

    describe("errors", () => {
      const UNEXPECTEDLY_CLOSED_REGEX = /closed|destroy|cancel|did not get a response|failed/i;
      it("handles goaway frames", async () => {
        const mockH2Server3 = mockH2Servers[port3];
        let establishedConnections = 0;
        let numRequests = 0;
        let shouldSendGoAway = true;

        mockH2Server3.on("stream", (request: Http2Stream) => {
          // transmit goaway frame without shutting down the connection
          // to simulate an unlikely error mode.
          numRequests += 1;
          if (shouldSendGoAway) {
            request.session!.goaway(constants.NGHTTP2_PROTOCOL_ERROR);
          }
        });
        mockH2Server3.on("connection", () => {
          establishedConnections += 1;
        });
        const req = new HttpRequest({ ...getMockReqOptions(), port: port3 });
        expect(establishedConnections).toBe(0);
        expect(numRequests).toBe(0);
        await rejects(
          nodeH2Handler.handle(req, {}),
          UNEXPECTEDLY_CLOSED_REGEX,
          "should be rejected promptly due to goaway frame"
        );
        expect(establishedConnections).toBe(1);
        expect(numRequests).toBe(1);
        await rejects(
          nodeH2Handler.handle(req, {}),
          UNEXPECTEDLY_CLOSED_REGEX,
          "should be rejected promptly due to goaway frame"
        );
        expect(establishedConnections).toBe(2);
        expect(numRequests).toBe(2);
        await rejects(
          nodeH2Handler.handle(req, {}),
          UNEXPECTEDLY_CLOSED_REGEX,
          "should be rejected promptly due to goaway frame"
        );
        expect(establishedConnections).toBe(3);
        expect(numRequests).toBe(3);

        // Not keeping node alive
        expect(createdSessions).toHaveLength(3);
        expectSessionCreatedAndDestroyed(createdSessions[0]);
        expectSessionCreatedAndDestroyed(createdSessions[1]);
        expectSessionCreatedAndDestroyed(createdSessions[2]);

        // should be able to recover from goaway after reconnecting to a server
        // that doesn't send goaway, and reuse the TCP connection (Http2Session)
        shouldSendGoAway = false;
        mockH2Server3.on("request", createResponseFunction(mockResponse));
        const result = await nodeH2Handler.handle(req, {});
        const resultReader = result.response.body;

        // Keeping node alive
        expect(createdSessions).toHaveLength(4);
        expectSessionCreatedAndReferred(createdSessions[3]);

        // ...and validate that the mocked response is received
        const responseBody = await new Promise((resolve) => {
          const buffers: any[] = [];
          resultReader.on("data", (chunk: any) => buffers.push(chunk));
          resultReader.on("close", () => {
            resolve(Buffer.concat(buffers).toString("utf8"));
          });
        });
        expect(responseBody).toBe("test");
        expect(establishedConnections).toBe(4);
        expect(numRequests).toBe(4);
        mockH2Server3.close();

        // Not keeping node alive
        expect(createdSessions).toHaveLength(4);
        expectSessionCreatedAndUnreffed(createdSessions[3]);
      });

      it("handles servers calling connections destroy", async () => {
        const port = port2;
        const mockH2Server4 = mockH2Servers[port];
        let establishedConnections = 0;
        let numRequests = 0;

        mockH2Server4.on("stream", (request: Http2Stream) => {
          numRequests += 1;
          (request.session as any)!.destroy();
        });
        mockH2Server4.on("connection", () => {
          establishedConnections += 1;
        });
        const req = new HttpRequest({ ...getMockReqOptions(), port });
        expect(establishedConnections).toBe(0);
        expect(numRequests).toBe(0);
        await rejects(
          nodeH2Handler.handle(req, {}),
          UNEXPECTEDLY_CLOSED_REGEX,
          "should be rejected promptly due to destroyed connection"
        );
        expect(establishedConnections).toBe(1);
        expect(numRequests).toBe(1);
        await rejects(
          nodeH2Handler.handle(req, {}),
          UNEXPECTEDLY_CLOSED_REGEX,
          "should be rejected promptly due to destroyed connection"
        );
        expect(establishedConnections).toBe(2);
        expect(numRequests).toBe(2);
        await rejects(
          nodeH2Handler.handle(req, {}),
          UNEXPECTEDLY_CLOSED_REGEX,
          "should be rejected promptly due to destroyed connection"
        );
        expect(establishedConnections).toBe(3);
        expect(numRequests).toBe(3);
        mockH2Server4.close();

        // Not keeping node alive
        expect(createdSessions).toHaveLength(3);
        expectSessionCreatedAndDestroyed(createdSessions[0]);
        expectSessionCreatedAndDestroyed(createdSessions[1]);
        expectSessionCreatedAndDestroyed(createdSessions[2]);
      });

      it("handles servers calling connections close", async () => {
        const port = port3;
        const mockH2Server4 = mockH2Servers[port];

        mockH2Server4.on("stream", (request: Http2Stream) => {
          // Server gracefully closes the session (sends GOAWAY with NO_ERROR)
          // and resets the stream so it completes.
          request.close();
          (request.session as any)!.close();
        });

        const req = new HttpRequest({ ...getMockReqOptions(), port });

        // Each request should be rejected because the server closes
        // without sending a response. Subsequent requests may fail
        // client-side (frameError on closed session) before reaching
        // the server.
        await rejects(nodeH2Handler.handle(req, {}), UNEXPECTEDLY_CLOSED_REGEX);
        await rejects(nodeH2Handler.handle(req, {}), UNEXPECTEDLY_CLOSED_REGEX);
        await rejects(nodeH2Handler.handle(req, {}), UNEXPECTEDLY_CLOSED_REGEX);

        mockH2Server4.close();
      });
    });

    describe("destroy", () => {
      it("destroys session and clears connectionPools", async () => {
        await nodeH2Handler.handle(new HttpRequest(getMockReqOptions()), {});

        const sessionRef = getFirstSession(nodeH2Handler, authority);
        const session: ClientHttp2Session = sessionRef.deref();

        expect(getConnectionPools(nodeH2Handler).size).toBe(1);
        expect(session.destroyed).toBe(false);
        nodeH2Handler.destroy();
        expect(getConnectionPools(nodeH2Handler).size).toBe(0);
        expect(session.destroyed).toBe(true);
      });
    });

    describe("abortSignal", () => {
      it("will not create session if request already aborted", async () => {
        expect(getConnectionPools(nodeH2Handler).size).toBe(0);
        await expect(
          nodeH2Handler.handle(new HttpRequest(getMockReqOptions()), {
            abortSignal: {
              aborted: true,
              onabort: null,
            },
          })
        ).rejects.toHaveProperty("name", "AbortError");
        expect(getConnectionPools(nodeH2Handler).size).toBe(0);
      });

      it("will not create request on session if request already aborted", async () => {
        // Create a session by sending a request.
        await nodeH2Handler.handle(new HttpRequest(getMockReqOptions()), {});

        const session: ClientHttp2Session = getFirstSession(nodeH2Handler, authority).deref();
        const requestSpy = vi.spyOn(session, "request");

        await expect(
          nodeH2Handler.handle(new HttpRequest(getMockReqOptions()), {
            abortSignal: {
              aborted: true,
              onabort: null,
            },
          })
        ).rejects.toHaveProperty("name", "AbortError");
        expect(requestSpy.mock.calls.length).toBe(0);
      });

      it.each([
        { AbortController, label: "native" },
        { AbortController: AbortControllerPolyfill, label: "polyfill" },
      ])("will close request on session when aborted ($label)", async ({ AbortController }) => {
        const abortController = new AbortController();
        mockH2Server.removeAllListeners("request");
        mockH2Server.on("request", () => {
          abortController.abort();
          return createResponseFunction(mockResponse);
        });

        await expect(
          nodeH2Handler.handle(new HttpRequest(getMockReqOptions()), {
            abortSignal: abortController.signal,
          })
        ).rejects.toHaveProperty("name", "AbortError");
      });
    });
  });

  describe("requestTimeout", () => {
    const requestTimeout = 200;

    describe("does not throw error when request not timed out", () => {
      it.each([
        ["static object", { requestTimeout }],
        ["object provider", async () => ({ requestTimeout })],
      ])("disableConcurrentStreams: false (default) in constructor parameter of %s", async (_, options) => {
        mockH2Server.removeAllListeners("request");
        mockH2Server.on("request", createResponseFunctionWithDelay(mockResponse, requestTimeout - 100));

        nodeH2Handler = new NodeHttp2Handler(options);
        await nodeH2Handler.handle(new HttpRequest(getMockReqOptions()), {});
      });

      it.each([
        ["static object", { requestTimeout, disableConcurrentStreams: true }],
        ["object provider", async () => ({ requestTimeout, disableConcurrentStreams: true })],
      ])("disableConcurrentStreams: true in constructor parameter of %s", async (_, options) => {
        mockH2Server.removeAllListeners("request");
        mockH2Server.on("request", createResponseFunctionWithDelay(mockResponse, requestTimeout - 100));

        nodeH2Handler = new NodeHttp2Handler(options);
        await nodeH2Handler.handle(new HttpRequest(getMockReqOptions()), {});
      });
    });

    describe("throws timeoutError on requestTimeout", () => {
      it.each([
        ["static object", { requestTimeout }],
        ["object provider", async () => ({ requestTimeout })],
      ])("disableConcurrentStreams: false (default) in constructor parameter of %s", async (_, options) => {
        mockH2Server.removeAllListeners("request");
        mockH2Server.on("request", createResponseFunctionWithDelay(mockResponse, requestTimeout + 100));

        nodeH2Handler = new NodeHttp2Handler(options);
        await rejects(nodeH2Handler.handle(new HttpRequest(getMockReqOptions()), {}), {
          name: "TimeoutError",
          message: `Stream timed out because of no activity for ${requestTimeout} ms`,
        });
      });

      it.each([
        ["object provider", async () => ({ requestTimeout })],
        ["static object", { requestTimeout }],
      ])("disableConcurrentStreams: true in constructor parameter of %s", async () => {
        mockH2Server.removeAllListeners("request");
        mockH2Server.on("request", createResponseFunctionWithDelay(mockResponse, requestTimeout + 100));

        nodeH2Handler = new NodeHttp2Handler({ requestTimeout, disableConcurrentStreams: true });
        await rejects(nodeH2Handler.handle(new HttpRequest(getMockReqOptions()), {}), {
          name: "TimeoutError",
          message: `Stream timed out because of no activity for ${requestTimeout} ms`,
        });
      });
    });
  });

  describe("sessionTimeout", () => {
    const sessionTimeout = 200;

    describe("destroys sessions on sessionTimeout", () => {
      it.each([
        ["object provider", async () => ({ sessionTimeout })],
        ["static object", { sessionTimeout }],
      ])("disableConcurrentStreams: false (default) in constructor parameter of %s", async (_, options) => {
        nodeH2Handler = new NodeHttp2Handler(options);
        await nodeH2Handler.handle(new HttpRequest(getMockReqOptions()), { requestTimeout: sessionTimeout });

        const session: ClientHttp2Session = getFirstSession(nodeH2Handler, authority).deref();
        expect(session.destroyed).toBe(false);
        expect(getSessions(nodeH2Handler, authority).length).toStrictEqual(1);
        await promisify(setTimeout)(sessionTimeout + 100);
        expect(session.destroyed).toBe(true);
        expect(getSessions(nodeH2Handler, authority).length).toStrictEqual(0);
      });

      it.each([
        ["object provider", async () => ({ sessionTimeout, disableConcurrentStreams: true })],
        ["static object", { sessionTimeout, disableConcurrentStreams: true }],
      ])("disableConcurrentStreams: true in constructor parameter of %s", async (_, options) => {
        let session: any;

        nodeH2Handler = new NodeHttp2Handler(options);

        const connectReal = http2.connect;
        vi.spyOn(http2, "connect").mockImplementation((...args: any[]) => {
          session = connectReal(args[0], args[1]);
          return session;
        });

        mockH2Server.removeAllListeners("request");
        mockH2Server.on("request", (request: any, response: any) => {
          createResponseFunction(mockResponse)(request, response);
        });
        await nodeH2Handler.handle(new HttpRequest(getMockReqOptions()), {});

        expect(session?.destroyed).toBe(false);
        await promisify(setTimeout)(sessionTimeout + 100);
        expect(session?.destroyed).toBe(true);
      });
    });

    describe("clears the session timer when a session is destroyed", () => {
      // Node keeps a destroyed Http2Session reachable until a pending setTimeout fires, and
      // Http2Session.setTimeout(0) is a no-op once the session is destroyed. Isolated sessions
      // get a 300s default timer, so without clearing it every completed request is retained
      // for 5 minutes. `session.timeout` is the last value set while the session was alive.
      it.each([
        ["object provider", async () => ({ disableConcurrentStreams: true })],
        ["static object", { disableConcurrentStreams: true }],
      ])(
        "isolated session with the default timer, disableConcurrentStreams: true in constructor parameter of %s",
        async (_, options) => {
          let session: any;

          nodeH2Handler = new NodeHttp2Handler(options);

          const connectReal = http2.connect;
          vi.spyOn(http2, "connect").mockImplementation((...args: any[]) => {
            session = connectReal(args[0], args[1]);
            return session;
          });

          mockH2Server.removeAllListeners("request");
          mockH2Server.on("request", (request: any, response: any) => {
            createResponseFunction(mockResponse)(request, response);
          });
          const { response } = await nodeH2Handler.handle(new HttpRequest(getMockReqOptions()), {});

          expect(session.timeout).toBe(300_000);

          const closed = new Promise((resolve) => session.once("close", resolve));
          (response.body as ClientHttp2Stream).resume();
          await closed;

          expect(session.destroyed).toBe(true);
          expect(session.timeout).toBe(0);
        }
      );

      it("pooled session with a configured sessionTimeout, on handler destroy", async () => {
        nodeH2Handler = new NodeHttp2Handler({ sessionTimeout });
        await nodeH2Handler.handle(new HttpRequest(getMockReqOptions()), {});

        const session: any = getFirstSession(nodeH2Handler, authority).deref();
        expect(session.timeout).toBe(sessionTimeout);

        nodeH2Handler.destroy();

        expect(session.destroyed).toBe(true);
        expect(session.timeout).toBe(0);
      });
    });
  });

  describe("maxConcurrency", () => {
    it.each([
      ["static object", {}],
      ["static object", { maxConcurrentStreams: 0 }],
      ["static object", { maxConcurrentStreams: 1 }],
      ["static object", { maxConcurrentStreams: 2 }],
      ["static object", { maxConcurrentStreams: 3 }],
    ])("verify session settings' maxConcurrentStreams", async (_, options: NodeHttp2HandlerOptions) => {
      nodeH2Handler = new NodeHttp2Handler(options);

      await nodeH2Handler.handle(new HttpRequest(getMockReqOptions()), {});

      const session = getFirstSession(nodeH2Handler, authority).deref();

      if (options.maxConcurrentStreams) {
        expect(session.localSettings.maxConcurrentStreams).toBe(options.maxConcurrentStreams);
      } else {
        expect(session.localSettings.maxConcurrentStreams).toBe(4294967295);
      }
    });

    it("verify error thrown when maxConcurrentStreams is negative", async () => {
      let error: Error | undefined = undefined;
      try {
        nodeH2Handler = new NodeHttp2Handler({ maxConcurrentStreams: -1 });

        const options = getMockReqOptions();
        await nodeH2Handler.handle(new HttpRequest(options), {});
      } catch (e) {
        error = e;
      }

      expect(error).toBeDefined();
      expect(error!.message).toEqual("maxConcurrentStreams must be greater than zero.");
    });
  });

  it("will throw reasonable error when connection aborted abnormally", async () => {
    nodeH2Handler = new NodeHttp2Handler();
    // Create a session by sending a request.
    await nodeH2Handler.handle(new HttpRequest(getMockReqOptions()), {});
    const session: ClientHttp2Session = getFirstSession(nodeH2Handler, authority).deref();
    const fakeStream = new Duplex() as ClientHttp2Stream;
    const fakeRstCode = 1;
    // @ts-ignore: fake result code
    (fakeStream as Mutable<typeof fakeStream>).rstCode = fakeRstCode;
    vi.spyOn(session, "request").mockImplementation(() => fakeStream);
    getConnectionPools(nodeH2Handler).set(authority, new NodeHttp2ConnectionPool([session]));
    // Delay response so that onabort is called earlier
    timing.setTimeout(() => {
      fakeStream.emit("aborted");
    }, 0);

    await expect(nodeH2Handler.handle(new HttpRequest({ ...getMockReqOptions() }), {})).rejects.toHaveProperty(
      "message",
      `HTTP/2 stream is abnormally aborted in mid-communication with result code ${fakeRstCode}.`
    );
  });

  it("will throw reasonable error when frameError is thrown", async () => {
    nodeH2Handler = new NodeHttp2Handler();
    // Create a session by sending a request.
    await nodeH2Handler.handle(new HttpRequest(getMockReqOptions()), {});
    const session: ClientHttp2Session = getFirstSession(nodeH2Handler, authority).deref();
    const fakeStream = new Duplex() as ClientHttp2Stream;
    vi.spyOn(session, "request").mockImplementation(() => fakeStream);
    getConnectionPools(nodeH2Handler).set(authority, new NodeHttp2ConnectionPool([session]));
    // Delay response so that onabort is called earlier
    timing.setTimeout(() => {
      fakeStream.emit("frameError", "TYPE", "CODE", "ID");
    }, 0);

    await expect(nodeH2Handler.handle(new HttpRequest({ ...getMockReqOptions() }), {})).rejects.toHaveProperty(
      "message",
      `Frame type id TYPE in stream id ID has failed with code CODE.`
    );
  });

  it.each([
    [1, true],
    [0, false],
  ])("frameError of type %s is marked retryable: %s", async (frameType, retryable) => {
    nodeH2Handler = new NodeHttp2Handler();
    await nodeH2Handler.handle(new HttpRequest(getMockReqOptions()), {});
    const session: ClientHttp2Session = getFirstSession(nodeH2Handler, authority).deref();
    const fakeStream = new Duplex() as ClientHttp2Stream;
    vi.spyOn(session, "request").mockImplementation(() => fakeStream);
    getConnectionPools(nodeH2Handler).set(authority, new NodeHttp2ConnectionPool([session]));
    timing.setTimeout(() => {
      fakeStream.emit("frameError", frameType, 2, 3);
    }, 0);

    const error = await nodeH2Handler.handle(new HttpRequest({ ...getMockReqOptions() }), {}).catch((e) => e);
    expect(error.$retryable).toEqual(retryable ? { throttling: false } : undefined);
    expect(isTransientError(error)).toBe(retryable);
  });

  describe("per-request requestTimeout", () => {
    it("should use per-request timeout over handler config timeout", async () => {
      const nodeH2Handler = new NodeHttp2Handler({ requestTimeout: 5000 });

      const mockH2Server = mockH2Servers[port1];
      mockH2Server.removeAllListeners("request");
      mockH2Server.on("request", () => {
        // don't respond - let it timeout
      });

      const mockRequest = new HttpRequest(getMockReqOptions());

      const start = Date.now();
      await expect(nodeH2Handler.handle(mockRequest, { requestTimeout: 100 })).rejects.toHaveProperty(
        "name",
        "TimeoutError"
      );

      const elapsed = Date.now() - start;
      expect(elapsed).toBeLessThan(200);
    });

    it("should fall back to handler config timeout when per-request timeout not provided", async () => {
      const nodeH2Handler = new NodeHttp2Handler({ requestTimeout: 100 });

      const mockH2Server = mockH2Servers[port1];
      mockH2Server.removeAllListeners("request");
      mockH2Server.on("request", () => {});

      const mockRequest = new HttpRequest(getMockReqOptions());

      const start = Date.now();
      await expect(nodeH2Handler.handle(mockRequest, {})).rejects.toHaveProperty("name", "TimeoutError");

      const elapsed = Date.now() - start;
      expect(elapsed).toBeLessThan(200);
    });
  });

  describe.each([
    ["object provider", async () => ({ disableConcurrentStreams: true })],
    ["static object", { disableConcurrentStreams: true }],
  ])("disableConcurrentStreams in constructor parameter of %s", (_, options) => {
    beforeEach(() => {
      nodeH2Handler = new NodeHttp2Handler(options);
    });

    describe("number calls to http2.connect", () => {
      it("is zero on initialization", () => {
        const connectSpy = vi.spyOn(http2, "connect");
        expect(connectSpy).not.toHaveBeenCalled();
      });

      it("is one when request is made", async () => {
        const connectSpy = vi.spyOn(http2, "connect");

        // Make single request.
        await nodeH2Handler.handle(new HttpRequest(getMockReqOptions()), {});
        expect(connectSpy).toHaveBeenCalledTimes(1);
        expect(connectSpy).toHaveBeenCalledWith(authority);
      });

      it("is many if multiple requests are made on same URL", async () => {
        const connectSpy = vi.spyOn(http2, "connect");

        // Make two requests.
        await nodeH2Handler.handle(new HttpRequest(getMockReqOptions()), {});
        await nodeH2Handler.handle(new HttpRequest(getMockReqOptions()), {});

        expect(connectSpy).toHaveBeenCalledTimes(2);
        expect(connectSpy).toHaveBeenNthCalledWith(1, authority);
        expect(connectSpy).toHaveBeenNthCalledWith(2, authority);
      });

      it("is many if requests are made on different URLs", async () => {
        const connectSpy = vi.spyOn(http2, "connect");

        // Make first request on default URL.
        await nodeH2Handler.handle(new HttpRequest(getMockReqOptions()), {});

        const mockH2Server2 = mockH2Servers[port2];
        mockH2Server2.on("request", createResponseFunction(mockResponse));

        // Make second request on URL with port2.
        await nodeH2Handler.handle(new HttpRequest({ ...getMockReqOptions(), port: port2 }), {});

        const authorityPrefix = `${protocol}//${hostname}`;
        expect(connectSpy).toHaveBeenCalledTimes(2);
        expect(connectSpy).toHaveBeenNthCalledWith(1, `${authorityPrefix}:${port1}/`);
        expect(connectSpy).toHaveBeenNthCalledWith(2, `${authorityPrefix}:${port2}/`);
        mockH2Server2.close();
      });
    });

    describe("destroy", () => {
      it("destroys session and empties connectionPools", async () => {
        const connectReal = http2.connect;
        let createdSession: ClientHttp2Session | undefined;
        vi.spyOn(http2, "connect").mockImplementation((...args: any[]) => {
          const session = connectReal(args[0], args[1]);
          createdSession = session;
          return session;
        });

        await nodeH2Handler.handle(new HttpRequest(getMockReqOptions()), {});

        // Isolated sessions (disableConcurrentStreams) are not in the pool.
        expect(createdSession).toBeDefined();
        expect(createdSession!.destroyed).toBe(false);

        nodeH2Handler.destroy();
        // Pool should be empty (isolated sessions were never added).
        expect(getConnectionPools(nodeH2Handler).size).toBe(0);
      });
    });
  });

  describe("server", () => {
    let server: Http2Server;

    beforeEach(async () => {
      const port = await getPort({ port: portNumbers(45_321, 50_000) });
      server = createMockHttp2Server().listen(port);
    });

    afterEach(() => {
      server.close();
    });

    it("sends the request to the correct url", async () => {
      server.on("request", (request, response) => {
        expect(request.url).toBe("http://foo:bar@localhost/foo/bar?foo=bar#foo");
        response.statusCode = 200;
      });
      const handler = new NodeHttp2Handler({});
      await handler.handle({
        ...getMockReqOptions(),
        username: "foo",
        password: "bar",
        path: "/foo/bar",
        query: { foo: "bar" },
        fragment: "foo",
      } as any);
      handler.destroy();
    });

    it("put HttpClientConfig", async () => {
      server.on("request", (request, response) => {
        expect(request.url).toBe("http://foo:bar@localhost/");
        response.statusCode = 200;
      });
      const handler = new NodeHttp2Handler({});

      const requestTimeout = 200;

      handler.updateHttpClientConfig("requestTimeout", requestTimeout);

      await handler.handle({
        ...getMockReqOptions(),
        username: "foo",
        password: "bar",
        path: "/",
      } as any);
      handler.destroy();

      expect(handler.httpHandlerConfigs().requestTimeout).toEqual(requestTimeout);
    });

    it("update existing HttpClientConfig", async () => {
      server.on("request", (request, response) => {
        expect(request.url).toBe("http://foo:bar@localhost/");
        response.statusCode = 200;
      });
      const handler = new NodeHttp2Handler({ requestTimeout: 200 });

      const requestTimeout = 300;

      handler.updateHttpClientConfig("requestTimeout", requestTimeout);

      await handler.handle({
        ...getMockReqOptions(),
        username: "foo",
        password: "bar",
        path: "/",
      } as any);
      handler.destroy();

      expect(handler.httpHandlerConfigs().requestTimeout).toEqual(requestTimeout);
    });
  });

  it("httpHandlerConfigs returns empty object if handle is not called", async () => {
    const nodeHttpHandler = new NodeHttp2Handler();
    expect(nodeHttpHandler.httpHandlerConfigs()).toEqual({});
  });

  describe("ref-counting for http2 sessions", () => {
    let createdSessions: ClientHttp2Session[];
    const connectReal = http2.connect;

    beforeEach(() => {
      createdSessions = [];
      vi.spyOn(http2, "connect").mockImplementation((...args: any[]) => {
        const session = connectReal(args[0], args[1]);
        vi.spyOn(session, "ref");
        vi.spyOn(session, "unref");
        createdSessions.push(session);
        return session;
      });
    });

    it("acquires ref on request start and releases on stream close", async () => {
      const handler = new NodeHttp2Handler();
      const { response } = await handler.handle(new HttpRequest(getMockReqOptions()), {});
      const session = createdSessions[0];

      // constructor unref + get() ref = session is ref'd (keeping node alive)
      expect(session.unref).toHaveBeenCalledTimes(1);
      expect(session.ref).toHaveBeenCalledTimes(1);

      // close the response stream to trigger req "close" -> ref.free()
      const body = response.body as ClientHttp2Stream;
      const closePromise = new Promise((resolve) => body.once("close", resolve));
      body.destroy();
      await closePromise;

      // free() reached zero -> unref called again
      expect(session.unref).toHaveBeenCalledTimes(2);
      handler.destroy();
    });

    it("maintains positive refcount across concurrent requests on same session", async () => {
      const handler = new NodeHttp2Handler();
      const { response: r1 } = await handler.handle(new HttpRequest(getMockReqOptions()), {});
      const { response: r2 } = await handler.handle(new HttpRequest(getMockReqOptions()), {});
      const session = createdSessions[0];

      // 1 session, 2 get() calls
      expect(createdSessions).toHaveLength(1);
      expect(session.ref).toHaveBeenCalledTimes(2);
      // only constructor unref so far (refcount is 2, not zero)
      expect(session.unref).toHaveBeenCalledTimes(1);

      // close first stream — refcount drops to 1, no unref
      const body1 = r1.body as ClientHttp2Stream;
      const close1 = new Promise((resolve) => body1.once("close", resolve));
      body1.destroy();
      await close1;
      expect(session.unref).toHaveBeenCalledTimes(1); // still 1

      // close second stream — refcount drops to 0, unref called
      const body2 = r2.body as ClientHttp2Stream;
      const close2 = new Promise((resolve) => body2.once("close", resolve));
      body2.destroy();
      await close2;
      expect(session.unref).toHaveBeenCalledTimes(2);
      handler.destroy();
    });

    it("opens additional sessions when maxConcurrentStreams is reached", async () => {
      const maxConcurrentStreams = 3;
      const totalRequests = 10;
      const handler = new NodeHttp2Handler({ maxConcurrentStreams });

      // Fire all requests concurrently.
      const responses = await Promise.all(
        Array.from({ length: totalRequests }, () => handler.handle(new HttpRequest(getMockReqOptions()), {}))
      );

      // 10 requests at concurrency 3 = ceil(10/3) = 4 sessions.
      expect(createdSessions).toHaveLength(4);

      const pools = getConnectionManager(handler).debug();
      const sessions = pools[authority].sessions;
      const inFlightCounts = sessions.map((s: any) => s.active).sort();
      expect(inFlightCounts).toEqual([1, 3, 3, 3]);

      // Close all streams.
      for (const { response } of responses) {
        const body = response.body as ClientHttp2Stream;
        const close = new Promise((resolve) => body.once("close", resolve));
        body.destroy();
        await close;
      }

      const poolsAfter = getConnectionManager(handler).debug();
      for (const s of poolsAfter[authority].sessions) {
        expect(s.active).toBe(0);
      }

      handler.destroy();
    });
  });

  describe("nodeHttp2ConnectOptions", () => {
    it("passes nodeHttp2ConnectOptions to http2.connect", async () => {
      const handler = new NodeHttp2Handler({ nodeHttp2ConnectOptions: { maxSessionMemory: 64 } });
      const connectSpy = vi.spyOn(http2, "connect");
      await handler.handle(new HttpRequest(getMockReqOptions()), {});
      expect(connectSpy).toHaveBeenCalledWith(authority, { maxSessionMemory: 64 });
      handler.destroy();
    });

    it("passes nodeHttp2ConnectOptions to http2.connect for isolated sessions", async () => {
      const handler = new NodeHttp2Handler({
        disableConcurrentStreams: true,
        nodeHttp2ConnectOptions: { maxSessionMemory: 64 },
      });
      const connectSpy = vi.spyOn(http2, "connect");

      await handler.handle(new HttpRequest(getMockReqOptions()), {});

      expect(connectSpy).toHaveBeenCalledWith(authority, { maxSessionMemory: 64 });
      handler.destroy();
    });
  });

  describe("response body that is cut short", () => {
    const collect = async (body: any) => Buffer.from(await streamCollector(body)).toString();
    const iterate = async (body: any) => {
      let text = "";
      for await (const chunk of body) {
        text += chunk;
      }
      return text;
    };

    /**
     * Sends headers and part of a body, and leaves the response open.
     * With waitForTrailers, a later close() sends only RST_STREAM. Without it, Node.js
     * sends END_STREAM first, which makes the body complete.
     */
    const respondPartially = (onSent: (stream: ServerHttp2Stream) => void = () => {}) => {
      mockH2Server.removeAllListeners("request");
      mockH2Server.on("request", (_: Http2ServerRequest, { stream }: Http2ServerResponse) => {
        stream.respond({ ":status": 200 }, { waitForTrailers: true });
        stream.write("partial", () => onSent(stream));
      });
    };

    const connectionReset = { code: "ECONNRESET" };

    let serverStream: ServerHttp2Stream;

    describe.each([
      ["pooled session, collected", { isEventStream: false }, collect],
      ["isolated session, iterated", { isEventStream: true }, iterate],
    ])("%s", (_, handlerOptions, read) => {
      it.each([
        ["the connection closes", () => serverStream.session!.destroy()],
        ["the server resets the stream", () => serverStream.close(constants.NGHTTP2_CANCEL)],
      ])("fails when %s", async (_, cut) => {
        respondPartially((stream) => (serverStream = stream));
        nodeH2Handler = new NodeHttp2Handler();

        const { response } = await nodeH2Handler.handle(new HttpRequest(getMockReqOptions()), handlerOptions);
        response.body.once("data", cut);

        await expect(read(response.body)).rejects.toMatchObject(connectionReset);
      });

      it.each([
        ["requestTimeout", { requestTimeout: 1000 }, { name: "TimeoutError" }],
        ["sessionTimeout", { sessionTimeout: 1000 }, connectionReset],
      ])("fails when %s elapses", async (_, options, error) => {
        respondPartially();
        nodeH2Handler = new NodeHttp2Handler(options);

        const { response } = await nodeH2Handler.handle(new HttpRequest(getMockReqOptions()), handlerOptions);

        await expect(read(response.body)).rejects.toMatchObject(error);
      });

      it.each([
        ["a finished upload", () => undefined],
        ["an unfinished upload", () => new PassThrough()],
      ])("fails with the abort error and cancels the stream when aborted after %s", async (_, createBody) => {
        const rstCode = new Promise((resolve) => {
          respondPartially((stream) => stream.once("close", () => resolve(stream.rstCode)));
        });
        const abortController = new AbortController();
        nodeH2Handler = new NodeHttp2Handler();

        const { response } = await nodeH2Handler.handle(
          new HttpRequest({ ...getMockReqOptions(), method: "POST", body: createBody() }),
          { ...handlerOptions, abortSignal: abortController.signal }
        );
        response.body.once("data", () => abortController.abort());

        await expect(read(response.body)).rejects.toHaveProperty("name", "AbortError");
        await expect(rstCode).resolves.toBe(constants.NGHTTP2_CANCEL);
      });

      it.each([
        [
          "the server resets the stream",
          (stream: ServerHttp2Stream, _: AbortController) => stream.close(constants.NGHTTP2_CANCEL),
          connectionReset,
        ],
        [
          "the request is aborted",
          (_: ServerHttp2Stream, abortController: AbortController) => abortController.abort(),
          { name: "AbortError" },
        ],
      ])("fails when %s before it is read", async (_, cut, error) => {
        const sent = new Promise<ServerHttp2Stream>((resolve) => respondPartially(resolve));
        const abortController = new AbortController();
        nodeH2Handler = new NodeHttp2Handler();

        const { response } = await nodeH2Handler.handle(new HttpRequest(getMockReqOptions()), {
          ...handlerOptions,
          abortSignal: abortController.signal,
        });
        const closed = new Promise((resolve) => response.body.once("close", resolve));
        cut(await sent, abortController);
        await closed;

        await expect(read(response.body)).rejects.toMatchObject(error);
      });

      it("ends quietly when the consumer destroys it", async () => {
        respondPartially();
        nodeH2Handler = new NodeHttp2Handler();

        const { response } = await nodeH2Handler.handle(new HttpRequest(getMockReqOptions()), handlerOptions);
        const onError = vi.fn();
        response.body.on("error", onError);
        const closed = new Promise((resolve) => response.body.once("close", resolve));
        response.body.destroy();
        await closed;

        expect(onError).not.toHaveBeenCalled();
      });
    });

    it("fails when the handler is destroyed", async () => {
      respondPartially();
      nodeH2Handler = new NodeHttp2Handler();

      const { response } = await nodeH2Handler.handle(new HttpRequest(getMockReqOptions()));
      response.body.once("data", () => nodeH2Handler.destroy());

      await expect(collect(response.body)).rejects.toMatchObject(connectionReset);
    });

    it("rejects the request when the stream is already destroyed on response", async () => {
      // On a connection that is a JavaScript stream, Node.js processes every frame
      // of a chunk before it emits "response".
      const frames = [
        "000000040000000000", // SETTINGS
        "00000101040000000188", // HEADERS, :status 200
        "0000070000000000017061727469616c", // DATA, "partial"
        "00000403000000000100000008", // RST_STREAM, CANCEL
      ];
      let received = "";
      const connection = new Duplex({
        read() {},
        write(chunk, _, callback) {
          received += chunk.toString("hex");
          const hasRequestHeaders = /01[02]500000001/.test(received);
          if (hasRequestHeaders) {
            received = "";
            setImmediate(() => connection.push(Buffer.from(frames.join(""), "hex")));
          }
          callback();
        },
      });
      nodeH2Handler = new NodeHttp2Handler({ nodeHttp2ConnectOptions: { createConnection: () => connection } });

      await expect(nodeH2Handler.handle(new HttpRequest(getMockReqOptions()))).rejects.toMatchObject(connectionReset);

      nodeH2Handler.destroy();
    });

    describe("does not fail a body that has fully arrived", () => {
      /**
       * When the upload is unfinished and the server has not read any of it, Node.js
       * sends RST_STREAM right after END_STREAM.
       */
      const respondFully = (readUpload = true) => {
        mockH2Server.removeAllListeners("request");
        mockH2Server.on("request", (_: Http2ServerRequest, { stream }: Http2ServerResponse) => {
          if (readUpload) {
            stream.resume();
          }
          stream.respond({ ":status": 200 });
          stream.end("complete");
        });
      };

      it.each([
        ["a finished upload", () => undefined, true],
        ["an unfinished upload", () => new PassThrough(), true],
        ["an unfinished upload and a stream reset", () => new PassThrough(), false],
      ])("when aborted before it is read, after %s", async (_, createBody, readUpload) => {
        respondFully(readUpload);
        const abortController = new AbortController();
        nodeH2Handler = new NodeHttp2Handler();

        const { response } = await nodeH2Handler.handle(
          new HttpRequest({ ...getMockReqOptions(), method: "POST", body: createBody() }),
          { abortSignal: abortController.signal }
        );
        await vi.waitFor(() => expect(response.body._readableState.ended).toBe(true));
        abortController.abort();

        await expect(collect(response.body)).resolves.toBe("complete");
      });

      it("when requestTimeout elapses before it is read, during an unfinished upload", async () => {
        respondFully();
        nodeH2Handler = new NodeHttp2Handler({ requestTimeout: 1000 });

        const { response } = await nodeH2Handler.handle(
          new HttpRequest({ ...getMockReqOptions(), method: "POST", body: new PassThrough() })
        );
        await new Promise((resolve) => response.body.once("timeout", resolve));

        // The upload is stopped without waiting for the body to be read.
        expect(response.body.closed).toBe(true);
        await expect(collect(response.body)).resolves.toBe("complete");
      });

      it.each([
        ["the request is aborted", undefined],
        ["requestTimeout elapses", 1000],
      ])("when %s before it is read, while the upload is blocked", async (_, requestTimeout) => {
        // The upload is larger than the 64 KiB flow control window and the server stops
        // reading it, so it never finishes.
        mockH2Server.removeAllListeners("request");
        mockH2Server.on("request", (_: Http2ServerRequest, { stream }: Http2ServerResponse) => {
          stream.once("data", () => {
            stream.pause();
            stream.respond({ ":status": 413 });
            stream.end("complete");
          });
        });
        const abortController = new AbortController();
        nodeH2Handler = new NodeHttp2Handler({ requestTimeout });

        const { response } = await nodeH2Handler.handle(
          new HttpRequest({ ...getMockReqOptions(), method: "POST", body: Buffer.alloc(1024 * 1024) }),
          { abortSignal: abortController.signal }
        );
        await vi.waitFor(() => expect(response.body._readableState.ended).toBe(true));
        if (requestTimeout) {
          await new Promise((resolve) => response.body.once("timeout", resolve));
        } else {
          abortController.abort();
        }
        // Gives a reset the time to reach the stream.
        await new Promise((resolve) => setTimeout(resolve, 100));

        await expect(collect(response.body)).resolves.toBe("complete");
      });
    });

    it("fails with the abort error when an isolated session is closed before a full body is read", async () => {
      const abortController = new AbortController();
      nodeH2Handler = new NodeHttp2Handler();

      const { response } = await nodeH2Handler.handle(new HttpRequest(getMockReqOptions()), {
        isEventStream: true,
        abortSignal: abortController.signal,
      });
      await vi.waitFor(() => expect(response.body._readableState.ended).toBe(true));
      abortController.abort();

      await expect(iterate(response.body)).rejects.toHaveProperty("name", "AbortError");
    });
  });

  describe("isEventStream", () => {
    const getIsolatedSpy = (handler: NodeHttp2Handler) =>
      vi.spyOn(getConnectionManager(handler), "createIsolatedSession");
    const getLeaseSpy = (handler: NodeHttp2Handler) => vi.spyOn(getConnectionManager(handler), "lease");

    it("creates an isolated session for an event stream request", async () => {
      const handler = new NodeHttp2Handler({});
      const isolatedSpy = getIsolatedSpy(handler);
      const leaseSpy = getLeaseSpy(handler);

      await handler.handle(new HttpRequest(getMockReqOptions()), { isEventStream: true } as any);

      expect(isolatedSpy).toHaveBeenCalledTimes(1);
      expect(leaseSpy).not.toHaveBeenCalled();
      // the flag is forwarded to the connection manager so the pool is bypassed.
      expect(isolatedSpy.mock.calls[0][1]).toMatchObject({ isEventStream: true });
      handler.destroy();
    });

    it("leases a pooled session for a non-event-stream request", async () => {
      const handler = new NodeHttp2Handler({});
      const isolatedSpy = getIsolatedSpy(handler);
      const leaseSpy = getLeaseSpy(handler);

      await handler.handle(new HttpRequest(getMockReqOptions()), {});

      expect(leaseSpy).toHaveBeenCalledTimes(1);
      expect(isolatedSpy).not.toHaveBeenCalled();
      handler.destroy();
    });

    it("keeps event stream sessions out of the connection pool", async () => {
      const handler = new NodeHttp2Handler({});

      await handler.handle(new HttpRequest(getMockReqOptions()), { isEventStream: true } as any);

      // an isolated session is never offered to a pool, so no pool is created for the authority.
      expect(getConnectionPools(handler).get(authority)).toBeUndefined();
      handler.destroy();
    });
  });
});
