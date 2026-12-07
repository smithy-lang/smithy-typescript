// smithy-typescript generated code
export enum CorpusIntEnum {
  ONE = 1,
  TWO = 2,
  THREE = 3,
}

/**
 * @public
 * @enum
 */
export const CorpusStringEnum = {
  BAR: "Bar",
  BAZ: "Baz",
  FOO: "Foo",
} as const;
/**
 * @public
 */
export type CorpusStringEnum = (typeof CorpusStringEnum)[keyof typeof CorpusStringEnum];
