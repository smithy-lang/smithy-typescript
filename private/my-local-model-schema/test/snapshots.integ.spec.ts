// smithy-typescript generated code
import { SnapshotRunner } from "@smithy/snapshot-testing";
import { join } from "node:path";
import { describe, expect, test as it, vi } from "vitest";

import {
  camelCaseOperation$,
  CamelCaseOperationCommand,
  CodedThrottlingError$,
  GetNumbers$,
  GetNumbersCommand,
  HaltError$,
  HostPrefixOperation$,
  HostPrefixOperationCommand,
  HttpLabelCommand$,
  HttpLabelCommandCommand,
  ListFacets$,
  ListFacetsCommand,
  MainServiceLinkedError$,
  MysteryThrottlingError$,
  PublishEvents$,
  PublishEventsCommand,
  RetryableError$,
  SubscribeToEvents$,
  SubscribeToEventsCommand,
  TradeEventStream$,
  TradeEventStreamCommand,
  UnionMemberCollisionOperation$,
  UnionMemberCollisionOperationCommand,
  ValidatedOperation$,
  ValidatedOperationCommand,
  XYZServiceClient,
  XYZServiceServiceException$,
} from "../src";

vi.setSystemTime(new Date(946702799999));
const Client = XYZServiceClient;

const mode = (process.env.SNAPSHOT_MODE as "write" | "compare") ?? "write";

describe("XYZServiceClient" + ` (${mode})`, () => {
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
      [HttpLabelCommand$, HttpLabelCommandCommand],
      [camelCaseOperation$, CamelCaseOperationCommand],
      [GetNumbers$, GetNumbersCommand],
      [HostPrefixOperation$, HostPrefixOperationCommand],
      [ListFacets$, ListFacetsCommand],
      [PublishEvents$, PublishEventsCommand],
      [SubscribeToEvents$, SubscribeToEventsCommand],
      [TradeEventStream$, TradeEventStreamCommand],
      [UnionMemberCollisionOperation$, UnionMemberCollisionOperationCommand],
      [ValidatedOperation$, ValidatedOperationCommand],
    ]),
    errors: [
      CodedThrottlingError$,
      HaltError$,
      MainServiceLinkedError$,
      MysteryThrottlingError$,
      RetryableError$,
      XYZServiceServiceException$,
    ],
  });
  runner.run();
}, 30_000);
