// smithy-typescript generated code
import { nv } from "@smithy/core/serde";
import { expect, test as it } from "vitest";

import { EventStreamDuplexCommand } from "../../src/commands/EventStreamDuplexCommand";
import { EventStreamErrorCommand } from "../../src/commands/EventStreamErrorCommand";
import { EventStreamInitialRequestCommand } from "../../src/commands/EventStreamInitialRequestCommand";
import { EventStreamInitialResponseCommand } from "../../src/commands/EventStreamInitialResponseCommand";
import { EventStreamRequestCommand } from "../../src/commands/EventStreamRequestCommand";
import { EventStreamResponseBlobPayloadCommand } from "../../src/commands/EventStreamResponseBlobPayloadCommand";
import { EventStreamResponseCommand } from "../../src/commands/EventStreamResponseCommand";
import { EventStreamResponseHeadersCommand } from "../../src/commands/EventStreamResponseHeadersCommand";
import { EventStreamResponseStructPayloadCommand } from "../../src/commands/EventStreamResponseStructPayloadCommand";
import { EventStreamResponseUnionPayloadCommand } from "../../src/commands/EventStreamResponseUnionPayloadCommand";
import { RpcV2CborCorpusTestsClient } from "../../src/RpcV2CborCorpusTestsClient";
import { Readable } from "node:stream";
import { HttpRequest, HttpResponse, type HttpHandler } from "@smithy/core/protocols";
import type { Endpoint, HeaderBag, HttpHandlerOptions } from "@smithy/types";

/**
 * Throws an expected exception that contains the serialized request.
 */
class EXPECTED_REQUEST_SERIALIZATION_ERROR extends Error {
  constructor(readonly request: HttpRequest) {
    super();
  }
}

/**
 * Throws an EXPECTED_REQUEST_SERIALIZATION_ERROR error before sending a
 * request. The thrown exception contains the serialized request.
 */
class RequestSerializationTestHandler implements HttpHandler {
  handle(request: HttpRequest, options?: HttpHandlerOptions): Promise<{ response: HttpResponse }> {
    return Promise.reject(new EXPECTED_REQUEST_SERIALIZATION_ERROR(request));
  }
  updateHttpClientConfig(key: never, value: never): void {}
  httpHandlerConfigs() {
    return {};
  }
}

/**
 * Returns a resolved Promise of the specified response contents.
 */
class ResponseDeserializationTestHandler implements HttpHandler {
  isSuccess: boolean;
  code: number;
  headers: HeaderBag;
  body: string | Uint8Array;
  isBase64Body: boolean;

  constructor(isSuccess: boolean, code: number, headers?: HeaderBag, body?: string) {
    this.isSuccess = isSuccess;
    this.code = code;
    if (headers === undefined) {
      this.headers = {};
    } else {
      this.headers = headers;
    }
    if (body === undefined) {
      body = "";
    }
    this.body = body;
    this.isBase64Body = String(body).length > 0 && Buffer.from(String(body), "base64").toString("base64") === body;
  }

  handle(request: HttpRequest, options?: HttpHandlerOptions): Promise<{ response: HttpResponse }> {
    return Promise.resolve({
      response: new HttpResponse({
        statusCode: this.code,
        headers: this.headers,
        body: this.isBase64Body ? toBytes(this.body as string) : Readable.from([this.body]),
      }),
    });
  }

  updateHttpClientConfig(key: never, value: never): void {}

  httpHandlerConfigs() {
    return {};
  }
}

interface comparableParts {
  [key: string]: string;
}

/**
 * Generates a standard map of un-equal values given input parts.
 */
const compareParts = (expectedParts: comparableParts, generatedParts: comparableParts) => {
  const unequalParts: any = {};
  Object.keys(expectedParts).forEach((key) => {
    if (generatedParts[key] === undefined) {
      unequalParts[key] = { exp: expectedParts[key], gen: undefined };
    } else if (!equivalentContents(expectedParts[key], generatedParts[key])) {
      unequalParts[key] = { exp: expectedParts[key], gen: generatedParts[key] };
    }
  });

  Object.keys(generatedParts).forEach((key) => {
    if (expectedParts[key] === undefined) {
      unequalParts[key] = { exp: undefined, gen: generatedParts[key] };
    }
  });

  if (Object.keys(unequalParts).length !== 0) {
    return unequalParts;
  }
  return undefined;
};

/**
 * Compares all types for equivalent contents, doing nested
 * equality checks based on non-`$metadata`
 * properties that have defined values.
 */
const equivalentContents = (expected: any, generated: any): boolean => {
  if (typeof (global as any).expect === "function") {
    expect(normalizeByteArrayType(generated)).toEqual(normalizeByteArrayType(expected));
    return true;
  }

  let localExpected = expected;

  // Short circuit on equality.
  if (localExpected == generated) {
    return true;
  }

  if (typeof expected !== "object") {
    return expected === generated;
  }

  if (expected instanceof Date || generated instanceof Date) {
    return expected instanceof Date && generated instanceof Date && expected.getTime() === generated.getTime();
  }

  // If a test fails with an issue in the below 6 lines, it's likely
  // due to an issue in the nestedness or existence of the property
  // being compared.
  delete localExpected["$metadata"];
  delete generated["$metadata"];
  Object.keys(localExpected).forEach((key) => localExpected[key] === undefined && delete localExpected[key]);
  Object.keys(generated).forEach((key) => generated[key] === undefined && delete generated[key]);

  const expectedProperties = Object.getOwnPropertyNames(localExpected);
  const generatedProperties = Object.getOwnPropertyNames(generated);

  // Short circuit on different property counts.
  if (expectedProperties.length != generatedProperties.length) {
    return false;
  }

  // Compare properties directly.
  for (var index = 0; index < expectedProperties.length; index++) {
    const propertyName = expectedProperties[index];
    if (!equivalentContents(localExpected[propertyName], generated[propertyName])) {
      return false;
    }
  }

  return true;
};

const clientParams = {
  region: "us-west-2",
  credentials: { accessKeyId: "key", secretAccessKey: "secret" },
  apiKey: { apiKey: "apiKey" },
  endpoint: {
    url: new URL("https://localhost/"),
    headers: {
      "x-default-header": ["default-header-value"],
    },
  },
};

/**
 * A wrapper function that shadows `fail` from jest-jasmine2
 * (jasmine2 was replaced with circus in > v27 as the default test runner)
 */
const fail = (error?: any): never => {
  throw new Error(error);
};

/**
 * Hexadecimal to byteArray.
 */
const toBytes = (hex: string) => {
  return Buffer.from(hex, "base64");
};

function normalizeByteArrayType(data: any) {
  // normalize float32 errors
  if (typeof data === "number") {
    const u = new Uint8Array(4);
    const dv = new DataView(u.buffer, u.byteOffset, u.byteLength);
    dv.setFloat32(0, data);
    return dv.getFloat32(0);
  }
  if (!data || typeof data !== "object") {
    return data;
  }
  if (data instanceof Uint8Array) {
    return Uint8Array.from(data);
  }
  if (data instanceof Date) {
    return new Date(data.getTime());
  }
  if (data instanceof String || data instanceof Boolean || data instanceof Number) {
    return data.valueOf();
  }
  const output = {} as any;
  for (const key of Object.getOwnPropertyNames(data)) {
    output[key] = normalizeByteArrayType(data[key]);
  }
  return output;
}

import { cbor } from "@smithy/core/cbor";
import { EventStreamCodec, Int64 } from "@smithy/core/event-streams";
import { fromUtf8, toUtf8 } from "@smithy/core/serde";
import type { Message, MessageHeaders } from "@smithy/types";

/**
 * Event header as written in the protocol test model. Binary values are
 * base64 and timestamps are epoch milliseconds.
 */
type EventHeaderSpec =
  | { type: "boolean"; value: boolean }
  | { type: "byte"; value: number }
  | { type: "short"; value: number }
  | { type: "integer"; value: number }
  | { type: "long"; value: number }
  | { type: "timestamp"; value: number }
  | { type: "binary"; value: string }
  | { type: "string"; value: string };

/**
 * Expected or scripted event stream message from the protocol test model.
 * Bodies are base64.
 */
interface EventMessageSpec {
  headers: Record<string, EventHeaderSpec>;
  body?: string;
  bodyMediaType?: string;
  bytes?: string;
  forbidHeaders?: string[];
  requireHeaders?: string[];
}

const eventStreamCodec = new EventStreamCodec(toUtf8, fromUtf8);

/**
 * Responds with the scripted event stream and records the request, decoding
 * its body as an event stream when the test sends events.
 */
class EventStreamTestHandler implements HttpHandler {
  public request?: HttpRequest;
  public requestMessages: Message[] = [];

  constructor(
    private readonly response: {
      statusCode: number;
      headers: Record<string, string>;
      body?: string;
      messages?: EventMessageSpec[];
      decodeRequestEvents: boolean;
    }
  ) {}

  async handle(request: HttpRequest, options?: HttpHandlerOptions): Promise<{ response: HttpResponse }> {
    this.request = request;
    if (this.response.decodeRequestEvents) {
      this.requestMessages = decodeEventStreamMessages(await collectBody(request.body));
    }
    const messages = this.response.messages;
    const body =
      this.response.body !== undefined
        ? Buffer.from(this.response.body, "base64")
        : messages
          ? Buffer.concat(messages.map((message) => Buffer.from(encodeEventStreamMessage(message))))
          : Buffer.from(cbor.serialize({}));
    return {
      response: new HttpResponse({
        statusCode: this.response.statusCode,
        headers: this.response.headers,
        body: Readable.from([body]),
      }),
    };
  }

  updateHttpClientConfig(key: never, value: never): void {}

  httpHandlerConfigs() {
    return {};
  }
}

function encodeEventStreamMessage(spec: EventMessageSpec): Uint8Array {
  if (spec.bytes !== undefined) {
    return Buffer.from(spec.bytes, "base64");
  }
  const headers: MessageHeaders = {};
  for (const [name, header] of Object.entries(spec.headers)) {
    headers[name] = toMessageHeaderValue(header);
  }
  return eventStreamCodec.encode({
    headers,
    body: spec.body ? Buffer.from(spec.body, "base64") : new Uint8Array(0),
  });
}

function toMessageHeaderValue(header: EventHeaderSpec): MessageHeaders[string] {
  switch (header.type) {
    case "long":
      return { type: "long", value: Int64.fromNumber(header.value) };
    case "timestamp":
      return { type: "timestamp", value: new Date(header.value) };
    case "binary":
      return { type: "binary", value: Buffer.from(header.value, "base64") };
    default:
      return header;
  }
}

function describeHeaderValue(header: MessageHeaders[string]): string {
  switch (header.type) {
    case "binary":
      return `binary:${Buffer.from(header.value).toString("base64")}`;
    case "timestamp":
      return `timestamp:${header.value.getTime()}`;
    default:
      return `${header.type}:${String(header.value)}`;
  }
}

async function collectBody(body: unknown): Promise<Uint8Array> {
  const chunks: Uint8Array[] = [];
  for await (const chunk of body as AsyncIterable<Uint8Array | string>) {
    chunks.push(typeof chunk === "string" ? Buffer.from(chunk) : chunk);
  }
  return Buffer.concat(chunks);
}

function decodeEventStreamMessages(bytes: Uint8Array): Message[] {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const messages: Message[] = [];
  for (let offset = 0; offset < bytes.byteLength;) {
    const length = view.getUint32(offset);
    const message = eventStreamCodec.decode(bytes.subarray(offset, offset + length));
    offset += length;
    if (message.headers[":chunk-signature"]) {
      // SigV4 event stream signing wraps each message in a signed frame and ends with an empty signed frame.
      messages.push(...decodeEventStreamMessages(message.body));
    } else {
      messages.push(message);
    }
  }
  return messages;
}

function assertEventStreamMessages(actual: Message[], expected: EventMessageSpec[]) {
  expect.soft(actual.length, "number of event stream messages").toBe(expected.length);
  expected.forEach((spec, index) => {
    if (actual[index]) {
      assertEventStreamMessage(actual[index], spec, index);
    }
  });
}

function assertEventStreamMessage(actual: Message, expected: EventMessageSpec, index: number) {
  const label = `message ${index}`;
  for (const [name, header] of Object.entries(expected.headers)) {
    const actualHeader = actual.headers[name];
    expect.soft(actualHeader, `${label} header ${name}`).toBeDefined();
    if (actualHeader) {
      expect
        .soft(describeHeaderValue(actualHeader), `${label} header ${name}`)
        .toEqual(describeHeaderValue(toMessageHeaderValue(header)));
    }
  }
  for (const name of expected.forbidHeaders ?? []) {
    expect.soft(actual.headers[name], `${label} forbidden header ${name}`).toBeUndefined();
  }
  for (const name of expected.requireHeaders ?? []) {
    expect.soft(actual.headers[name], `${label} required header ${name}`).toBeDefined();
  }
  if (expected.body !== undefined) {
    assertEventBody(actual.body, Buffer.from(expected.body, "base64"), expected.bodyMediaType, label);
  }
}

function assertEventBody(actual: Uint8Array, expected: Uint8Array, mediaType: string | undefined, label: string) {
  if (expected.byteLength === 0) {
    expect.soft(actual.byteLength, `${label} body`).toBe(0);
  } else if (mediaType === "application/cbor") {
    expect.soft(cbor.deserialize(actual), `${label} body`).toEqual(cbor.deserialize(expected));
  } else if (mediaType === "application/json") {
    expect.soft(JSON.parse(toUtf8(actual)), `${label} body`).toEqual(JSON.parse(toUtf8(expected)));
  } else {
    expect
      .soft(Buffer.from(actual).toString("base64"), `${label} body`)
      .toEqual(Buffer.from(expected).toString("base64"));
  }
}

function assertInitialHttpRequest(
  request: HttpRequest | undefined,
  expected: {
    method?: string;
    uri?: string;
    headers?: Record<string, string>;
    forbidHeaders?: string[];
    requireHeaders?: string[];
  }
) {
  expect(request, "the handler should have received a request").toBeDefined();
  if (expected.method !== undefined) {
    expect.soft(request!.method).toBe(expected.method);
  }
  if (expected.uri !== undefined) {
    expect.soft(request!.path).toBe(expected.uri);
  }
  const headers = Object.fromEntries(Object.entries(request!.headers).map(([k, v]) => [k.toLowerCase(), v]));
  for (const [name, value] of Object.entries(expected.headers ?? {})) {
    expect.soft(headers[name.toLowerCase()], `request header ${name}`).toBe(value);
  }
  for (const name of expected.forbidHeaders ?? []) {
    expect.soft(headers[name.toLowerCase()], `forbidden request header ${name}`).toBeUndefined();
  }
  for (const name of expected.requireHeaders ?? []) {
    expect.soft(headers[name.toLowerCase()], `required request header ${name}`).toBeDefined();
  }
}

/**
 * A duplex stream carries both initial messages: the input members
 * go out in an initial-request event and the output members come
 * back in an initial-response event, each ahead of their own
 * stream's events. Accept and Content-Type are both the event stream
 * media type because both directions stream.
 */
it("RpcV2CborEventStreamDuplex:EventStream", async () => {
  const handler = new EventStreamTestHandler({
    statusCode: 200,
    headers: {"content-type":"application/vnd.amazon.eventstream","smithy-protocol":"rpc-v2-cbor"},
    messages: [
      {
        headers: {
          ":event-type": { type: "string", value: "initial-response" },
          ":content-type": { type: "string", value: "application/cbor" },
          ":message-type": { type: "string", value: "event" },
        },
        body: "oWlzZXNzaW9uSWRxZHVwbGV4LXNlc3Npb24tNzc=",
        bodyMediaType: "application/cbor",
      },
      {
        headers: {
          ":event-type": { type: "string", value: "scalarsEvent" },
          ":content-type": { type: "string", value: "application/cbor" },
          ":message-type": { type: "string", value: "event" },
        },
        body: "omxzdHJpbmdNZW1iZXJuZHVwbGV4IGluYm91bmRtaW50ZWdlck1lbWJlchhY",
        bodyMediaType: "application/cbor",
      },
    ],
    decodeRequestEvents: true,
  });
  const client = new RpcV2CborCorpusTestsClient({ ...clientParams, requestHandler: handler });
  const initialRequestParams: any = [
    {
      requestId: "duplex-3ba9",
    } as any,
  ][0];
  const requestEvents: any[] = [
    {
      sendMessage: {
        content: "duplex outbound",
      } as any,
    } as any,
  ];
  const command = new EventStreamDuplexCommand({ ...initialRequestParams, events: (async function* () { yield* requestEvents; })() });
  let output: any;
  let thrown: any;
  const received: any[] = [];
  try {
    output = await client.send(command);
    for await (const event of output.events) { received.push(event); }
  }
   catch (err) {
    thrown = err;
  }
  if (thrown) { throw thrown; }
  const expectedEvents: any[] = [
    {
      scalarsEvent: {
        stringMember: "duplex inbound",
        integerMember: 88,
      },
    },
  ];
  expect(received).toEqual(expectedEvents);
  expect(output).toBeDefined();
  const expectedInitialResponse: any = [
    {
      sessionId: "duplex-session-77",
    },
  ][0];
  Object.keys(expectedInitialResponse).forEach((key) => expect(output[key]).toEqual(expectedInitialResponse[key]));
  assertInitialHttpRequest(handler.request, {"method":"POST","uri":"/service/RpcV2CborCorpusTests/operation/EventStreamDuplex","headers":{"smithy-protocol":"rpc-v2-cbor","Content-Type":"application/vnd.amazon.eventstream","Accept":"application/vnd.amazon.eventstream"},"forbidHeaders":["Content-Length","X-Amz-Target","X-Amzn-Target","X-Request-Id"]});
  assertEventStreamMessages(handler.requestMessages, [
    {
      headers: {
        ":event-type": { type: "string", value: "initial-request" },
        ":content-type": { type: "string", value: "application/cbor" },
        ":message-type": { type: "string", value: "event" },
      },
      body: "oWlyZXF1ZXN0SWRrZHVwbGV4LTNiYTk=",
      bodyMediaType: "application/cbor",
    },
    {
      headers: {
        ":event-type": { type: "string", value: "sendMessage" },
        ":content-type": { type: "string", value: "application/cbor" },
        ":message-type": { type: "string", value: "event" },
      },
      body: "oWdjb250ZW50b2R1cGxleCBvdXRib3VuZA==",
      bodyMediaType: "application/cbor",
    },
  ]);
});

/**
 * EventStreamErrorOutput has no members besides the event stream, so
 * there are no non-stream members to serialize. This case pins the
 * reading under which an initial-response event is sent anyway and its
 * payload is the serialization of that empty set of members, an empty
 * CBOR map, carrying an application/cbor :content-type. The competing
 * reading, under which no initial response exists to be sent, is
 * unresolved against it; see the file header. A modeled error event
 * uses :message-type "exception" and names the union member in
 * :exception-type, and resolves to the modeled error shape rather than
 * a generic failure.
 */
it("RpcV2CborEventStreamErrorModeled:EventStream", async () => {
  const handler = new EventStreamTestHandler({
    statusCode: 200,
    headers: {},
    messages: [
      {
        headers: {
          ":event-type": { type: "string", value: "initial-response" },
          ":content-type": { type: "string", value: "application/cbor" },
          ":message-type": { type: "string", value: "event" },
        },
        body: "oA==",
        bodyMediaType: "application/cbor",
      },
      {
        headers: {
          ":exception-type": { type: "string", value: "streamError" },
          ":content-type": { type: "string", value: "application/cbor" },
          ":message-type": { type: "string", value: "exception" },
        },
        body: "omdtZXNzYWdlbXN0cmVhbSBmYWlsZWRkY29kZRg5",
        bodyMediaType: "application/cbor",
      },
    ],
    decodeRequestEvents: false,
  });
  const client = new RpcV2CborCorpusTestsClient({ ...clientParams, requestHandler: handler });
  const initialRequestParams: any = {};
  const command = new EventStreamErrorCommand(initialRequestParams);
  let output: any;
  let thrown: any;
  const received: any[] = [];
  try {
    output = await client.send(command);
    for await (const event of output.events) { received.push(event); }
  }
   catch (err) {
    thrown = err;
  }
  expect(thrown, "the operation should have failed").toBeDefined();
  expect(thrown.name).toBe("StreamError");
  const expectedError: any = [
    {
      message: "stream failed",
      code: 57,
    },
  ][0];
  Object.keys(expectedError).forEach((key) => expect(thrown[key]).toEqual(expectedError[key]));
  const expectedEvents: any[] = [
  ];
  expect(received).toEqual(expectedEvents.slice(0, received.length));
});

/**
 * EventStreamErrorOutput has no members besides the event stream, so
 * there are no non-stream members to serialize. This case pins the
 * reading under which an initial-response event is sent anyway and its
 * payload is the serialization of that empty set of members, an empty
 * CBOR map, carrying an application/cbor :content-type. The competing
 * reading, under which no initial response exists to be sent, is
 * unresolved against it; see the file header. An error event arriving
 * after successfully delivered events still resolves to the modeled
 * error shape, so the events preceding it must not mask it.
 */
it("RpcV2CborEventStreamErrorAfterMessage:EventStream", async () => {
  const handler = new EventStreamTestHandler({
    statusCode: 200,
    headers: {},
    messages: [
      {
        headers: {
          ":event-type": { type: "string", value: "initial-response" },
          ":content-type": { type: "string", value: "application/cbor" },
          ":message-type": { type: "string", value: "event" },
        },
        body: "oA==",
        bodyMediaType: "application/cbor",
      },
      {
        headers: {
          ":event-type": { type: "string", value: "messageEvent" },
          ":content-type": { type: "string", value: "application/cbor" },
          ":message-type": { type: "string", value: "event" },
        },
        body: "omdjb250ZW50eBhkZWxpdmVyZWQgYmVmb3JlIGZhaWx1cmVoc2VxdWVuY2UYQg==",
        bodyMediaType: "application/cbor",
      },
      {
        headers: {
          ":exception-type": { type: "string", value: "streamError" },
          ":content-type": { type: "string", value: "application/cbor" },
          ":message-type": { type: "string", value: "exception" },
        },
        body: "omdtZXNzYWdlbXN0cmVhbSBmYWlsZWRkY29kZRg5",
        bodyMediaType: "application/cbor",
      },
    ],
    decodeRequestEvents: false,
  });
  const client = new RpcV2CborCorpusTestsClient({ ...clientParams, requestHandler: handler });
  const initialRequestParams: any = {};
  const command = new EventStreamErrorCommand(initialRequestParams);
  let output: any;
  let thrown: any;
  const received: any[] = [];
  try {
    output = await client.send(command);
    for await (const event of output.events) { received.push(event); }
  }
   catch (err) {
    thrown = err;
  }
  expect(thrown, "the operation should have failed").toBeDefined();
  expect(thrown.name).toBe("StreamError");
  const expectedError: any = [
    {
      message: "stream failed",
      code: 57,
    },
  ][0];
  Object.keys(expectedError).forEach((key) => expect(thrown[key]).toEqual(expectedError[key]));
  const expectedEvents: any[] = [
    {
      messageEvent: {
        content: "delivered before failure",
        sequence: 66,
      },
    },
  ];
  expect(received).toEqual(expectedEvents.slice(0, received.length));
});

/**
 * EventStreamErrorOutput has no members besides the event stream, so
 * there are no non-stream members to serialize. This case pins the
 * reading under which an initial-response event is sent anyway and its
 * payload is the serialization of that empty set of members, an empty
 * CBOR map, carrying an application/cbor :content-type. The competing
 * reading, under which no initial response exists to be sent, is
 * unresolved against it; see the file header. Clients must handle a
 * structured but unmodeled error, which uses :message-type "error"
 * with the code and message carried entirely in headers and no
 * payload. No specification fixes the value of either :error-code or
 * :error-message, so only their presence is asserted.
 */
it("RpcV2CborEventStreamErrorUnmodeled:EventStream", async () => {
  const handler = new EventStreamTestHandler({
    statusCode: 200,
    headers: {},
    messages: [
      {
        headers: {
          ":event-type": { type: "string", value: "initial-response" },
          ":content-type": { type: "string", value: "application/cbor" },
          ":message-type": { type: "string", value: "event" },
        },
        body: "oA==",
        bodyMediaType: "application/cbor",
      },
      {
        headers: {
          ":message-type": { type: "string", value: "error" },
        },
        body: "",
        forbidHeaders: [":content-type"],
        requireHeaders: [":error-code",":error-message"],
      },
    ],
    decodeRequestEvents: false,
  });
  const client = new RpcV2CborCorpusTestsClient({ ...clientParams, requestHandler: handler });
  const initialRequestParams: any = {};
  const command = new EventStreamErrorCommand(initialRequestParams);
  let output: any;
  let thrown: any;
  const received: any[] = [];
  try {
    output = await client.send(command);
    for await (const event of output.events) { received.push(event); }
  }
   catch (err) {
    thrown = err;
  }
  expect(thrown, "the operation should have failed").toBeDefined();
  const expectedEvents: any[] = [
  ];
  expect(received).toEqual(expectedEvents.slice(0, received.length));
});

/**
 * Non-stream input members are sent ahead of the stream. Under
 * rpcv2Cbor the operation's @httpHeader bindings are ignored, so
 * every non-stream input member travels in the CBOR payload of an
 * initial-request event rather than in HTTP headers.
 */
it("RpcV2CborEventStreamInitialRequest:EventStream", async () => {
  const handler = new EventStreamTestHandler({
    statusCode: 200,
    headers: {},
    decodeRequestEvents: true,
  });
  const client = new RpcV2CborCorpusTestsClient({ ...clientParams, requestHandler: handler });
  const initialRequestParams: any = [
    {
      requestId: "request-5f1c",
      priority: 7,
    } as any,
  ][0];
  const requestEvents: any[] = [
    {
      sendMessage: {
        content: "after initial request",
      } as any,
    } as any,
  ];
  const command = new EventStreamInitialRequestCommand({ ...initialRequestParams, events: (async function* () { yield* requestEvents; })() });
  let output: any;
  let thrown: any;
  const received: any[] = [];
  try {
    output = await client.send(command);
  }
   catch (err) {
    thrown = err;
  }
  if (thrown) { throw thrown; }
  assertInitialHttpRequest(handler.request, {"method":"POST","uri":"/service/RpcV2CborCorpusTests/operation/EventStreamInitialRequest","headers":{"smithy-protocol":"rpc-v2-cbor","Content-Type":"application/vnd.amazon.eventstream","Accept":"application/cbor"},"forbidHeaders":["Content-Length","X-Amz-Target","X-Amzn-Target","X-Request-Id","X-Priority"]});
  assertEventStreamMessages(handler.requestMessages, [
    {
      headers: {
        ":event-type": { type: "string", value: "initial-request" },
        ":content-type": { type: "string", value: "application/cbor" },
        ":message-type": { type: "string", value: "event" },
      },
      body: "omlyZXF1ZXN0SWRscmVxdWVzdC01ZjFjaHByaW9yaXR5Bw==",
      bodyMediaType: "application/cbor",
    },
    {
      headers: {
        ":event-type": { type: "string", value: "sendMessage" },
        ":content-type": { type: "string", value: "application/cbor" },
        ":message-type": { type: "string", value: "event" },
      },
      body: "oWdjb250ZW50dWFmdGVyIGluaXRpYWwgcmVxdWVzdA==",
      bodyMediaType: "application/cbor",
    },
  ]);
});

/**
 * Non-stream output members are delivered ahead of the stream. Under
 * rpcv2Cbor the operation's @httpHeader bindings are ignored, so
 * every non-stream output member travels in the CBOR payload of an
 * initial-response event rather than in HTTP response headers. This
 * output has non-stream members and values are provided for them, so
 * the initial-response event must be sent and the question the file
 * header leaves open does not arise here.
 */
it("RpcV2CborEventStreamInitialResponse:EventStream", async () => {
  const handler = new EventStreamTestHandler({
    statusCode: 200,
    headers: {"content-type":"application/vnd.amazon.eventstream","smithy-protocol":"rpc-v2-cbor"},
    messages: [
      {
        headers: {
          ":event-type": { type: "string", value: "initial-response" },
          ":content-type": { type: "string", value: "application/cbor" },
          ":message-type": { type: "string", value: "event" },
        },
        body: "omlzZXNzaW9uSWRrc2Vzc2lvbjRhMmZndGltZW91dBge",
        bodyMediaType: "application/cbor",
      },
      {
        headers: {
          ":event-type": { type: "string", value: "scalarsEvent" },
          ":content-type": { type: "string", value: "application/cbor" },
          ":message-type": { type: "string", value: "event" },
        },
        body: "omxzdHJpbmdNZW1iZXJ4Hm1lc3NhZ2UgYWZ0ZXIgaW5pdGlhbCByZXNwb25zZW1pbnRlZ2VyTWVtYmVyGE0=",
        bodyMediaType: "application/cbor",
      },
    ],
    decodeRequestEvents: false,
  });
  const client = new RpcV2CborCorpusTestsClient({ ...clientParams, requestHandler: handler });
  const initialRequestParams: any = {};
  const command = new EventStreamInitialResponseCommand(initialRequestParams);
  let output: any;
  let thrown: any;
  const received: any[] = [];
  try {
    output = await client.send(command);
    for await (const event of output.events) { received.push(event); }
  }
   catch (err) {
    thrown = err;
  }
  if (thrown) { throw thrown; }
  const expectedEvents: any[] = [
    {
      scalarsEvent: {
        stringMember: "message after initial response",
        integerMember: 77,
      },
    },
  ];
  expect(received).toEqual(expectedEvents);
  expect(output).toBeDefined();
  const expectedInitialResponse: any = [
    {
      sessionId: "session4a2f",
      timeout: 30,
    },
  ][0];
  Object.keys(expectedInitialResponse).forEach((key) => expect(output[key]).toEqual(expectedInitialResponse[key]));
});

/**
 * EventStreamRequestInput has no members besides the event stream, so
 * no initial request is modeled and there are no non-stream members to
 * serialize. This case pins the behavior of sending an initial-request
 * event anyway, ahead of the stream's events, carrying the
 * serialization of that empty set of members -- an empty CBOR map,
 * written as the canonical definite-length 0xa0 -- plus an
 * application/cbor :content-type. The streaming specification states
 * that when an initial request is not modeled a client MUST NOT send
 * one and a server MUST NOT expect one, and that a client or server
 * MUST NOT fail when an initial message containing only optional
 * members is not received. This case therefore asserts behavior the
 * specification forbids a client to produce, and it does NOT establish
 * conformance: a client that correctly omits the event fails it, and a
 * client that passes it has not been shown to conform. Serializes a
 * single struct-payload event onto a request stream as CBOR. An event
 * streaming request sets Content-Type to the event stream media type,
 * must not set a Content-Length, and must not name the operation in
 * either target header.
 */
it("RpcV2CborEventStreamRequestSendMessage:EventStream", async () => {
  const handler = new EventStreamTestHandler({
    statusCode: 200,
    headers: {},
    decodeRequestEvents: true,
  });
  const client = new RpcV2CborCorpusTestsClient({ ...clientParams, requestHandler: handler });
  const initialRequestParams: any = {};
  const requestEvents: any[] = [
    {
      sendMessage: {
        content: "outbound message",
      } as any,
    } as any,
  ];
  const command = new EventStreamRequestCommand({ ...initialRequestParams, events: (async function* () { yield* requestEvents; })() });
  let output: any;
  let thrown: any;
  const received: any[] = [];
  try {
    output = await client.send(command);
  }
   catch (err) {
    thrown = err;
  }
  if (thrown) { throw thrown; }
  assertInitialHttpRequest(handler.request, {"method":"POST","uri":"/service/RpcV2CborCorpusTests/operation/EventStreamRequest","headers":{"smithy-protocol":"rpc-v2-cbor","Content-Type":"application/vnd.amazon.eventstream","Accept":"application/cbor"},"forbidHeaders":["Content-Length","X-Amz-Target","X-Amzn-Target"]});
  assertEventStreamMessages(handler.requestMessages, [
    {
      headers: {
        ":event-type": { type: "string", value: "initial-request" },
        ":content-type": { type: "string", value: "application/cbor" },
        ":message-type": { type: "string", value: "event" },
      },
      body: "oA==",
      bodyMediaType: "application/cbor",
    },
    {
      headers: {
        ":event-type": { type: "string", value: "sendMessage" },
        ":content-type": { type: "string", value: "application/cbor" },
        ":message-type": { type: "string", value: "event" },
      },
      body: "oWdjb250ZW50cG91dGJvdW5kIG1lc3NhZ2U=",
      bodyMediaType: "application/cbor",
    },
  ]);
});

/**
 * EventStreamRequestInput has no members besides the event stream, so
 * no initial request is modeled and there are no non-stream members to
 * serialize. This case pins the behavior of sending an initial-request
 * event anyway, ahead of the stream's events, carrying the
 * serialization of that empty set of members -- an empty CBOR map,
 * written as the canonical definite-length 0xa0 -- plus an
 * application/cbor :content-type. The streaming specification states
 * that when an initial request is not modeled a client MUST NOT send
 * one and a server MUST NOT expect one, and that a client or server
 * MUST NOT fail when an initial message containing only optional
 * members is not received. This case therefore asserts behavior the
 * specification forbids a client to produce, and it does NOT establish
 * conformance: a client that correctly omits the event fails it, and a
 * client that passes it has not been shown to conform. Serializes a
 * sequence of events onto a request stream, closing with an
 * empty-structure event that carries no payload.
 */
it("RpcV2CborEventStreamRequestMultipleEvents:EventStream", async () => {
  const handler = new EventStreamTestHandler({
    statusCode: 200,
    headers: {},
    decodeRequestEvents: true,
  });
  const client = new RpcV2CborCorpusTestsClient({ ...clientParams, requestHandler: handler });
  const initialRequestParams: any = {};
  const requestEvents: any[] = [
    {
      sendMessage: {
        content: "outbound message",
      } as any,
    } as any,
    {
      sendMessage: {
        content: "second outbound message",
      } as any,
    } as any,
    {
      endStream: {
      } as any,
    } as any,
  ];
  const command = new EventStreamRequestCommand({ ...initialRequestParams, events: (async function* () { yield* requestEvents; })() });
  let output: any;
  let thrown: any;
  const received: any[] = [];
  try {
    output = await client.send(command);
  }
   catch (err) {
    thrown = err;
  }
  if (thrown) { throw thrown; }
  assertInitialHttpRequest(handler.request, {"method":"POST","uri":"/service/RpcV2CborCorpusTests/operation/EventStreamRequest","headers":{"smithy-protocol":"rpc-v2-cbor","Content-Type":"application/vnd.amazon.eventstream","Accept":"application/cbor"},"forbidHeaders":["Content-Length","X-Amz-Target","X-Amzn-Target"]});
  assertEventStreamMessages(handler.requestMessages, [
    {
      headers: {
        ":event-type": { type: "string", value: "initial-request" },
        ":content-type": { type: "string", value: "application/cbor" },
        ":message-type": { type: "string", value: "event" },
      },
      body: "oA==",
      bodyMediaType: "application/cbor",
    },
    {
      headers: {
        ":event-type": { type: "string", value: "sendMessage" },
        ":content-type": { type: "string", value: "application/cbor" },
        ":message-type": { type: "string", value: "event" },
      },
      body: "oWdjb250ZW50cG91dGJvdW5kIG1lc3NhZ2U=",
      bodyMediaType: "application/cbor",
    },
    {
      headers: {
        ":event-type": { type: "string", value: "sendMessage" },
        ":content-type": { type: "string", value: "application/cbor" },
        ":message-type": { type: "string", value: "event" },
      },
      body: "oWdjb250ZW50d3NlY29uZCBvdXRib3VuZCBtZXNzYWdl",
      bodyMediaType: "application/cbor",
    },
    {
      headers: {
        ":event-type": { type: "string", value: "endStream" },
        ":message-type": { type: "string", value: "event" },
      },
      body: "",
    },
  ]);
});

/**
 * EventStreamResponseOutput has no members besides the event stream,
 * so there are no non-stream members to serialize. This case pins the
 * reading under which an initial-response event is sent anyway and its
 * payload is the serialization of that empty set of members, an empty
 * CBOR map, carrying an application/cbor :content-type. The competing
 * reading, under which no initial response exists to be sent, is
 * unresolved against it; see the file header. Deserializes an event
 * whose implicit payload carries every scalar type: the blob is a raw
 * CBOR byte string rather than base64, the timestamp is tag 1 epoch
 * seconds, the enum is its string value and the intEnum is an integer.
 */
it("RpcV2CborEventStreamResponseScalars:EventStream", async () => {
  const handler = new EventStreamTestHandler({
    statusCode: 200,
    headers: {},
    messages: [
      {
        headers: {
          ":event-type": { type: "string", value: "initial-response" },
          ":content-type": { type: "string", value: "application/cbor" },
          ":message-type": { type: "string", value: "event" },
        },
        body: "oA==",
        bodyMediaType: "application/cbor",
      },
      {
        headers: {
          ":event-type": { type: "string", value: "scalarsEvent" },
          ":content-type": { type: "string", value: "application/cbor" },
          ":message-type": { type: "string", value: "event" },
        },
        body: "rG1ib29sZWFuTWVtYmVy9WpieXRlTWVtYmVyCWtzaG9ydE1lbWJlchkCAG1pbnRlZ2VyTWVtYmVyGQTSamxvbmdNZW1iZXIbAAAAAhhxGgBrZmxvYXRNZW1iZXL6P8AAAGxkb3VibGVNZW1iZXL6QBAAAGxzdHJpbmdNZW1iZXJtc2NhbGFycyBldmVudGpibG9iTWVtYmVyQ2Zvb290aW1lc3RhbXBNZW1iZXLBGl/vDZBqc3RyaW5nRW51bWNGb29naW50RW51bQE=",
        bodyMediaType: "application/cbor",
      },
    ],
    decodeRequestEvents: false,
  });
  const client = new RpcV2CborCorpusTestsClient({ ...clientParams, requestHandler: handler });
  const initialRequestParams: any = {};
  const command = new EventStreamResponseCommand(initialRequestParams);
  let output: any;
  let thrown: any;
  const received: any[] = [];
  try {
    output = await client.send(command);
    for await (const event of output.events) { received.push(event); }
  }
   catch (err) {
    thrown = err;
  }
  if (thrown) { throw thrown; }
  const expectedEvents: any[] = [
    {
      scalarsEvent: {
        booleanMember: true,
        byteMember: 9,
        shortMember: 512,
        integerMember: 1234,
        longMember: 9000000000,
        floatMember: 1.5,
        doubleMember: 2.25,
        stringMember: "scalars event",
        blobMember: Uint8Array.from("foo", (c) => c.charCodeAt(0)),
        timestampMember: new Date(1609502096 * 1000),
        stringEnum: "Foo",
        intEnum: 1,
      },
    },
  ];
  expect(received).toEqual(expectedEvents);
});

/**
 * EventStreamResponseOutput has no members besides the event stream,
 * so there are no non-stream members to serialize. This case pins the
 * reading under which an initial-response event is sent anyway and its
 * payload is the serialization of that empty set of members, an empty
 * CBOR map, carrying an application/cbor :content-type. The competing
 * reading, under which no initial response exists to be sent, is
 * unresolved against it; see the file header. Deserializes an event
 * whose payload carries lists of scalars as CBOR arrays.
 */
it("RpcV2CborEventStreamResponseList:EventStream", async () => {
  const handler = new EventStreamTestHandler({
    statusCode: 200,
    headers: {},
    messages: [
      {
        headers: {
          ":event-type": { type: "string", value: "initial-response" },
          ":content-type": { type: "string", value: "application/cbor" },
          ":message-type": { type: "string", value: "event" },
        },
        body: "oA==",
        bodyMediaType: "application/cbor",
      },
      {
        headers: {
          ":event-type": { type: "string", value: "listEvent" },
          ":content-type": { type: "string", value: "application/cbor" },
          ":message-type": { type: "string", value: "event" },
        },
        body: "o2dzdHJpbmdzgmVmaXJzdGZzZWNvbmRoaW50ZWdlcnODAQIDanRpbWVzdGFtcHOCwRpf7w2QwRpf8F8Q",
        bodyMediaType: "application/cbor",
      },
    ],
    decodeRequestEvents: false,
  });
  const client = new RpcV2CborCorpusTestsClient({ ...clientParams, requestHandler: handler });
  const initialRequestParams: any = {};
  const command = new EventStreamResponseCommand(initialRequestParams);
  let output: any;
  let thrown: any;
  const received: any[] = [];
  try {
    output = await client.send(command);
    for await (const event of output.events) { received.push(event); }
  }
   catch (err) {
    thrown = err;
  }
  if (thrown) { throw thrown; }
  const expectedEvents: any[] = [
    {
      listEvent: {
        strings: [
          "first",
          "second",
        ],
        integers: [
          1,
          2,
          3,
        ],
        timestamps: [
          new Date(1609502096 * 1000),
          new Date(1609588496 * 1000),
        ],
      },
    },
  ];
  expect(received).toEqual(expectedEvents);
});

/**
 * EventStreamResponseOutput has no members besides the event stream,
 * so there are no non-stream members to serialize. This case pins the
 * reading under which an initial-response event is sent anyway and its
 * payload is the serialization of that empty set of members, an empty
 * CBOR map, carrying an application/cbor :content-type. The competing
 * reading, under which no initial response exists to be sent, is
 * unresolved against it; see the file header. Deserializes an event
 * whose payload carries maps of scalars as CBOR maps with text string
 * keys.
 */
it("RpcV2CborEventStreamResponseMap:EventStream", async () => {
  const handler = new EventStreamTestHandler({
    statusCode: 200,
    headers: {},
    messages: [
      {
        headers: {
          ":event-type": { type: "string", value: "initial-response" },
          ":content-type": { type: "string", value: "application/cbor" },
          ":message-type": { type: "string", value: "event" },
        },
        body: "oA==",
        bodyMediaType: "application/cbor",
      },
      {
        headers: {
          ":event-type": { type: "string", value: "mapEvent" },
          ":content-type": { type: "string", value: "application/cbor" },
          ":message-type": { type: "string", value: "event" },
        },
        body: "o2dzdHJpbmdzomVhbHBoYWVmaXJzdGRiZXRhZnNlY29uZGhpbnRlZ2Vyc6Jjb25lAWN0d28CanRpbWVzdGFtcHOiZXN0YXJ0wRpf7w2QY2VuZMEaX/BfEA==",
        bodyMediaType: "application/cbor",
      },
    ],
    decodeRequestEvents: false,
  });
  const client = new RpcV2CborCorpusTestsClient({ ...clientParams, requestHandler: handler });
  const initialRequestParams: any = {};
  const command = new EventStreamResponseCommand(initialRequestParams);
  let output: any;
  let thrown: any;
  const received: any[] = [];
  try {
    output = await client.send(command);
    for await (const event of output.events) { received.push(event); }
  }
   catch (err) {
    thrown = err;
  }
  if (thrown) { throw thrown; }
  const expectedEvents: any[] = [
    {
      mapEvent: {
        strings: {
          alpha: "first",
          beta: "second",
        },
        integers: {
          one: 1,
          two: 2,
        },
        timestamps: {
          start: new Date(1609502096 * 1000),
          end: new Date(1609588496 * 1000),
        },
      },
    },
  ];
  expect(received).toEqual(expectedEvents);
});

/**
 * EventStreamResponseOutput has no members besides the event stream,
 * so there are no non-stream members to serialize. This case pins the
 * reading under which an initial-response event is sent anyway and its
 * payload is the serialization of that empty set of members, an empty
 * CBOR map, carrying an application/cbor :content-type. The competing
 * reading, under which no initial response exists to be sent, is
 * unresolved against it; see the file header. Deserializes an event
 * whose payload nests a structure, which is a CBOR map keyed by member
 * name like any other.
 */
it("RpcV2CborEventStreamResponseStruct:EventStream", async () => {
  const handler = new EventStreamTestHandler({
    statusCode: 200,
    headers: {},
    messages: [
      {
        headers: {
          ":event-type": { type: "string", value: "initial-response" },
          ":content-type": { type: "string", value: "application/cbor" },
          ":message-type": { type: "string", value: "event" },
        },
        body: "oA==",
        bodyMediaType: "application/cbor",
      },
      {
        headers: {
          ":event-type": { type: "string", value: "structEvent" },
          ":content-type": { type: "string", value: "application/cbor" },
          ":message-type": { type: "string", value: "event" },
        },
        body: "oWV2YWx1ZaNsc3RyaW5nTWVtYmVybG5lc3RlZFN0cmluZ21pbnRlZ2VyTWVtYmVyGDdtYm9vbGVhbk1lbWJlcvU=",
        bodyMediaType: "application/cbor",
      },
    ],
    decodeRequestEvents: false,
  });
  const client = new RpcV2CborCorpusTestsClient({ ...clientParams, requestHandler: handler });
  const initialRequestParams: any = {};
  const command = new EventStreamResponseCommand(initialRequestParams);
  let output: any;
  let thrown: any;
  const received: any[] = [];
  try {
    output = await client.send(command);
    for await (const event of output.events) { received.push(event); }
  }
   catch (err) {
    thrown = err;
  }
  if (thrown) { throw thrown; }
  const expectedEvents: any[] = [
    {
      structEvent: {
        value: {
          stringMember: "nestedString",
          integerMember: 55,
          booleanMember: true,
        },
      },
    },
  ];
  expect(received).toEqual(expectedEvents);
});

/**
 * EventStreamResponseOutput has no members besides the event stream,
 * so there are no non-stream members to serialize. This case pins the
 * reading under which an initial-response event is sent anyway and its
 * payload is the serialization of that empty set of members, an empty
 * CBOR map, carrying an application/cbor :content-type. The competing
 * reading, under which no initial response exists to be sent, is
 * unresolved against it; see the file header. Deserializes an event
 * whose payload nests a union, serialized as a CBOR map with exactly
 * one member set.
 */
it("RpcV2CborEventStreamResponseUnion:EventStream", async () => {
  const handler = new EventStreamTestHandler({
    statusCode: 200,
    headers: {},
    messages: [
      {
        headers: {
          ":event-type": { type: "string", value: "initial-response" },
          ":content-type": { type: "string", value: "application/cbor" },
          ":message-type": { type: "string", value: "event" },
        },
        body: "oA==",
        bodyMediaType: "application/cbor",
      },
      {
        headers: {
          ":event-type": { type: "string", value: "unionEvent" },
          ":content-type": { type: "string", value: "application/cbor" },
          ":message-type": { type: "string", value: "event" },
        },
        body: "oWV2YWx1ZaFrc3RyaW5nVmFsdWVrdW5pb24gZXZlbnQ=",
        bodyMediaType: "application/cbor",
      },
    ],
    decodeRequestEvents: false,
  });
  const client = new RpcV2CborCorpusTestsClient({ ...clientParams, requestHandler: handler });
  const initialRequestParams: any = {};
  const command = new EventStreamResponseCommand(initialRequestParams);
  let output: any;
  let thrown: any;
  const received: any[] = [];
  try {
    output = await client.send(command);
    for await (const event of output.events) { received.push(event); }
  }
   catch (err) {
    thrown = err;
  }
  if (thrown) { throw thrown; }
  const expectedEvents: any[] = [
    {
      unionEvent: {
        value: {
          stringValue: "union event",
        },
      },
    },
  ];
  expect(received).toEqual(expectedEvents);
});

/**
 * EventStreamResponseOutput has no members besides the event stream,
 * so there are no non-stream members to serialize. This case pins the
 * reading under which an initial-response event is sent anyway and its
 * payload is the serialization of that empty set of members, an empty
 * CBOR map, carrying an application/cbor :content-type. The competing
 * reading, under which no initial response exists to be sent, is
 * unresolved against it; see the file header. Dispatches a sequence of
 * events to the correct union variants. The heartbeat event models an
 * empty structure, so it carries no payload.
 */
it("RpcV2CborEventStreamResponseMultipleEvents:EventStream", async () => {
  const handler = new EventStreamTestHandler({
    statusCode: 200,
    headers: {},
    messages: [
      {
        headers: {
          ":event-type": { type: "string", value: "initial-response" },
          ":content-type": { type: "string", value: "application/cbor" },
          ":message-type": { type: "string", value: "event" },
        },
        body: "oA==",
        bodyMediaType: "application/cbor",
      },
      {
        headers: {
          ":event-type": { type: "string", value: "scalarsEvent" },
          ":content-type": { type: "string", value: "application/cbor" },
          ":message-type": { type: "string", value: "event" },
        },
        body: "rG1ib29sZWFuTWVtYmVy9WpieXRlTWVtYmVyB2tzaG9ydE1lbWJlchkBLG1pbnRlZ2VyTWVtYmVyC2psb25nTWVtYmVyGwAAAAHc1lABa2Zsb2F0TWVtYmVy+kBQAABsZG91YmxlTWVtYmVy+kCYAABsc3RyaW5nTWVtYmVybWZpcnN0IG1lc3NhZ2VqYmxvYk1lbWJlckNiYXJvdGltZXN0YW1wTWVtYmVywRpf8F8QanN0cmluZ0VudW1jQmFyZ2ludEVudW0C",
        bodyMediaType: "application/cbor",
      },
      {
        headers: {
          ":event-type": { type: "string", value: "heartbeatEvent" },
          ":message-type": { type: "string", value: "event" },
        },
        body: "",
      },
      {
        headers: {
          ":event-type": { type: "string", value: "listEvent" },
          ":content-type": { type: "string", value: "application/cbor" },
          ":message-type": { type: "string", value: "event" },
        },
        body: "o2dzdHJpbmdzgmV0aGlyZGZmb3VydGhoaW50ZWdlcnOCBAVqdGltZXN0YW1wc4LBGl/xsJDBGl/zAhA=",
        bodyMediaType: "application/cbor",
      },
    ],
    decodeRequestEvents: false,
  });
  const client = new RpcV2CborCorpusTestsClient({ ...clientParams, requestHandler: handler });
  const initialRequestParams: any = {};
  const command = new EventStreamResponseCommand(initialRequestParams);
  let output: any;
  let thrown: any;
  const received: any[] = [];
  try {
    output = await client.send(command);
    for await (const event of output.events) { received.push(event); }
  }
   catch (err) {
    thrown = err;
  }
  if (thrown) { throw thrown; }
  const expectedEvents: any[] = [
    {
      scalarsEvent: {
        booleanMember: true,
        byteMember: 7,
        shortMember: 300,
        integerMember: 11,
        longMember: 8000000001,
        floatMember: 3.25,
        doubleMember: 4.75,
        stringMember: "first message",
        blobMember: Uint8Array.from("bar", (c) => c.charCodeAt(0)),
        timestampMember: new Date(1609588496 * 1000),
        stringEnum: "Bar",
        intEnum: 2,
      },
    },
    {
      heartbeatEvent: {
      },
    },
    {
      listEvent: {
        strings: [
          "third",
          "fourth",
        ],
        integers: [
          4,
          5,
        ],
        timestamps: [
          new Date(1609674896 * 1000),
          new Date(1609761296 * 1000),
        ],
      },
    },
  ];
  expect(received).toEqual(expectedEvents);
});

/**
 * A buffered request that expects a streaming response sets Accept
 * to the event stream media type while its own Content-Type stays
 * application/cbor. Content-Length is permitted here, and indeed
 * expected, because the request itself is buffered. The response
 * envelope carries the event stream media type as its Content-Type,
 * and the stream's own frames are covered elsewhere.
 */
it("RpcV2CborEventStreamResponseEnvelope:EventStream", async () => {
  const handler = new EventStreamTestHandler({
    statusCode: 200,
    headers: {"content-type":"application/vnd.amazon.eventstream","smithy-protocol":"rpc-v2-cbor"},
    decodeRequestEvents: false,
  });
  const client = new RpcV2CborCorpusTestsClient({ ...clientParams, requestHandler: handler });
  const initialRequestParams: any = {};
  const command = new EventStreamResponseCommand(initialRequestParams);
  let output: any;
  let thrown: any;
  const received: any[] = [];
  try {
    output = await client.send(command);
    for await (const event of output.events) { received.push(event); }
  }
   catch (err) {
    thrown = err;
  }
  if (thrown) { throw thrown; }
  const expectedEvents: any[] = [
  ];
  expect(received).toEqual(expectedEvents);
  assertInitialHttpRequest(handler.request, {"method":"POST","uri":"/service/RpcV2CborCorpusTests/operation/EventStreamResponse","headers":{"smithy-protocol":"rpc-v2-cbor","Content-Type":"application/cbor","Accept":"application/vnd.amazon.eventstream"},"forbidHeaders":["X-Amz-Target","X-Amzn-Target"]});
});

/**
 * EventStreamResponseOutput has no members besides the event stream,
 * so there are no non-stream members to serialize. This case pins the
 * reading under which an initial-response event is sent anyway and its
 * payload is the serialization of that empty set of members, an empty
 * CBOR map, carrying an application/cbor :content-type. The competing
 * reading, under which no initial response exists to be sent, is
 * unresolved against it; see the file header. An event payload keeps
 * arbitrary precision the way a buffered body does: a bigInteger is
 * CBOR tag 2 or tag 3 over a byte string holding the big-endian
 * magnitude, and a bigDecimal is tag 4 over an [exponent, mantissa]
 * pair whose mantissa here itself needs tag 2. Unlike the
 * quoted-string rule of the JSON-based protocols, the tags are fixed
 * normatively by this protocol's shape serialization table, so a bare
 * integer or a float in place of either tag is a conformance failure:
 * it routes the value through a double and loses precision. The
 * [exponent, mantissa] pair is not scale-canonical, so compare the
 * numeric value rather than the pair.
 */
it("RpcV2CborEventStreamResponseArbitraryPrecision:EventStream", async () => {
  const handler = new EventStreamTestHandler({
    statusCode: 200,
    headers: {},
    messages: [
      {
        headers: {
          ":event-type": { type: "string", value: "initial-response" },
          ":content-type": { type: "string", value: "application/cbor" },
          ":message-type": { type: "string", value: "event" },
        },
        body: "oA==",
        bodyMediaType: "application/cbor",
      },
      {
        headers: {
          ":event-type": { type: "string", value: "scalarsEvent" },
          ":content-type": { type: "string", value: "application/cbor" },
          ":message-type": { type: "string", value: "event" },
        },
        body: "onBiaWdJbnRlZ2VyTWVtYmVywlEDoMkgdcDb87isvF+Wzj8K0nBiaWdEZWNpbWFsTWVtYmVyxII4JsJRCTt4vIi+kNk6woLlCuVp/WU=",
        bodyMediaType: "application/cbor",
      },
    ],
    decodeRequestEvents: false,
  });
  const client = new RpcV2CborCorpusTestsClient({ ...clientParams, requestHandler: handler });
  const initialRequestParams: any = {};
  const command = new EventStreamResponseCommand(initialRequestParams);
  let output: any;
  let thrown: any;
  const received: any[] = [];
  try {
    output = await client.send(command);
    for await (const event of output.events) { received.push(event); }
  }
   catch (err) {
    thrown = err;
  }
  if (thrown) { throw thrown; }
  const expectedEvents: any[] = [
    {
      scalarsEvent: {
        bigIntegerMember: BigInt("1234567890123456789012345678901234567890"),
        bigDecimalMember: nv("3.141592653589793238462643383279502884197"),
      },
    },
  ];
  expect(received).toEqual(expectedEvents);
});

/**
 * EventStreamResponseBlobPayloadOutput has no members besides the
 * event stream, so there are no non-stream members to serialize. This
 * case pins the reading under which an initial-response event is sent
 * anyway and its payload is the serialization of that empty set of
 * members, an empty CBOR map, carrying an application/cbor
 * :content-type. The competing reading, under which no initial
 * response exists to be sent, is unresolved against it; see the file
 * header. A blob @eventPayload is written as the raw message payload,
 * neither CBOR nor base64, and takes the application/octet-stream
 * content type. The modeled @eventHeader member is carried as a
 * message header and does not appear in the payload.
 */
it("RpcV2CborEventStreamResponseBlobPayload:EventStream", async () => {
  const handler = new EventStreamTestHandler({
    statusCode: 200,
    headers: {},
    messages: [
      {
        headers: {
          ":event-type": { type: "string", value: "initial-response" },
          ":content-type": { type: "string", value: "application/cbor" },
          ":message-type": { type: "string", value: "event" },
        },
        body: "oA==",
        bodyMediaType: "application/cbor",
      },
      {
        headers: {
          ":event-type": { type: "string", value: "blobEvent" },
          ":content-type": { type: "string", value: "application/octet-stream" },
          ":message-type": { type: "string", value: "event" },
          "contentType": { type: "string", value: "text/csv" },
        },
        body: "cm93MSxyb3cy",
        bodyMediaType: "application/octet-stream",
      },
    ],
    decodeRequestEvents: false,
  });
  const client = new RpcV2CborCorpusTestsClient({ ...clientParams, requestHandler: handler });
  const initialRequestParams: any = {};
  const command = new EventStreamResponseBlobPayloadCommand(initialRequestParams);
  let output: any;
  let thrown: any;
  const received: any[] = [];
  try {
    output = await client.send(command);
    for await (const event of output.events) { received.push(event); }
  }
   catch (err) {
    thrown = err;
  }
  if (thrown) { throw thrown; }
  const expectedEvents: any[] = [
    {
      blobEvent: {
        contentType: "text/csv",
        data: Uint8Array.from("row1,row2", (c) => c.charCodeAt(0)),
      },
    },
  ];
  expect(received).toEqual(expectedEvents);
});

/**
 * EventStreamResponseHeadersOutput has no members besides the event
 * stream, so there are no non-stream members to serialize. This case
 * pins the reading under which an initial-response event is sent
 * anyway and its payload is the serialization of that empty set of
 * members, an empty CBOR map, carrying an application/cbor
 * :content-type. The competing reading, under which no initial
 * response exists to be sent, is unresolved against it; see the file
 * header. Each @eventHeader member is carried as a typed event stream
 * message header rather than in the payload, so the event stream
 * framing fixes their encoding and this protocol does not. A string
 * @eventPayload is written as raw text and takes the text/plain
 * content type.
 */
it("RpcV2CborEventStreamResponseHeaders:EventStream", async () => {
  const handler = new EventStreamTestHandler({
    statusCode: 200,
    headers: {},
    messages: [
      {
        headers: {
          ":event-type": { type: "string", value: "initial-response" },
          ":content-type": { type: "string", value: "application/cbor" },
          ":message-type": { type: "string", value: "event" },
        },
        body: "oA==",
        bodyMediaType: "application/cbor",
      },
      {
        headers: {
          "blobHeader": { type: "binary", value: "aGVhZGVy" },
          "integerHeader": { type: "integer", value: 1234 },
          "booleanHeader": { type: "boolean", value: true },
          "byteHeader": { type: "byte", value: 9 },
          "shortHeader": { type: "short", value: 512 },
          "timestampHeader": { type: "timestamp", value: 1609502096000 },
          ":event-type": { type: "string", value: "headerEvent" },
          ":content-type": { type: "string", value: "text/plain" },
          ":message-type": { type: "string", value: "event" },
          "longHeader": { type: "long", value: 9000000000 },
          "stringHeader": { type: "string", value: "headerString" },
        },
        body: "ZXZlbnQgcGF5bG9hZCB0ZXh0",
        bodyMediaType: "text/plain",
      },
    ],
    decodeRequestEvents: false,
  });
  const client = new RpcV2CborCorpusTestsClient({ ...clientParams, requestHandler: handler });
  const initialRequestParams: any = {};
  const command = new EventStreamResponseHeadersCommand(initialRequestParams);
  let output: any;
  let thrown: any;
  const received: any[] = [];
  try {
    output = await client.send(command);
    for await (const event of output.events) { received.push(event); }
  }
   catch (err) {
    thrown = err;
  }
  if (thrown) { throw thrown; }
  const expectedEvents: any[] = [
    {
      headerEvent: {
        stringHeader: "headerString",
        integerHeader: 1234,
        booleanHeader: true,
        byteHeader: 9,
        shortHeader: 512,
        longHeader: BigInt("9000000000"),
        timestampHeader: new Date(1609502096 * 1000),
        blobHeader: Uint8Array.from("header", (c) => c.charCodeAt(0)),
        body: "event payload text",
      },
    },
  ];
  expect(received).toEqual(expectedEvents);
});

/**
 * EventStreamResponseStructPayloadOutput has no members besides the
 * event stream, so there are no non-stream members to serialize. This
 * case pins the reading under which an initial-response event is sent
 * anyway and its payload is the serialization of that empty set of
 * members, an empty CBOR map, carrying an application/cbor
 * :content-type. The competing reading, under which no initial
 * response exists to be sent, is unresolved against it; see the file
 * header. A structure @eventPayload is written as the CBOR message
 * payload and takes the application/cbor content type. The modeled
 * @eventHeader member is carried as a message header and does not
 * appear in the payload.
 */
it("RpcV2CborEventStreamResponseStructPayload:EventStream", async () => {
  const handler = new EventStreamTestHandler({
    statusCode: 200,
    headers: {},
    messages: [
      {
        headers: {
          ":event-type": { type: "string", value: "initial-response" },
          ":content-type": { type: "string", value: "application/cbor" },
          ":message-type": { type: "string", value: "event" },
        },
        body: "oA==",
        bodyMediaType: "application/cbor",
      },
      {
        headers: {
          ":event-type": { type: "string", value: "structPayloadEvent" },
          ":content-type": { type: "string", value: "application/cbor" },
          ":message-type": { type: "string", value: "event" },
          "contentType": { type: "string", value: "custom-metadata" },
        },
        body: "o2xzdHJpbmdNZW1iZXJtcGF5bG9hZFN0cmluZ21pbnRlZ2VyTWVtYmVyFW1ib29sZWFuTWVtYmVy9A==",
        bodyMediaType: "application/cbor",
      },
    ],
    decodeRequestEvents: false,
  });
  const client = new RpcV2CborCorpusTestsClient({ ...clientParams, requestHandler: handler });
  const initialRequestParams: any = {};
  const command = new EventStreamResponseStructPayloadCommand(initialRequestParams);
  let output: any;
  let thrown: any;
  const received: any[] = [];
  try {
    output = await client.send(command);
    for await (const event of output.events) { received.push(event); }
  }
   catch (err) {
    thrown = err;
  }
  if (thrown) { throw thrown; }
  const expectedEvents: any[] = [
    {
      structPayloadEvent: {
        contentType: "custom-metadata",
        payload: {
          stringMember: "payloadString",
          integerMember: 21,
          booleanMember: false,
        },
      },
    },
  ];
  expect(received).toEqual(expectedEvents);
});

/**
 * EventStreamResponseUnionPayloadOutput has no members besides the
 * event stream, so there are no non-stream members to serialize. This
 * case pins the reading under which an initial-response event is sent
 * anyway and its payload is the serialization of that empty set of
 * members, an empty CBOR map, carrying an application/cbor
 * :content-type. The competing reading, under which no initial
 * response exists to be sent, is unresolved against it; see the file
 * header. A union @eventPayload is written as the CBOR message payload
 * and takes the application/cbor content type. The modeled
 * @eventHeader member is carried as a message header and does not
 * appear in the payload.
 */
it("RpcV2CborEventStreamResponseUnionPayload:EventStream", async () => {
  const handler = new EventStreamTestHandler({
    statusCode: 200,
    headers: {},
    messages: [
      {
        headers: {
          ":event-type": { type: "string", value: "initial-response" },
          ":content-type": { type: "string", value: "application/cbor" },
          ":message-type": { type: "string", value: "event" },
        },
        body: "oA==",
        bodyMediaType: "application/cbor",
      },
      {
        headers: {
          ":event-type": { type: "string", value: "unionPayloadEvent" },
          ":content-type": { type: "string", value: "application/cbor" },
          ":message-type": { type: "string", value: "event" },
          "contentType": { type: "string", value: "custom-metadata" },
        },
        body: "oWtzdHJpbmdWYWx1ZWxwYXlsb2FkVW5pb24=",
        bodyMediaType: "application/cbor",
      },
    ],
    decodeRequestEvents: false,
  });
  const client = new RpcV2CborCorpusTestsClient({ ...clientParams, requestHandler: handler });
  const initialRequestParams: any = {};
  const command = new EventStreamResponseUnionPayloadCommand(initialRequestParams);
  let output: any;
  let thrown: any;
  const received: any[] = [];
  try {
    output = await client.send(command);
    for await (const event of output.events) { received.push(event); }
  }
   catch (err) {
    thrown = err;
  }
  if (thrown) { throw thrown; }
  const expectedEvents: any[] = [
    {
      unionPayloadEvent: {
        contentType: "custom-metadata",
        payload: {
          stringValue: "payloadUnion",
        },
      },
    },
  ];
  expect(received).toEqual(expectedEvents);
});
