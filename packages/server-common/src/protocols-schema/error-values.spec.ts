import { JsonCodec2 } from "@smithy/core/protocols";
import { LazyJsonString, NumericValue } from "@smithy/core/serde";
import type { StaticErrorSchema, StaticUnionSchema } from "@smithy/types";
import { describe, expect, it, vi } from "vitest";

import { defineErrorProperty, getErrorMessage, getModeledErrorBody } from "./error-schema";

const schema = (names: string[], members: StaticErrorSchema[5]): StaticErrorSchema => [
  -3,
  "test",
  "ExampleError",
  0,
  names,
  members,
];

describe("modeled error values", () => {
  it("writes an own data property when a prototype defines a getter", () => {
    const target = Object.create({
      get label() {
        return "base";
      },
    });
    defineErrorProperty(target, "label", "item");
    expect(Object.entries(target)).toEqual([["label", "item"]]);
  });

  it("reads each declared own member once", () => {
    const read = vi.fn(() => "detail");
    const error = Object.create({ inherited: "omit" });
    Object.defineProperty(error, "detail", { get: read });
    expect(getModeledErrorBody(schema(["inherited", "detail"], [0, 0]), error)).toEqual({ detail: "detail" });
    expect(read).toHaveBeenCalledTimes(1);
  });

  it("omits objects in scalar members and preserves document values", () => {
    const members = schema(["text", "flag", "count", "map", "doc"], [0, 2, 1, 128, 15]);
    const value = { detail: "example" };
    const error = { text: value, flag: value, count: value, map: { a: value, b: "ok" }, doc: value };
    expect(getModeledErrorBody(members, error)).toEqual({ map: { b: "ok" }, doc: value });
  });

  it("preserves the scalar types that the codecs encode", () => {
    const members = schema(["time", "blob", "long", "integer", "decimal"], [4, 21, 1, 17, 19]);
    const error = {
      time: new Date(0),
      blob: Uint8Array.of(1, 2),
      long: 9007199254740993n,
      integer: 9007199254740994n,
      decimal: new NumericValue("1.204e25", "bigDecimal"),
    };
    expect(getModeledErrorBody(members, error)).toEqual(error);
  });

  it("converts numeric objects that implement the big.js interface", () => {
    const members = schema(["integer", "decimal"], [17, 19]);
    const error = {
      integer: { toFixed: () => "123456789012345678901234567890", toJSON: () => "1.2345678901234567890123456789e+29" },
      decimal: { toFixed: () => "1234567890123456789010000000", toJSON: () => "1.23456789012345678901e+27" },
    };
    expect(getModeledErrorBody(members, error)).toEqual({
      integer: 123456789012345678901234567890n,
      decimal: new NumericValue("1.23456789012345678901e+27", "bigDecimal"),
    });
  });

  it.each([false, true])(
    "writes valid JSON for numeric values and list holes with bigNumberAsString %s",
    (asString) => {
      const members = schema(
        ["fraction", "decimal", "integer", "invalid", "invalidText", "symbol", "date", "dense", "sparse"],
        [19, 19, 17, 19, 19, 0, 4, 64, [64, { sparse: 1 }]]
      );
      const items = Array<string>(2);
      items[1] = "end";
      const error = {
        fraction: new NumericValue("-.5", "bigDecimal"),
        decimal: { toJSON: () => "1.25E+100", toFixed: () => "125" + "0".repeat(98) },
        integer: { toJSON: () => "1e+24", toFixed: () => "1" + "0".repeat(24) },
        invalid: { type: "bigDecimal", string: "abc" },
        invalidText: "abc",
        symbol: Symbol(),
        date: new Date("abc"),
        dense: items,
        sparse: items,
      };
      const serializer = new JsonCodec2({
        jsonName: false,
        bigNumberAsString: asString,
        timestampFormat: { useTrait: true, default: 7 },
      }).createSerializer();
      serializer.write(members, getModeledErrorBody(members, error));
      expect(JSON.parse(new TextDecoder().decode(serializer.flush()))).toEqual({
        fraction: asString ? "-0.5" : -0.5,
        decimal: asString ? "1.25E+100" : 1.25e100,
        integer: asString ? "1000000000000000000000000" : 1e24,
        dense: ["end"],
        sparse: [null, "end"],
      });
    }
  );

  it("preserves boxed strings and documents for JSON media types", () => {
    const members = schema(
      ["boxed", "doc"],
      [
        [0, { mediaType: "application/json" }],
        [0, { mediaType: "application/example+json" }],
      ]
    );
    const error = { boxed: LazyJsonString.from('{"boxed":true}'), doc: { example: true } };
    expect(getModeledErrorBody(members, error)).toEqual({ boxed: '{"boxed":true}', doc: '{"example":true}' });
  });

  it("preserves an own unknown union tuple and gives precedence to a known member", () => {
    const union = schema(["choice"], [[4, "test", "Choice", 0, ["known"], [0]]]);
    const unknown = { $unknown: ["future", { detail: true }] };
    expect(getModeledErrorBody(union, { choice: unknown })).toEqual({ choice: unknown });
    expect(getModeledErrorBody(union, { choice: Object.create(unknown) })).toEqual({ choice: {} });
    expect(getModeledErrorBody(union, { choice: { known: "detail", ...unknown } })).toEqual({
      choice: { known: "detail" },
    });
  });

  it.each([
    [true, "caption", "label"],
    [false, "label", "caption"],
  ] as const)("omits unknown variants with declared wire names when jsonName is %s", (jsonName, declared, other) => {
    const choice: StaticUnionSchema = [4, "test", "Choice", 0, ["label"], [[0, { jsonName: "caption" }]]];
    const members = schema(["choices"], [[1, "test", "Groups", 0, [2, "test", "Group", 0, 0, () => choice]]]);
    const retained = { $unknown: [other, "second"] };
    const error = { choices: [{ first: { $unknown: [declared, "first"] }, second: retained }] };

    expect(getModeledErrorBody(members, error, jsonName)).toEqual({ choices: [{ first: {}, second: retained }] });
  });

  it("reads an own fallback message once and returns it only if it is a string", () => {
    const read = vi.fn(() => "");
    const error = Object.defineProperty(new Error(), "message", { get: read });
    expect(getErrorMessage(error)).toBe("");
    expect(read).toHaveBeenCalledTimes(1);
    expect(getErrorMessage(new Error())).toBeUndefined();
    expect(getErrorMessage(Object.assign(new Error(), { message: { detail: "example" } }))).toBeUndefined();
  });
});
