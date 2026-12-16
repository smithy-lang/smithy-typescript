// smithy-typescript generated code
import { SnapshotRunner } from "@smithy/snapshot-testing";
import { join } from "node:path";
import { describe, expect, test as it, vi } from "vitest";

import {
  EventStreamDuplex$,
  EventStreamDuplexCommand,
  EventStreamError$,
  EventStreamErrorCommand,
  EventStreamInitialRequest$,
  EventStreamInitialRequestCommand,
  EventStreamInitialResponse$,
  EventStreamInitialResponseCommand,
  EventStreamRequest$,
  EventStreamRequestCommand,
  EventStreamResponse$,
  EventStreamResponseBlobPayload$,
  EventStreamResponseBlobPayloadCommand,
  EventStreamResponseCommand,
  EventStreamResponseHeaders$,
  EventStreamResponseHeadersCommand,
  EventStreamResponseImplicitPayload$,
  EventStreamResponseImplicitPayloadCommand,
  EventStreamResponseStructPayload$,
  EventStreamResponseStructPayloadCommand,
  EventStreamResponseUnionPayload$,
  EventStreamResponseUnionPayloadCommand,
  RpcV2CborCorpusTestsClient,
  StreamError$,
} from "../src";

vi.setSystemTime(new Date(946702799999));
const Client = RpcV2CborCorpusTestsClient;

const mode = (process.env.SNAPSHOT_MODE as "write" | "compare") ?? "write";

describe("RpcV2CborCorpusTestsClient" + ` (${mode})`, () => {
  const runner = new SnapshotRunner({
    snapshotDirPath: join(__dirname, "snapshots"),
    Client,
    mode,
    testCase(caseName: string, run: () => Promise<void>) {
      it(caseName, run);
    },
    assertions(caseName: string, expected: string, actual: string): Promise<void> {
      expect(actual).toEqual(expected);
      return Promise.resolve();
    },
    schemas: new Map<any, any>([
      [EventStreamDuplex$, EventStreamDuplexCommand],
      [EventStreamError$, EventStreamErrorCommand],
      [EventStreamInitialRequest$, EventStreamInitialRequestCommand],
      [EventStreamInitialResponse$, EventStreamInitialResponseCommand],
      [EventStreamRequest$, EventStreamRequestCommand],
      [EventStreamResponse$, EventStreamResponseCommand],
      [EventStreamResponseBlobPayload$, EventStreamResponseBlobPayloadCommand],
      [EventStreamResponseHeaders$, EventStreamResponseHeadersCommand],
      [EventStreamResponseImplicitPayload$, EventStreamResponseImplicitPayloadCommand],
      [EventStreamResponseStructPayload$, EventStreamResponseStructPayloadCommand],
      [EventStreamResponseUnionPayload$, EventStreamResponseUnionPayloadCommand],
    ]),
    errors: [
      StreamError$,
    ],
  });
  runner.run();
}, 30_000);
