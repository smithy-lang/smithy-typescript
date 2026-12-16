import { beforeEach, describe, expect, it } from "vitest";
import { HttpServerProtocol } from "./HttpServerProtocol";
import { NotAcceptableException, ServiceException, UnsupportedMediaTypeException } from "../../validation/errors";
import type { HttpRequest as IHttpRequest, HttpResponse as IHttpResponse, StaticOperationSchema } from "@smithy/types";

/**
 * Concrete subclass for testing abstract HttpServerProtocol.
 */
class TestProtocol extends HttpServerProtocol {
  public serializeSuccessCalled = false;
  public serializeErrorCalled = false;

  protected serializer: any = {
    write(_schema: any, _value: any) {},
    flush: () => new Uint8Array([1, 2, 3]),
    setSerdeContext() {},
  };
  protected deserializer: any = {
    read: () => ({}),
    setSerdeContext() {},
  };

  constructor(private readonly contentType = "application/json") {
    super({ defaultNamespace: "test.namespace" });
  }

  public getShapeId(): string {
    return "test#Protocol";
  }

  public claim(): boolean {
    return false;
  }

  public route(): undefined {
    return undefined;
  }

  protected getDefaultContentType(): string {
    return this.contentType;
  }

  public async deserializeRequest<Input extends object>(): Promise<Input> {
    return {} as Input;
  }

  protected async serializeSuccess(): Promise<IHttpResponse> {
    this.serializeSuccessCalled = true;
    return { statusCode: 200, headers: {} } as any;
  }

  protected async serializeError(): Promise<IHttpResponse> {
    this.serializeErrorCalled = true;
    return { statusCode: 500, headers: {} } as any;
  }

  // Expose protected methods for testing.
  public testValidateContentType(request: IHttpRequest, allowEventStream?: boolean) {
    return this.validateContentType(request, allowEventStream);
  }

  public testValidateAccept(request: IHttpRequest, allowEventStream?: boolean) {
    return this.validateAccept(request, allowEventStream);
  }

  public testGetHeaderValue(request: IHttpRequest, name: string) {
    return this.getHeaderValue(request, name);
  }
}

function makeRequest(headers: Record<string, string> = {}): IHttpRequest {
  return { method: "POST", path: "/", headers, query: {} } as any;
}

describe("HttpServerProtocol", () => {
  let protocol: TestProtocol;

  beforeEach(() => {
    protocol = new TestProtocol();
  });

  describe("getHeaderValue", () => {
    it("finds header case-insensitively", () => {
      const request = makeRequest({ "Content-Type": "application/json" });
      expect(protocol.testGetHeaderValue(request, "content-type")).toBe("application/json");
    });

    it("returns undefined for missing header", () => {
      const request = makeRequest({});
      expect(protocol.testGetHeaderValue(request, "content-type")).toBeUndefined();
    });

    it("finds header regardless of header key casing", () => {
      const request = makeRequest({ "X-Custom-Header": "value" });
      expect(protocol.testGetHeaderValue(request, "x-custom-header")).toBe("value");
    });
  });

  describe("validateContentType", () => {
    it("normalizes the protocol default media type", () => {
      protocol = new TestProtocol("Application/JSON; charset=utf-8");
      expect(() => protocol.testValidateContentType(makeRequest({ "content-type": "application/json" }))).not.toThrow();
    });

    it.each([
      "application/json; charset=utf-8",
      "APPLICATION/JSON",
      ' \tApplication/Json\t ; charset="UTF-8"',
      "application/json; charset=latin1",
      'application/json; profile="example"; charset=utf-8',
      'application/json; profile="example, other"',
      "application/json \t; \t; charset=utf-8; \t",
      'application/json; profile="example\\", other"',
    ])("allows equivalent media type %s", (contentType) => {
      expect(() => protocol.testValidateContentType(makeRequest({ "content-type": contentType }))).not.toThrow();
    });

    it.each([
      "text/json",
      "text/plain; charset=utf-8",
      "application/problem+json; charset=utf-8",
      "application/jsonp",
      "application/problem+json",
      "*/*",
      "application/*",
      "",
      "application/json, text/plain",
      "application/json; charset=utf-8, text/plain",
      'application/json; profile=x", text/plain"',
      'application/json; profile="unterminated',
      'application/json; profile="example\\"", text/plain',
    ])("rejects a different media type %s", (contentType) => {
      expect(() => protocol.testValidateContentType(makeRequest({ "content-type": contentType }))).toThrow(
        UnsupportedMediaTypeException
      );
    });

    it.each(["\r", "\n", "\v", "\f", "\u00a0", "\ufeff"])("rejects non-HTTP whitespace %j", (whitespace) => {
      for (const contentType of [whitespace + "application/json", "application/json" + whitespace]) {
        expect(() => protocol.testValidateContentType(makeRequest({ "content-type": contentType }))).toThrow(
          UnsupportedMediaTypeException
        );
      }
    });

    it("rejects non-ASCII media types even if Unicode case folding would match", () => {
      protocol = new TestProtocol("application/x-k");
      const request = makeRequest({ "content-type": "application/x-\u212a" });
      expect(() => protocol.testValidateContentType(request)).toThrow(UnsupportedMediaTypeException);
    });

    it("allows matching content type", () => {
      const request = makeRequest({ "content-type": "application/json" });
      expect(() => protocol.testValidateContentType(request)).not.toThrow();
    });

    it("allows missing content type (e.g. no body)", () => {
      const request = makeRequest({});
      expect(() => protocol.testValidateContentType(request)).not.toThrow();
    });

    it("throws UnsupportedMediaTypeException for wrong content type", () => {
      const request = makeRequest({ "content-type": "text/xml" });
      expect(() => protocol.testValidateContentType(request)).toThrow(UnsupportedMediaTypeException);
    });

    it("matches Content-Type case-insensitively in header name", () => {
      const request = makeRequest({ "Content-Type": "text/plain" });
      expect(() => protocol.testValidateContentType(request)).toThrow(UnsupportedMediaTypeException);
    });

    it.each(["application/vnd.amazon.eventstream", " \tAPPLICATION/VND.AMAZON.EVENTSTREAM; version=1"])(
      "allows event stream media type %s only for input event streams",
      (contentType) => {
        const request = makeRequest({ "content-type": contentType });
        expect(() => protocol.testValidateContentType(request, true)).not.toThrow();
        expect(() => protocol.testValidateContentType(request)).toThrow(UnsupportedMediaTypeException);
      }
    );

    it("allows the document media type for input event streams", () => {
      const request = makeRequest({ "content-type": "application/json" });
      expect(() => protocol.testValidateContentType(request, true)).not.toThrow();
    });
  });

  describe("validateAccept", () => {
    it("allows matching accept header", () => {
      const request = makeRequest({ accept: "application/json" });
      expect(() => protocol.testValidateAccept(request)).not.toThrow();
    });

    it("allows missing accept header", () => {
      const request = makeRequest({});
      expect(() => protocol.testValidateAccept(request)).not.toThrow();
    });

    it("allows wildcard accept (*/*)", () => {
      const request = makeRequest({ accept: "*/*" });
      expect(() => protocol.testValidateAccept(request)).not.toThrow();
    });

    it("allows type wildcard (application/*)", () => {
      const request = makeRequest({ accept: "application/*" });
      expect(() => protocol.testValidateAccept(request)).not.toThrow();
    });

    it("allows the event stream media type only for output event streams", () => {
      const request = makeRequest({ accept: "application/vnd.amazon.eventstream" });
      expect(() => protocol.testValidateAccept(request, true)).not.toThrow();
      expect(() => protocol.testValidateAccept(request)).toThrow(NotAcceptableException);
    });

    it("allows the document media type for output event streams", () => {
      const request = makeRequest({ accept: "application/json" });
      expect(() => protocol.testValidateAccept(request, true)).not.toThrow();
    });

    it("throws NotAcceptableException for incompatible accept", () => {
      const request = makeRequest({ accept: "text/xml" });
      expect(() => protocol.testValidateAccept(request)).toThrow(NotAcceptableException);
    });
  });

  describe("serializeResponse routing", () => {
    const mockContext = {} as any;
    const mockSchema = [9, "", "", 0, "unit", "unit"] satisfies StaticOperationSchema;

    it("routes framework exceptions to serializeFrameworkException", async () => {
      const frameworkError = {
        name: "SerializationException",
        statusCode: 400,
        $frameworkError: true,
      };
      const response = await protocol.serializeResponse(mockSchema, mockContext, frameworkError as any);
      // Framework exceptions are handled inline, not via serializeError.
      expect(protocol.serializeErrorCalled).toBe(false);
      expect(protocol.serializeSuccessCalled).toBe(false);
      expect(response.statusCode).toBe(400);
      expect(response.headers["content-type"]).toBe("application/json");
    });

    it("routes ServiceException instances to serializeError", async () => {
      const error = new ServiceException({ name: "NotFound", $fault: "client" });
      await protocol.serializeResponse(mockSchema, mockContext, error as any);
      expect(protocol.serializeErrorCalled).toBe(true);
      expect(protocol.serializeSuccessCalled).toBe(false);
    });

    it("routes objects with $fault to serializeError", async () => {
      const error = { name: "ValidationError", $fault: "client", message: "bad input" };
      await protocol.serializeResponse(mockSchema, mockContext, error as any);
      expect(protocol.serializeErrorCalled).toBe(true);
      expect(protocol.serializeSuccessCalled).toBe(false);
    });

    it("routes normal output to serializeSuccess", async () => {
      const output = { result: "ok" };
      await protocol.serializeResponse(mockSchema, mockContext, output as any);
      expect(protocol.serializeSuccessCalled).toBe(true);
      expect(protocol.serializeErrorCalled).toBe(false);
    });

    it("does not treat nameless objects as errors", async () => {
      const output = { data: 123 };
      await protocol.serializeResponse(mockSchema, mockContext, output as any);
      expect(protocol.serializeSuccessCalled).toBe(true);
    });
  });

  describe("serializeFrameworkException", () => {
    it("includes __type and message in the body", async () => {
      let writtenValue: any;
      protocol["serializer"].write = (_s: any, v: any) => {
        writtenValue = v;
      };

      const error = {
        name: "UnsupportedMediaTypeException",
        statusCode: 415,
        $frameworkError: true,
      };
      const response = await protocol.serializeResponse({} as any, {} as any, error as any);
      expect(response.statusCode).toBe(415);
      expect(writtenValue.__type).toBe("UnsupportedMediaTypeException");
    });
  });
});
