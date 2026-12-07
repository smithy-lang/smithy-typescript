// smithy-typescript generated code
import type { NumericValue } from "@smithy/core/serde";

import type { CorpusIntEnum, CorpusStringEnum } from "./enums";
import type { StreamError } from "./errors";

/**
 * @public
 */
export interface BlobPayloadEvent {
  contentType?: string | undefined;
  data?: Uint8Array | undefined;
}

/**
 * @public
 */
export type BlobPayloadEventStream =
  | BlobPayloadEventStream.BlobEventMember
  | BlobPayloadEventStream.$UnknownMember;

/**
 * @public
 */
export namespace BlobPayloadEventStream {
  export interface BlobEventMember {
    blobEvent: BlobPayloadEvent;
    $unknown?: never;
  }

  /**
   * @public
   */
  export interface $UnknownMember {
    blobEvent?: never;
    $unknown: [string, any];
  }

  /**
   * @deprecated unused in schema-serde mode.
   *
   */
  export interface Visitor<T> {
    blobEvent: (value: BlobPayloadEvent) => T;
    _: (name: string, value: any) => T;
  }
}

/**
 * @public
 */
export type CorpusSubUnion =
  | CorpusSubUnion.IntegerValueMember
  | CorpusSubUnion.StringValueMember
  | CorpusSubUnion.$UnknownMember;

/**
 * @public
 */
export namespace CorpusSubUnion {
  export interface StringValueMember {
    stringValue: string;
    integerValue?: never;
    $unknown?: never;
  }

  export interface IntegerValueMember {
    stringValue?: never;
    integerValue: number;
    $unknown?: never;
  }

  /**
   * @public
   */
  export interface $UnknownMember {
    stringValue?: never;
    integerValue?: never;
    $unknown: [string, any];
  }

  /**
   * @deprecated unused in schema-serde mode.
   *
   */
  export interface Visitor<T> {
    stringValue: (value: string) => T;
    integerValue: (value: number) => T;
    _: (name: string, value: any) => T;
  }
}

/**
 * @public
 */
export interface SimpleStruct {
  stringMember?: string | undefined;
  integerMember?: number | undefined;
  booleanMember?: boolean | undefined;
}

/**
 * @public
 */
export type CorpusUnion =
  | CorpusUnion.BigDecimalValueMember
  | CorpusUnion.BigIntegerValueMember
  | CorpusUnion.BlobValueMember
  | CorpusUnion.BooleanValueMember
  | CorpusUnion.ByteValueMember
  | CorpusUnion.DoubleValueMember
  | CorpusUnion.EnumValueMember
  | CorpusUnion.FloatValueMember
  | CorpusUnion.IntEnumValueMember
  | CorpusUnion.IntegerValueMember
  | CorpusUnion.ListValueMember
  | CorpusUnion.LongValueMember
  | CorpusUnion.MapValueMember
  | CorpusUnion.ShortValueMember
  | CorpusUnion.StringValueMember
  | CorpusUnion.StructValueMember
  | CorpusUnion.TimestampValueMember
  | CorpusUnion.UnionValueMember
  | CorpusUnion.$UnknownMember;

/**
 * @public
 */
export namespace CorpusUnion {
  export interface BooleanValueMember {
    booleanValue: boolean;
    byteValue?: never;
    shortValue?: never;
    integerValue?: never;
    longValue?: never;
    floatValue?: never;
    doubleValue?: never;
    bigIntegerValue?: never;
    bigDecimalValue?: never;
    stringValue?: never;
    blobValue?: never;
    timestampValue?: never;
    enumValue?: never;
    intEnumValue?: never;
    listValue?: never;
    mapValue?: never;
    structValue?: never;
    unionValue?: never;
    $unknown?: never;
  }

  export interface ByteValueMember {
    booleanValue?: never;
    byteValue: number;
    shortValue?: never;
    integerValue?: never;
    longValue?: never;
    floatValue?: never;
    doubleValue?: never;
    bigIntegerValue?: never;
    bigDecimalValue?: never;
    stringValue?: never;
    blobValue?: never;
    timestampValue?: never;
    enumValue?: never;
    intEnumValue?: never;
    listValue?: never;
    mapValue?: never;
    structValue?: never;
    unionValue?: never;
    $unknown?: never;
  }

  export interface ShortValueMember {
    booleanValue?: never;
    byteValue?: never;
    shortValue: number;
    integerValue?: never;
    longValue?: never;
    floatValue?: never;
    doubleValue?: never;
    bigIntegerValue?: never;
    bigDecimalValue?: never;
    stringValue?: never;
    blobValue?: never;
    timestampValue?: never;
    enumValue?: never;
    intEnumValue?: never;
    listValue?: never;
    mapValue?: never;
    structValue?: never;
    unionValue?: never;
    $unknown?: never;
  }

  export interface IntegerValueMember {
    booleanValue?: never;
    byteValue?: never;
    shortValue?: never;
    integerValue: number;
    longValue?: never;
    floatValue?: never;
    doubleValue?: never;
    bigIntegerValue?: never;
    bigDecimalValue?: never;
    stringValue?: never;
    blobValue?: never;
    timestampValue?: never;
    enumValue?: never;
    intEnumValue?: never;
    listValue?: never;
    mapValue?: never;
    structValue?: never;
    unionValue?: never;
    $unknown?: never;
  }

  export interface LongValueMember {
    booleanValue?: never;
    byteValue?: never;
    shortValue?: never;
    integerValue?: never;
    longValue: number;
    floatValue?: never;
    doubleValue?: never;
    bigIntegerValue?: never;
    bigDecimalValue?: never;
    stringValue?: never;
    blobValue?: never;
    timestampValue?: never;
    enumValue?: never;
    intEnumValue?: never;
    listValue?: never;
    mapValue?: never;
    structValue?: never;
    unionValue?: never;
    $unknown?: never;
  }

  export interface FloatValueMember {
    booleanValue?: never;
    byteValue?: never;
    shortValue?: never;
    integerValue?: never;
    longValue?: never;
    floatValue: number;
    doubleValue?: never;
    bigIntegerValue?: never;
    bigDecimalValue?: never;
    stringValue?: never;
    blobValue?: never;
    timestampValue?: never;
    enumValue?: never;
    intEnumValue?: never;
    listValue?: never;
    mapValue?: never;
    structValue?: never;
    unionValue?: never;
    $unknown?: never;
  }

  export interface DoubleValueMember {
    booleanValue?: never;
    byteValue?: never;
    shortValue?: never;
    integerValue?: never;
    longValue?: never;
    floatValue?: never;
    doubleValue: number;
    bigIntegerValue?: never;
    bigDecimalValue?: never;
    stringValue?: never;
    blobValue?: never;
    timestampValue?: never;
    enumValue?: never;
    intEnumValue?: never;
    listValue?: never;
    mapValue?: never;
    structValue?: never;
    unionValue?: never;
    $unknown?: never;
  }

  export interface BigIntegerValueMember {
    booleanValue?: never;
    byteValue?: never;
    shortValue?: never;
    integerValue?: never;
    longValue?: never;
    floatValue?: never;
    doubleValue?: never;
    bigIntegerValue: bigint;
    bigDecimalValue?: never;
    stringValue?: never;
    blobValue?: never;
    timestampValue?: never;
    enumValue?: never;
    intEnumValue?: never;
    listValue?: never;
    mapValue?: never;
    structValue?: never;
    unionValue?: never;
    $unknown?: never;
  }

  export interface BigDecimalValueMember {
    booleanValue?: never;
    byteValue?: never;
    shortValue?: never;
    integerValue?: never;
    longValue?: never;
    floatValue?: never;
    doubleValue?: never;
    bigIntegerValue?: never;
    bigDecimalValue: NumericValue;
    stringValue?: never;
    blobValue?: never;
    timestampValue?: never;
    enumValue?: never;
    intEnumValue?: never;
    listValue?: never;
    mapValue?: never;
    structValue?: never;
    unionValue?: never;
    $unknown?: never;
  }

  export interface StringValueMember {
    booleanValue?: never;
    byteValue?: never;
    shortValue?: never;
    integerValue?: never;
    longValue?: never;
    floatValue?: never;
    doubleValue?: never;
    bigIntegerValue?: never;
    bigDecimalValue?: never;
    stringValue: string;
    blobValue?: never;
    timestampValue?: never;
    enumValue?: never;
    intEnumValue?: never;
    listValue?: never;
    mapValue?: never;
    structValue?: never;
    unionValue?: never;
    $unknown?: never;
  }

  export interface BlobValueMember {
    booleanValue?: never;
    byteValue?: never;
    shortValue?: never;
    integerValue?: never;
    longValue?: never;
    floatValue?: never;
    doubleValue?: never;
    bigIntegerValue?: never;
    bigDecimalValue?: never;
    stringValue?: never;
    blobValue: Uint8Array;
    timestampValue?: never;
    enumValue?: never;
    intEnumValue?: never;
    listValue?: never;
    mapValue?: never;
    structValue?: never;
    unionValue?: never;
    $unknown?: never;
  }

  export interface TimestampValueMember {
    booleanValue?: never;
    byteValue?: never;
    shortValue?: never;
    integerValue?: never;
    longValue?: never;
    floatValue?: never;
    doubleValue?: never;
    bigIntegerValue?: never;
    bigDecimalValue?: never;
    stringValue?: never;
    blobValue?: never;
    timestampValue: Date;
    enumValue?: never;
    intEnumValue?: never;
    listValue?: never;
    mapValue?: never;
    structValue?: never;
    unionValue?: never;
    $unknown?: never;
  }

  export interface EnumValueMember {
    booleanValue?: never;
    byteValue?: never;
    shortValue?: never;
    integerValue?: never;
    longValue?: never;
    floatValue?: never;
    doubleValue?: never;
    bigIntegerValue?: never;
    bigDecimalValue?: never;
    stringValue?: never;
    blobValue?: never;
    timestampValue?: never;
    enumValue: CorpusStringEnum;
    intEnumValue?: never;
    listValue?: never;
    mapValue?: never;
    structValue?: never;
    unionValue?: never;
    $unknown?: never;
  }

  export interface IntEnumValueMember {
    booleanValue?: never;
    byteValue?: never;
    shortValue?: never;
    integerValue?: never;
    longValue?: never;
    floatValue?: never;
    doubleValue?: never;
    bigIntegerValue?: never;
    bigDecimalValue?: never;
    stringValue?: never;
    blobValue?: never;
    timestampValue?: never;
    enumValue?: never;
    intEnumValue: CorpusIntEnum;
    listValue?: never;
    mapValue?: never;
    structValue?: never;
    unionValue?: never;
    $unknown?: never;
  }

  export interface ListValueMember {
    booleanValue?: never;
    byteValue?: never;
    shortValue?: never;
    integerValue?: never;
    longValue?: never;
    floatValue?: never;
    doubleValue?: never;
    bigIntegerValue?: never;
    bigDecimalValue?: never;
    stringValue?: never;
    blobValue?: never;
    timestampValue?: never;
    enumValue?: never;
    intEnumValue?: never;
    listValue: string[];
    mapValue?: never;
    structValue?: never;
    unionValue?: never;
    $unknown?: never;
  }

  export interface MapValueMember {
    booleanValue?: never;
    byteValue?: never;
    shortValue?: never;
    integerValue?: never;
    longValue?: never;
    floatValue?: never;
    doubleValue?: never;
    bigIntegerValue?: never;
    bigDecimalValue?: never;
    stringValue?: never;
    blobValue?: never;
    timestampValue?: never;
    enumValue?: never;
    intEnumValue?: never;
    listValue?: never;
    mapValue: Record<string, string>;
    structValue?: never;
    unionValue?: never;
    $unknown?: never;
  }

  export interface StructValueMember {
    booleanValue?: never;
    byteValue?: never;
    shortValue?: never;
    integerValue?: never;
    longValue?: never;
    floatValue?: never;
    doubleValue?: never;
    bigIntegerValue?: never;
    bigDecimalValue?: never;
    stringValue?: never;
    blobValue?: never;
    timestampValue?: never;
    enumValue?: never;
    intEnumValue?: never;
    listValue?: never;
    mapValue?: never;
    structValue: SimpleStruct;
    unionValue?: never;
    $unknown?: never;
  }

  export interface UnionValueMember {
    booleanValue?: never;
    byteValue?: never;
    shortValue?: never;
    integerValue?: never;
    longValue?: never;
    floatValue?: never;
    doubleValue?: never;
    bigIntegerValue?: never;
    bigDecimalValue?: never;
    stringValue?: never;
    blobValue?: never;
    timestampValue?: never;
    enumValue?: never;
    intEnumValue?: never;
    listValue?: never;
    mapValue?: never;
    structValue?: never;
    unionValue: CorpusSubUnion;
    $unknown?: never;
  }

  /**
   * @public
   */
  export interface $UnknownMember {
    booleanValue?: never;
    byteValue?: never;
    shortValue?: never;
    integerValue?: never;
    longValue?: never;
    floatValue?: never;
    doubleValue?: never;
    bigIntegerValue?: never;
    bigDecimalValue?: never;
    stringValue?: never;
    blobValue?: never;
    timestampValue?: never;
    enumValue?: never;
    intEnumValue?: never;
    listValue?: never;
    mapValue?: never;
    structValue?: never;
    unionValue?: never;
    $unknown: [string, any];
  }

  /**
   * @deprecated unused in schema-serde mode.
   *
   */
  export interface Visitor<T> {
    booleanValue: (value: boolean) => T;
    byteValue: (value: number) => T;
    shortValue: (value: number) => T;
    integerValue: (value: number) => T;
    longValue: (value: number) => T;
    floatValue: (value: number) => T;
    doubleValue: (value: number) => T;
    bigIntegerValue: (value: bigint) => T;
    bigDecimalValue: (value: NumericValue) => T;
    stringValue: (value: string) => T;
    blobValue: (value: Uint8Array) => T;
    timestampValue: (value: Date) => T;
    enumValue: (value: CorpusStringEnum) => T;
    intEnumValue: (value: CorpusIntEnum) => T;
    listValue: (value: string[]) => T;
    mapValue: (value: Record<string, string>) => T;
    structValue: (value: SimpleStruct) => T;
    unionValue: (value: CorpusSubUnion) => T;
    _: (name: string, value: any) => T;
  }
}

/**
 * @public
 */
export interface EndStreamEvent {}

/**
 * @public
 */
export interface MessageEvent {
  content?: string | undefined;
  sequence?: number | undefined;
}

/**
 * @public
 */
export type ErrorEventStream =
  | ErrorEventStream.MessageEventMember
  | ErrorEventStream.StreamErrorMember
  | ErrorEventStream.$UnknownMember;

/**
 * @public
 */
export namespace ErrorEventStream {
  export interface MessageEventMember {
    messageEvent: MessageEvent;
    streamError?: never;
    $unknown?: never;
  }

  export interface StreamErrorMember {
    messageEvent?: never;
    streamError: StreamError;
    $unknown?: never;
  }

  /**
   * @public
   */
  export interface $UnknownMember {
    messageEvent?: never;
    streamError?: never;
    $unknown: [string, any];
  }

  /**
   * @deprecated unused in schema-serde mode.
   *
   */
  export interface Visitor<T> {
    messageEvent: (value: MessageEvent) => T;
    streamError: (value: StreamError) => T;
    _: (name: string, value: any) => T;
  }
}

/**
 * @public
 */
export interface SendMessageEvent {
  content?: string | undefined;
}

/**
 * @public
 */
export type RequestEventStream =
  | RequestEventStream.EndStreamMember
  | RequestEventStream.SendMessageMember
  | RequestEventStream.$UnknownMember;

/**
 * @public
 */
export namespace RequestEventStream {
  export interface SendMessageMember {
    sendMessage: SendMessageEvent;
    endStream?: never;
    $unknown?: never;
  }

  export interface EndStreamMember {
    sendMessage?: never;
    endStream: EndStreamEvent;
    $unknown?: never;
  }

  /**
   * @public
   */
  export interface $UnknownMember {
    sendMessage?: never;
    endStream?: never;
    $unknown: [string, any];
  }

  /**
   * @deprecated unused in schema-serde mode.
   *
   */
  export interface Visitor<T> {
    sendMessage: (value: SendMessageEvent) => T;
    endStream: (value: EndStreamEvent) => T;
    _: (name: string, value: any) => T;
  }
}

/**
 * @public
 */
export interface EventStreamDuplexInput {
  requestId?: string | undefined;
  events?: AsyncIterable<RequestEventStream> | undefined;
}

/**
 * @public
 */
export interface HeartbeatEvent {}

/**
 * @public
 */
export interface ListEvent {
  strings?: string[] | undefined;
  integers?: number[] | undefined;
  timestamps?: Date[] | undefined;
}

/**
 * @public
 */
export interface MapEvent {
  strings?: Record<string, string> | undefined;
  integers?: Record<string, number> | undefined;
  timestamps?: Record<string, Date> | undefined;
}

/**
 * @public
 */
export interface ScalarsEvent {
  booleanMember?: boolean | undefined;
  byteMember?: number | undefined;
  shortMember?: number | undefined;
  integerMember?: number | undefined;
  longMember?: number | undefined;
  floatMember?: number | undefined;
  doubleMember?: number | undefined;
  bigIntegerMember?: bigint | undefined;
  bigDecimalMember?: NumericValue | undefined;
  stringMember?: string | undefined;
  blobMember?: Uint8Array | undefined;
  timestampMember?: Date | undefined;
  stringEnum?: CorpusStringEnum | undefined;
  intEnum?: CorpusIntEnum | undefined;
}

/**
 * @public
 */
export interface StructEvent {
  value?: SimpleStruct | undefined;
}

/**
 * @public
 */
export interface UnionEvent {
  value?: CorpusUnion | undefined;
}

/**
 * @public
 */
export type ResponseEventStream =
  | ResponseEventStream.HeartbeatEventMember
  | ResponseEventStream.ListEventMember
  | ResponseEventStream.MapEventMember
  | ResponseEventStream.ScalarsEventMember
  | ResponseEventStream.StructEventMember
  | ResponseEventStream.UnionEventMember
  | ResponseEventStream.$UnknownMember;

/**
 * @public
 */
export namespace ResponseEventStream {
  export interface ScalarsEventMember {
    scalarsEvent: ScalarsEvent;
    listEvent?: never;
    mapEvent?: never;
    structEvent?: never;
    unionEvent?: never;
    heartbeatEvent?: never;
    $unknown?: never;
  }

  export interface ListEventMember {
    scalarsEvent?: never;
    listEvent: ListEvent;
    mapEvent?: never;
    structEvent?: never;
    unionEvent?: never;
    heartbeatEvent?: never;
    $unknown?: never;
  }

  export interface MapEventMember {
    scalarsEvent?: never;
    listEvent?: never;
    mapEvent: MapEvent;
    structEvent?: never;
    unionEvent?: never;
    heartbeatEvent?: never;
    $unknown?: never;
  }

  export interface StructEventMember {
    scalarsEvent?: never;
    listEvent?: never;
    mapEvent?: never;
    structEvent: StructEvent;
    unionEvent?: never;
    heartbeatEvent?: never;
    $unknown?: never;
  }

  export interface UnionEventMember {
    scalarsEvent?: never;
    listEvent?: never;
    mapEvent?: never;
    structEvent?: never;
    unionEvent: UnionEvent;
    heartbeatEvent?: never;
    $unknown?: never;
  }

  export interface HeartbeatEventMember {
    scalarsEvent?: never;
    listEvent?: never;
    mapEvent?: never;
    structEvent?: never;
    unionEvent?: never;
    heartbeatEvent: HeartbeatEvent;
    $unknown?: never;
  }

  /**
   * @public
   */
  export interface $UnknownMember {
    scalarsEvent?: never;
    listEvent?: never;
    mapEvent?: never;
    structEvent?: never;
    unionEvent?: never;
    heartbeatEvent?: never;
    $unknown: [string, any];
  }

  /**
   * @deprecated unused in schema-serde mode.
   *
   */
  export interface Visitor<T> {
    scalarsEvent: (value: ScalarsEvent) => T;
    listEvent: (value: ListEvent) => T;
    mapEvent: (value: MapEvent) => T;
    structEvent: (value: StructEvent) => T;
    unionEvent: (value: UnionEvent) => T;
    heartbeatEvent: (value: HeartbeatEvent) => T;
    _: (name: string, value: any) => T;
  }
}

/**
 * @public
 */
export interface EventStreamDuplexOutput {
  sessionId?: string | undefined;
  events?: AsyncIterable<ResponseEventStream> | undefined;
}

/**
 * @public
 */
export interface EventStreamErrorInput {}

/**
 * @public
 */
export interface EventStreamErrorOutput {
  events: AsyncIterable<ErrorEventStream> | undefined;
}

/**
 * @public
 */
export interface EventStreamInitialRequestInput {
  requestId?: string | undefined;
  priority?: number | undefined;
  events?: AsyncIterable<RequestEventStream> | undefined;
}

/**
 * @public
 */
export interface EventStreamInitialRequestOutput {}

/**
 * @public
 */
export interface EventStreamInitialResponseInput {}

/**
 * @public
 */
export interface EventStreamInitialResponseOutput {
  sessionId?: string | undefined;
  timeout?: number | undefined;
  events?: AsyncIterable<ResponseEventStream> | undefined;
}

/**
 * @public
 */
export interface EventStreamRequestInput {
  events: AsyncIterable<RequestEventStream> | undefined;
}

/**
 * @public
 */
export interface EventStreamRequestOutput {}

/**
 * @public
 */
export interface EventStreamResponseInput {}

/**
 * @public
 */
export interface EventStreamResponseOutput {
  events: AsyncIterable<ResponseEventStream> | undefined;
}

/**
 * @public
 */
export interface EventStreamResponseBlobPayloadInput {}

/**
 * @public
 */
export interface EventStreamResponseBlobPayloadOutput {
  events: AsyncIterable<BlobPayloadEventStream> | undefined;
}

/**
 * @public
 */
export interface EventStreamResponseHeadersInput {}

/**
 * @public
 */
export interface HeaderEvent {
  stringHeader?: string | undefined;
  integerHeader?: number | undefined;
  booleanHeader?: boolean | undefined;
  byteHeader?: number | undefined;
  shortHeader?: number | undefined;
  longHeader?: number | undefined;
  timestampHeader?: Date | undefined;
  blobHeader?: Uint8Array | undefined;
  body?: string | undefined;
}

/**
 * @public
 */
export type HeaderEventStream =
  | HeaderEventStream.HeaderEventMember
  | HeaderEventStream.$UnknownMember;

/**
 * @public
 */
export namespace HeaderEventStream {
  export interface HeaderEventMember {
    headerEvent: HeaderEvent;
    $unknown?: never;
  }

  /**
   * @public
   */
  export interface $UnknownMember {
    headerEvent?: never;
    $unknown: [string, any];
  }

  /**
   * @deprecated unused in schema-serde mode.
   *
   */
  export interface Visitor<T> {
    headerEvent: (value: HeaderEvent) => T;
    _: (name: string, value: any) => T;
  }
}

/**
 * @public
 */
export interface EventStreamResponseHeadersOutput {
  events: AsyncIterable<HeaderEventStream> | undefined;
}

/**
 * @public
 */
export interface EventStreamResponseImplicitPayloadInput {}

/**
 * @public
 */
export interface ImplicitPayloadEvent {
  requestId?: string | undefined;
  content?: string | undefined;
  count?: number | undefined;
  nested?: SimpleStruct | undefined;
}

/**
 * @public
 */
export type ImplicitPayloadEventStream =
  | ImplicitPayloadEventStream.DataEventMember
  | ImplicitPayloadEventStream.$UnknownMember;

/**
 * @public
 */
export namespace ImplicitPayloadEventStream {
  export interface DataEventMember {
    dataEvent: ImplicitPayloadEvent;
    $unknown?: never;
  }

  /**
   * @public
   */
  export interface $UnknownMember {
    dataEvent?: never;
    $unknown: [string, any];
  }

  /**
   * @deprecated unused in schema-serde mode.
   *
   */
  export interface Visitor<T> {
    dataEvent: (value: ImplicitPayloadEvent) => T;
    _: (name: string, value: any) => T;
  }
}

/**
 * @public
 */
export interface EventStreamResponseImplicitPayloadOutput {
  events: AsyncIterable<ImplicitPayloadEventStream> | undefined;
}

/**
 * @public
 */
export interface EventStreamResponseStructPayloadInput {}

/**
 * @public
 */
export interface StructPayloadEvent {
  contentType?: string | undefined;
  payload?: SimpleStruct | undefined;
}

/**
 * @public
 */
export type StructPayloadEventStream =
  | StructPayloadEventStream.StructPayloadEventMember
  | StructPayloadEventStream.$UnknownMember;

/**
 * @public
 */
export namespace StructPayloadEventStream {
  export interface StructPayloadEventMember {
    structPayloadEvent: StructPayloadEvent;
    $unknown?: never;
  }

  /**
   * @public
   */
  export interface $UnknownMember {
    structPayloadEvent?: never;
    $unknown: [string, any];
  }

  /**
   * @deprecated unused in schema-serde mode.
   *
   */
  export interface Visitor<T> {
    structPayloadEvent: (value: StructPayloadEvent) => T;
    _: (name: string, value: any) => T;
  }
}

/**
 * @public
 */
export interface EventStreamResponseStructPayloadOutput {
  events: AsyncIterable<StructPayloadEventStream> | undefined;
}

/**
 * @public
 */
export interface EventStreamResponseUnionPayloadInput {}

/**
 * @public
 */
export interface UnionPayloadEvent {
  contentType?: string | undefined;
  payload?: CorpusUnion | undefined;
}

/**
 * @public
 */
export type UnionPayloadEventStream =
  | UnionPayloadEventStream.UnionPayloadEventMember
  | UnionPayloadEventStream.$UnknownMember;

/**
 * @public
 */
export namespace UnionPayloadEventStream {
  export interface UnionPayloadEventMember {
    unionPayloadEvent: UnionPayloadEvent;
    $unknown?: never;
  }

  /**
   * @public
   */
  export interface $UnknownMember {
    unionPayloadEvent?: never;
    $unknown: [string, any];
  }

  /**
   * @deprecated unused in schema-serde mode.
   *
   */
  export interface Visitor<T> {
    unionPayloadEvent: (value: UnionPayloadEvent) => T;
    _: (name: string, value: any) => T;
  }
}

/**
 * @public
 */
export interface EventStreamResponseUnionPayloadOutput {
  events: AsyncIterable<UnionPayloadEventStream> | undefined;
}
