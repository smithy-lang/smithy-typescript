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
