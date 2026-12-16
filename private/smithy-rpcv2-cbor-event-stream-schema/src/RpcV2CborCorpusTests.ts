// smithy-typescript generated code
import { createAggregatedClient } from "@smithy/core/client";
import type { HttpHandlerOptions as __HttpHandlerOptions, MetricsRecorder as __MetricsRecorder } from "@smithy/types";

import {
  type EventStreamDuplexCommandInput,
  type EventStreamDuplexCommandOutput,
  EventStreamDuplexCommand,
} from "./commands/EventStreamDuplexCommand";
import {
  type EventStreamErrorCommandInput,
  type EventStreamErrorCommandOutput,
  EventStreamErrorCommand,
} from "./commands/EventStreamErrorCommand";
import {
  type EventStreamInitialRequestCommandInput,
  type EventStreamInitialRequestCommandOutput,
  EventStreamInitialRequestCommand,
} from "./commands/EventStreamInitialRequestCommand";
import {
  type EventStreamInitialResponseCommandInput,
  type EventStreamInitialResponseCommandOutput,
  EventStreamInitialResponseCommand,
} from "./commands/EventStreamInitialResponseCommand";
import {
  type EventStreamRequestCommandInput,
  type EventStreamRequestCommandOutput,
  EventStreamRequestCommand,
} from "./commands/EventStreamRequestCommand";
import {
  type EventStreamResponseBlobPayloadCommandInput,
  type EventStreamResponseBlobPayloadCommandOutput,
  EventStreamResponseBlobPayloadCommand,
} from "./commands/EventStreamResponseBlobPayloadCommand";
import {
  type EventStreamResponseCommandInput,
  type EventStreamResponseCommandOutput,
  EventStreamResponseCommand,
} from "./commands/EventStreamResponseCommand";
import {
  type EventStreamResponseHeadersCommandInput,
  type EventStreamResponseHeadersCommandOutput,
  EventStreamResponseHeadersCommand,
} from "./commands/EventStreamResponseHeadersCommand";
import {
  type EventStreamResponseImplicitPayloadCommandInput,
  type EventStreamResponseImplicitPayloadCommandOutput,
  EventStreamResponseImplicitPayloadCommand,
} from "./commands/EventStreamResponseImplicitPayloadCommand";
import {
  type EventStreamResponseStructPayloadCommandInput,
  type EventStreamResponseStructPayloadCommandOutput,
  EventStreamResponseStructPayloadCommand,
} from "./commands/EventStreamResponseStructPayloadCommand";
import {
  type EventStreamResponseUnionPayloadCommandInput,
  type EventStreamResponseUnionPayloadCommandOutput,
  EventStreamResponseUnionPayloadCommand,
} from "./commands/EventStreamResponseUnionPayloadCommand";
import { RpcV2CborCorpusTestsClient } from "./RpcV2CborCorpusTestsClient";

const commands = {
  EventStreamDuplexCommand,
  EventStreamErrorCommand,
  EventStreamInitialRequestCommand,
  EventStreamInitialResponseCommand,
  EventStreamRequestCommand,
  EventStreamResponseCommand,
  EventStreamResponseBlobPayloadCommand,
  EventStreamResponseHeadersCommand,
  EventStreamResponseImplicitPayloadCommand,
  EventStreamResponseStructPayloadCommand,
  EventStreamResponseUnionPayloadCommand,
};

/**
 * @public
 */
export interface RpcV2CborCorpusTestsRequestOptions extends __HttpHandlerOptions {
  metricsRecorder?: __MetricsRecorder<unknown>;
}

export interface RpcV2CborCorpusTests {
  /**
   * @see {@link EventStreamDuplexCommand}
   */
  eventStreamDuplex(): Promise<EventStreamDuplexCommandOutput>;
  eventStreamDuplex(
    args: EventStreamDuplexCommandInput,
    options?: RpcV2CborCorpusTestsRequestOptions
  ): Promise<EventStreamDuplexCommandOutput>;
  eventStreamDuplex(
    args: EventStreamDuplexCommandInput,
    cb: (err: any, data?: EventStreamDuplexCommandOutput) => void
  ): void;
  eventStreamDuplex(
    args: EventStreamDuplexCommandInput,
    options: RpcV2CborCorpusTestsRequestOptions,
    cb: (err: any, data?: EventStreamDuplexCommandOutput) => void
  ): void;

  /**
   * @see {@link EventStreamErrorCommand}
   */
  eventStreamError(): Promise<EventStreamErrorCommandOutput>;
  eventStreamError(
    args: EventStreamErrorCommandInput,
    options?: RpcV2CborCorpusTestsRequestOptions
  ): Promise<EventStreamErrorCommandOutput>;
  eventStreamError(
    args: EventStreamErrorCommandInput,
    cb: (err: any, data?: EventStreamErrorCommandOutput) => void
  ): void;
  eventStreamError(
    args: EventStreamErrorCommandInput,
    options: RpcV2CborCorpusTestsRequestOptions,
    cb: (err: any, data?: EventStreamErrorCommandOutput) => void
  ): void;

  /**
   * @see {@link EventStreamInitialRequestCommand}
   */
  eventStreamInitialRequest(): Promise<EventStreamInitialRequestCommandOutput>;
  eventStreamInitialRequest(
    args: EventStreamInitialRequestCommandInput,
    options?: RpcV2CborCorpusTestsRequestOptions
  ): Promise<EventStreamInitialRequestCommandOutput>;
  eventStreamInitialRequest(
    args: EventStreamInitialRequestCommandInput,
    cb: (err: any, data?: EventStreamInitialRequestCommandOutput) => void
  ): void;
  eventStreamInitialRequest(
    args: EventStreamInitialRequestCommandInput,
    options: RpcV2CborCorpusTestsRequestOptions,
    cb: (err: any, data?: EventStreamInitialRequestCommandOutput) => void
  ): void;

  /**
   * @see {@link EventStreamInitialResponseCommand}
   */
  eventStreamInitialResponse(): Promise<EventStreamInitialResponseCommandOutput>;
  eventStreamInitialResponse(
    args: EventStreamInitialResponseCommandInput,
    options?: RpcV2CborCorpusTestsRequestOptions
  ): Promise<EventStreamInitialResponseCommandOutput>;
  eventStreamInitialResponse(
    args: EventStreamInitialResponseCommandInput,
    cb: (err: any, data?: EventStreamInitialResponseCommandOutput) => void
  ): void;
  eventStreamInitialResponse(
    args: EventStreamInitialResponseCommandInput,
    options: RpcV2CborCorpusTestsRequestOptions,
    cb: (err: any, data?: EventStreamInitialResponseCommandOutput) => void
  ): void;

  /**
   * @see {@link EventStreamRequestCommand}
   */
  eventStreamRequest(
    args: EventStreamRequestCommandInput,
    options?: RpcV2CborCorpusTestsRequestOptions
  ): Promise<EventStreamRequestCommandOutput>;
  eventStreamRequest(
    args: EventStreamRequestCommandInput,
    cb: (err: any, data?: EventStreamRequestCommandOutput) => void
  ): void;
  eventStreamRequest(
    args: EventStreamRequestCommandInput,
    options: RpcV2CborCorpusTestsRequestOptions,
    cb: (err: any, data?: EventStreamRequestCommandOutput) => void
  ): void;

  /**
   * @see {@link EventStreamResponseCommand}
   */
  eventStreamResponse(): Promise<EventStreamResponseCommandOutput>;
  eventStreamResponse(
    args: EventStreamResponseCommandInput,
    options?: RpcV2CborCorpusTestsRequestOptions
  ): Promise<EventStreamResponseCommandOutput>;
  eventStreamResponse(
    args: EventStreamResponseCommandInput,
    cb: (err: any, data?: EventStreamResponseCommandOutput) => void
  ): void;
  eventStreamResponse(
    args: EventStreamResponseCommandInput,
    options: RpcV2CborCorpusTestsRequestOptions,
    cb: (err: any, data?: EventStreamResponseCommandOutput) => void
  ): void;

  /**
   * @see {@link EventStreamResponseBlobPayloadCommand}
   */
  eventStreamResponseBlobPayload(): Promise<EventStreamResponseBlobPayloadCommandOutput>;
  eventStreamResponseBlobPayload(
    args: EventStreamResponseBlobPayloadCommandInput,
    options?: RpcV2CborCorpusTestsRequestOptions
  ): Promise<EventStreamResponseBlobPayloadCommandOutput>;
  eventStreamResponseBlobPayload(
    args: EventStreamResponseBlobPayloadCommandInput,
    cb: (err: any, data?: EventStreamResponseBlobPayloadCommandOutput) => void
  ): void;
  eventStreamResponseBlobPayload(
    args: EventStreamResponseBlobPayloadCommandInput,
    options: RpcV2CborCorpusTestsRequestOptions,
    cb: (err: any, data?: EventStreamResponseBlobPayloadCommandOutput) => void
  ): void;

  /**
   * @see {@link EventStreamResponseHeadersCommand}
   */
  eventStreamResponseHeaders(): Promise<EventStreamResponseHeadersCommandOutput>;
  eventStreamResponseHeaders(
    args: EventStreamResponseHeadersCommandInput,
    options?: RpcV2CborCorpusTestsRequestOptions
  ): Promise<EventStreamResponseHeadersCommandOutput>;
  eventStreamResponseHeaders(
    args: EventStreamResponseHeadersCommandInput,
    cb: (err: any, data?: EventStreamResponseHeadersCommandOutput) => void
  ): void;
  eventStreamResponseHeaders(
    args: EventStreamResponseHeadersCommandInput,
    options: RpcV2CborCorpusTestsRequestOptions,
    cb: (err: any, data?: EventStreamResponseHeadersCommandOutput) => void
  ): void;

  /**
   * @see {@link EventStreamResponseImplicitPayloadCommand}
   */
  eventStreamResponseImplicitPayload(): Promise<EventStreamResponseImplicitPayloadCommandOutput>;
  eventStreamResponseImplicitPayload(
    args: EventStreamResponseImplicitPayloadCommandInput,
    options?: RpcV2CborCorpusTestsRequestOptions
  ): Promise<EventStreamResponseImplicitPayloadCommandOutput>;
  eventStreamResponseImplicitPayload(
    args: EventStreamResponseImplicitPayloadCommandInput,
    cb: (err: any, data?: EventStreamResponseImplicitPayloadCommandOutput) => void
  ): void;
  eventStreamResponseImplicitPayload(
    args: EventStreamResponseImplicitPayloadCommandInput,
    options: RpcV2CborCorpusTestsRequestOptions,
    cb: (err: any, data?: EventStreamResponseImplicitPayloadCommandOutput) => void
  ): void;

  /**
   * @see {@link EventStreamResponseStructPayloadCommand}
   */
  eventStreamResponseStructPayload(): Promise<EventStreamResponseStructPayloadCommandOutput>;
  eventStreamResponseStructPayload(
    args: EventStreamResponseStructPayloadCommandInput,
    options?: RpcV2CborCorpusTestsRequestOptions
  ): Promise<EventStreamResponseStructPayloadCommandOutput>;
  eventStreamResponseStructPayload(
    args: EventStreamResponseStructPayloadCommandInput,
    cb: (err: any, data?: EventStreamResponseStructPayloadCommandOutput) => void
  ): void;
  eventStreamResponseStructPayload(
    args: EventStreamResponseStructPayloadCommandInput,
    options: RpcV2CborCorpusTestsRequestOptions,
    cb: (err: any, data?: EventStreamResponseStructPayloadCommandOutput) => void
  ): void;

  /**
   * @see {@link EventStreamResponseUnionPayloadCommand}
   */
  eventStreamResponseUnionPayload(): Promise<EventStreamResponseUnionPayloadCommandOutput>;
  eventStreamResponseUnionPayload(
    args: EventStreamResponseUnionPayloadCommandInput,
    options?: RpcV2CborCorpusTestsRequestOptions
  ): Promise<EventStreamResponseUnionPayloadCommandOutput>;
  eventStreamResponseUnionPayload(
    args: EventStreamResponseUnionPayloadCommandInput,
    cb: (err: any, data?: EventStreamResponseUnionPayloadCommandOutput) => void
  ): void;
  eventStreamResponseUnionPayload(
    args: EventStreamResponseUnionPayloadCommandInput,
    options: RpcV2CborCorpusTestsRequestOptions,
    cb: (err: any, data?: EventStreamResponseUnionPayloadCommandOutput) => void
  ): void;
}

/**
 * @public
 */
export class RpcV2CborCorpusTests extends RpcV2CborCorpusTestsClient implements RpcV2CborCorpusTests {}
createAggregatedClient(commands, RpcV2CborCorpusTests);
