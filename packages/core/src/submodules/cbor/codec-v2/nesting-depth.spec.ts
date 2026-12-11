import { describe, expect, it } from "vitest";
import { CborShapeDeserializer2 } from "./CborShapeDeserializer2";

const decoder = new CborShapeDeserializer2();
const read = (bytes: number[], limit: number) => decoder.read(15, Uint8Array.from(bytes), limit);

describe("CBOR decoder nesting limit", () => {
  it.each([
    [0x81, 0x81, 0xf6],
    [0x9f, 0x9f, 0xf6, 0xff, 0xff],
    [0xa1, 0x61, 0x61, 0x81, 0xf6],
    [0xbf, 0x61, 0x61, 0x9f, 0xf6, 0xff, 0xff],
    [0xd8, 100, 0xd8, 100, 0xf6],
    [0x82, 0x80, 0x80],
  ])("counts containers and tags: %j", (...bytes) => {
    expect(() => read(bytes, 2)).not.toThrow();
    expect(() => read(bytes, 1)).toThrow("CBOR nesting depth exceeds the limit");
  });

  it.each([
    [0x43, 0x81, 0x9f, 0xff],
    [0x63, 0x81, 0x9f, 0xff],
    [0x5f, 0x43, 0x81, 0x9f, 0xff, 0xff],
    [0x7f, 0x63, 0x81, 0x9f, 0xff, 0xff],
    [0xfa, 0x81, 0x9f, 0xff, 0xff],
    [0xfb, 0x81, 0x9f, 0xff, 0xff, 0x81, 0x9f, 0xff, 0xff],
    [0xc2, 0x43, 0x81, 0x9f, 0xff],
    [0xc3, 0x43, 0x81, 0x9f, 0xff],
    [0xc1, 0x00],
  ])("skips opaque bytes: %j", (...bytes) => {
    expect(() => read(bytes, 1)).not.toThrow();
  });

  it("counts the container inside a decimal tag", () => {
    expect(() => read([0xc4, 0x82, 0, 1], 2)).not.toThrow();
    expect(() => read([0xc4, 0x82, 0, 1], 1)).toThrow("CBOR nesting depth exceeds the limit");
  });

  it.each([0, -1, 1.5, NaN, Number.MAX_SAFE_INTEGER + 1])("rejects invalid limit %s", (limit) => {
    expect(() => read([0xf6], limit)).toThrow(RangeError);
  });

  it("identifies only decoder input errors from constrained reads", () => {
    try {
      read([0x81, 0x81, 0xf6], 1);
      expect.unreachable();
    } catch (error) {
      expect(CborShapeDeserializer2.isDecodingError(error)).toBe(true);
    }
    for (const error of [new TypeError(), new SyntaxError(), new RangeError(), new Error()]) {
      expect(CborShapeDeserializer2.isDecodingError(error)).toBe(false);
    }
  });

  it("isolates the limit between decoder instances", () => {
    const bytes = Uint8Array.from([0x81, 0x81, 0xf6]);
    expect(() => decoder.read(15, bytes, 1)).toThrow("CBOR nesting depth exceeds the limit");
    expect(new CborShapeDeserializer2().read(15, bytes)).toEqual([[null]]);
  });

  it.each([
    [0xc2, 0x81, 0x81, 0xf6],
    [0xc3, 0x81, 0x81, 0xf6],
    [0xa0, 0x81, 0xf6],
    [0xa1, 0x80, 0xf6],
    [0x7f, 0x81, 0xf6, 0xff],
    [0x5f, 0x81, 0xf6, 0xff],
  ])("rejects structural bytes in opaque positions and trailing data: %j", (...bytes) => {
    expect(() => read(bytes, 2)).toThrow();
  });

  it("preserves unconstrained client handling of trailing data", () => {
    expect(decoder.read(15, Uint8Array.from([0xa0, 0x81, 0xf6]))).toEqual({});
  });

  it.each([
    [0x82, 0xf6],
    [0xa2, 0x61, 0x61, 0xf6],
    [0x9a, 0, 0x3d, 9, 0, 0xf6],
  ])("rejects impossible lengths before allocating: %j", (...bytes) => {
    expect(() => read(bytes, 1000)).toThrow("CBOR collection length exceeds the remaining payload");
  });

  it.each([
    [0xc4, 0xf6],
    [0xc4, 0x80],
    [0xc1, 0xa0],
  ])("marks malformed semantic tags as input errors: %j", (...bytes) => {
    try {
      read(bytes, 1000);
      expect.unreachable();
    } catch (error) {
      expect(CborShapeDeserializer2.isDecodingError(error)).toBe(true);
    }
  });

  it("checks impossible lengths before visiting an over-depth child", () => {
    const bytes = [0x9a, 0, 0x3d, 9, 0, ...new Array(1000).fill(0x81), 0xf6];
    expect(() => read(bytes, 1000)).toThrow("CBOR collection length exceeds the remaining payload");
  });

  it("checks before allocating an over-limit list", () => {
    // Root list is allowed. Its child claims 2^32-1 elements and must fail before allocation.
    expect(() => read([0x81, 0x9a, 0xff, 0xff, 0xff, 0xff], 1)).toThrow("CBOR nesting depth exceeds the limit");
  });

  it("resets depth and the optional limit after a failure", () => {
    const bytes = Uint8Array.from([0x81, 0x81, 0xf6]);
    expect(() => decoder.read(15, bytes, 1)).toThrow("CBOR nesting depth exceeds the limit");
    expect(decoder.read(15, bytes, 2)).toEqual([[null]]);
    expect(decoder.read(15, bytes)).toEqual([[null]]);
    expect(() => decoder.read(15, Uint8Array.from([0x81]), 2)).toThrow();
    expect(decoder.read(15, bytes, 2)).toEqual([[null]]);
  });
});
