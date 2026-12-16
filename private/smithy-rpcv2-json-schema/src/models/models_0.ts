// smithy-typescript generated code
import type { NumericValue } from "@smithy/core/serde";

import type { FooEnum, IntegerEnum, TestEnum, TestIntEnum } from "./enums";

/**
 * Describes one specific validation failure for an input member.
 * @public
 */
export interface ValidationExceptionField {
  /**
   * A JSONPointer expression to the structure member whose value failed to satisfy the modeled constraints.
   * @public
   */
  path: string | undefined;

  /**
   * A detailed description of the validation failure.
   * @public
   */
  message: string | undefined;
}

/**
 * @public
 */
export interface GreetingStruct {
  hi?: string | undefined;
}

/**
 * @public
 */
export interface BigDecimalStructure {
  value?: NumericValue | undefined;
}

/**
 * @public
 */
export interface BigIntegerStructure {
  value?: bigint | undefined;
}

/**
 * @public
 */
export interface ClientOptionalDefaults {
  member?: number | undefined;
}

/**
 * @public
 */
export interface ComplexNestedErrorData {
  Foo?: string | undefined;
}

/**
 * @public
 */
export interface DiscriminatedCircle {
  radius?: number | undefined;
}

/**
 * @public
 */
export type DefaultDiscriminatedShape =
  | DefaultDiscriminatedShape.CircleMember
  | DefaultDiscriminatedShape.$UnknownMember;

/**
 * @public
 */
export namespace DefaultDiscriminatedShape {
  export interface CircleMember {
    circle: DiscriminatedCircle;
    $unknown?: never;
  }

  /**
   * @public
   */
  export interface $UnknownMember {
    circle?: never;
    $unknown: [string, any];
  }

  /**
   * @deprecated unused in schema-serde mode.
   *
   */
  export interface Visitor<T> {
    circle: (value: DiscriminatedCircle) => T;
    _: (name: string, value: any) => T;
  }
}

/**
 * @public
 */
export interface Defaults {
  defaultString?: string | undefined;
  defaultBoolean?: boolean | undefined;
  defaultList?: string[] | undefined;
  defaultTimestamp?: Date | undefined;
  defaultBlob?: Uint8Array | undefined;
  defaultByte?: number | undefined;
  defaultShort?: number | undefined;
  defaultInteger?: number | undefined;
  defaultLong?: number | undefined;
  defaultFloat?: number | undefined;
  defaultDouble?: number | undefined;
  defaultMap?: Record<string, string> | undefined;
  defaultEnum?: TestEnum | undefined;
  defaultIntEnum?: TestIntEnum | undefined;
  emptyString?: string | undefined;
  falseBoolean?: boolean | undefined;
  emptyBlob?: Uint8Array | undefined;
  zeroByte?: number | undefined;
  zeroShort?: number | undefined;
  zeroInteger?: number | undefined;
  zeroLong?: number | undefined;
  zeroFloat?: number | undefined;
  zeroDouble?: number | undefined;
}

/**
 * @public
 */
export type DiscriminatedLabel =
  | DiscriminatedLabel.CodeMember
  | DiscriminatedLabel.TextMember
  | DiscriminatedLabel.$UnknownMember;

/**
 * @public
 */
export namespace DiscriminatedLabel {
  export interface TextMember {
    text: string;
    code?: never;
    $unknown?: never;
  }

  export interface CodeMember {
    text?: never;
    code: number;
    $unknown?: never;
  }

  /**
   * @public
   */
  export interface $UnknownMember {
    text?: never;
    code?: never;
    $unknown: [string, any];
  }

  /**
   * @deprecated unused in schema-serde mode.
   *
   */
  export interface Visitor<T> {
    text: (value: string) => T;
    code: (value: number) => T;
    _: (name: string, value: any) => T;
  }
}

/**
 * @public
 */
export interface DiscriminatedLabeled {
  label?: DiscriminatedLabel | undefined;
}

/**
 * @public
 */
export interface DiscriminatedRectangle {
  width?: number | undefined;
  height?: number | undefined;
}

/**
 * @public
 */
export interface EmptyStructure {}

/**
 * @public
 */
export interface FractionalSecondsOutput {
  datetime?: Date | undefined;
}

/**
 * @public
 */
export interface GreetingWithErrorsOutput {
  greeting?: string | undefined;
}

/**
 * @public
 */
export interface OperationWithDefaultsInput {
  defaults?: Defaults | undefined;
  clientOptionalDefaults?: ClientOptionalDefaults | undefined;
  topLevelDefault?: string | undefined;
  otherTopLevelDefault?: number | undefined;
}

/**
 * @public
 */
export interface OperationWithDefaultsOutput {
  defaultString?: string | undefined;
  defaultBoolean?: boolean | undefined;
  defaultList?: string[] | undefined;
  defaultTimestamp?: Date | undefined;
  defaultBlob?: Uint8Array | undefined;
  defaultByte?: number | undefined;
  defaultShort?: number | undefined;
  defaultInteger?: number | undefined;
  defaultLong?: number | undefined;
  defaultFloat?: number | undefined;
  defaultDouble?: number | undefined;
  defaultMap?: Record<string, string> | undefined;
  defaultEnum?: TestEnum | undefined;
  defaultIntEnum?: TestIntEnum | undefined;
  emptyString?: string | undefined;
  falseBoolean?: boolean | undefined;
  emptyBlob?: Uint8Array | undefined;
  zeroByte?: number | undefined;
  zeroShort?: number | undefined;
  zeroInteger?: number | undefined;
  zeroLong?: number | undefined;
  zeroFloat?: number | undefined;
  zeroDouble?: number | undefined;
}

/**
 * @public
 */
export interface SimpleStructure {
  value?: string | undefined;
}

/**
 * @public
 */
export interface RpcV2JsonDenseMapsInputOutput {
  denseStructMap?: Record<string, GreetingStruct> | undefined;
  denseNumberMap?: Record<string, number> | undefined;
  denseBooleanMap?: Record<string, boolean> | undefined;
  denseStringMap?: Record<string, string> | undefined;
  denseSetMap?: Record<string, string[]> | undefined;
}

/**
 * @public
 */
export interface StructureListMember {
  a?: string | undefined;
  b?: string | undefined;
}

/**
 * @public
 */
export interface RpcV2JsonListInputOutput {
  stringList?: string[] | undefined;
  stringSet?: string[] | undefined;
  integerList?: number[] | undefined;
  booleanList?: boolean[] | undefined;
  timestampList?: Date[] | undefined;
  enumList?: FooEnum[] | undefined;
  intEnumList?: IntegerEnum[] | undefined;
  /**
   * A list of lists of strings.
   * @public
   */
  nestedStringList?: string[][] | undefined;

  structureList?: StructureListMember[] | undefined;
  blobList?: Uint8Array[] | undefined;
}

/**
 * @public
 */
export interface RpcV2JsonSparseMapsInputOutput {
  sparseStructMap?: Record<string, GreetingStruct | null> | undefined;
  sparseNumberMap?: Record<string, number | null> | undefined;
  sparseBooleanMap?: Record<string, boolean | null> | undefined;
  sparseStringMap?: Record<string, string | null> | undefined;
  sparseSetMap?: Record<string, string[] | null> | undefined;
}

/**
 * @public
 */
export interface SimpleScalarStructure {
  trueBooleanValue?: boolean | undefined;
  falseBooleanValue?: boolean | undefined;
  byteValue?: number | undefined;
  doubleValue?: number | undefined;
  floatValue?: number | undefined;
  integerValue?: number | undefined;
  longValue?: number | undefined;
  shortValue?: number | undefined;
  stringValue?: string | undefined;
  blobValue?: Uint8Array | undefined;
}

/**
 * @public
 */
export interface SparseNullsOperationInputOutput {
  sparseStringList?: (string | null)[] | undefined;
  sparseStringMap?: Record<string, string | null> | undefined;
}

/**
 * @public
 */
export interface TimestampFormatIgnoredIO {
  dateTime?: Date | undefined;
  httpDate?: Date | undefined;
  epochSeconds?: Date | undefined;
  normal?: Date | undefined;
}

/**
 * @public
 */
export interface DiscriminatedFrame {
  content?: DiscriminatedShape | undefined;
}

/**
 * @public
 */
export type DiscriminatedShape =
  | DiscriminatedShape.CircleMember
  | DiscriminatedShape.FrameMember
  | DiscriminatedShape.LabeledMember
  | DiscriminatedShape.RectangleMember
  | DiscriminatedShape.$UnknownMember;

/**
 * @public
 */
export namespace DiscriminatedShape {
  export interface CircleMember {
    circle: DiscriminatedCircle;
    rectangle?: never;
    frame?: never;
    labeled?: never;
    $unknown?: never;
  }

  export interface RectangleMember {
    circle?: never;
    rectangle: DiscriminatedRectangle;
    frame?: never;
    labeled?: never;
    $unknown?: never;
  }

  export interface FrameMember {
    circle?: never;
    rectangle?: never;
    frame: DiscriminatedFrame;
    labeled?: never;
    $unknown?: never;
  }

  export interface LabeledMember {
    circle?: never;
    rectangle?: never;
    frame?: never;
    labeled: DiscriminatedLabeled;
    $unknown?: never;
  }

  /**
   * @public
   */
  export interface $UnknownMember {
    circle?: never;
    rectangle?: never;
    frame?: never;
    labeled?: never;
    $unknown: [string, any];
  }

  /**
   * @deprecated unused in schema-serde mode.
   *
   */
  export interface Visitor<T> {
    circle: (value: DiscriminatedCircle) => T;
    rectangle: (value: DiscriminatedRectangle) => T;
    frame: (value: DiscriminatedFrame) => T;
    labeled: (value: DiscriminatedLabeled) => T;
    _: (name: string, value: any) => T;
  }
}

/**
 * @public
 */
export interface RecursiveShapesInputOutputNested1 {
  foo?: string | undefined;
  nested?: RecursiveShapesInputOutputNested2 | undefined;
}

/**
 * @public
 */
export interface RecursiveShapesInputOutputNested2 {
  bar?: string | undefined;
  recursiveMember?: RecursiveShapesInputOutputNested1 | undefined;
}

/**
 * @public
 */
export interface RecursiveShapesInputOutput {
  nested?: RecursiveShapesInputOutputNested1 | undefined;
}

/**
 * @public
 */
export interface DiscriminatedUnionStructure {
  shape?: DiscriminatedShape | undefined;
  defaultShape?: DefaultDiscriminatedShape | undefined;
  shapes?: DiscriminatedShape[] | undefined;
}
