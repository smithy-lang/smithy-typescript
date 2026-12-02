import { describe, expect, it, vi } from "vitest";
import { CborCodec, CborShapeDeserializer2, cbor } from "@smithy/core/cbor";
import { SerializationException } from "../validation/errors";
import { CborServerCodec } from "./CborServerCodec";

const decoder = new CborShapeDeserializer2();
const read = (bytes: number[], limit: number) =>
  new CborServerCodec(limit).createDeserializer().read(15, Uint8Array.from(bytes));

describe("server CBOR codec nesting limit", () => {
  it.each([
    [0x81, 0x81, 0xf6],
    [0x9f, 0x9f, 0xf6, 0xff, 0xff],
    [0xa1, 0x61, 0x61, 0x81, 0xf6],
    [0xbf, 0x61, 0x61, 0x9f, 0xf6, 0xff, 0xff],
    [0xd8, 100, 0xd8, 100, 0xf6],
    [0x82, 0x80, 0x80],
  ])("counts containers and tags: %j", (...bytes) => {
    expect(() => read(bytes, 2)).not.toThrow();
    expect(() => read(bytes, 1)).toThrow(SerializationException);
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
    expect(() => read([0xc4, 0x82, 0, 1], 1)).toThrow(SerializationException);
  });

  it.each([0, -1, 1.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1])("rejects invalid limit %s", (limit) => {
    expect(() => read([0xf6], limit)).toThrow(RangeError);
  });

  it("keeps the server limit separate from client decoding", () => {
    const bytes = Uint8Array.from([0x81, 0x81, 0xf6]);
    expect(() => read([...bytes], 1)).toThrow(SerializationException);
    expect(decoder.read(15, bytes)).toEqual([[null]]);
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
    expect(() => read(bytes, 1000)).toThrow(SerializationException);
  });

  it.each([
    [0xc4, 0xf6],
    [0xc4, 0x80],
    [0xc1, 0xa0],
  ])("rejects malformed semantic tags: %j", (...bytes) => {
    expect(() => read(bytes, 1000)).toThrow(SerializationException);
  });

  it("checks impossible lengths before visiting an over-depth child", () => {
    const bytes = [0x9a, 0, 0x3d, 9, 0, ...new Array(1000).fill(0x81), 0xf6];
    expect(() => read(bytes, 1000)).toThrow(SerializationException);
  });

  it("checks before allocating an over-limit list", () => {
    // Root list is allowed. Its child claims 2^32-1 elements and must fail before allocation.
    expect(() => read([0x81, 0x9a, 0xff, 0xff, 0xff, 0xff], 1)).toThrow(SerializationException);
  });

  it("reuses a server decoder after a failure", () => {
    const serverDecoder = new CborServerCodec(2).createDeserializer();
    const bytes = Uint8Array.from([0x81, 0x81, 0xf6]);
    expect(() => read([...bytes], 1)).toThrow(SerializationException);
    expect(serverDecoder.read(15, bytes)).toEqual([[null]]);
    expect(decoder.read(15, bytes)).toEqual([[null]]);
    expect(() => serverDecoder.read(15, Uint8Array.from([0x81]))).toThrow();
    expect(serverDecoder.read(15, bytes)).toEqual([[null]]);
  });
});

describe("server-only CBOR validation", () => {
  it("extends the core codec and inherits response serialization", () => {
    const codec = new CborServerCodec(2);
    expect(codec).toBeInstanceOf(CborCodec);
    expect(codec.createSerializer().constructor).toBe(new CborCodec().createSerializer().constructor);
  });

  it.each([
    [0x9f, 0x81, 0xf6, 0xff],
    [0xbf, 0x61, 0x61, 0x80, 0xff],
    [0x81, 0x9f, 0xf6, 0xff],
    [0xd8, 100, 0x80],
    [0x81, 0x7f, 0x61, 0x61, 0xff],
  ])("handles mixed container boundaries: %j", (...bytes) => {
    expect(() => read(bytes, 2)).not.toThrow();
    expect(() => read(bytes, 1)).toThrow(SerializationException);
  });

  it.each([
    [],
    [0x1c],
    [0x1f],
    [0xff],
    [0x5f],
    [0x9f],
    [0xbf],
    [0xc0],
    [0x18],
    [0x19, 0],
    [0x1a, 0, 0, 0],
    [0x1b, 0, 0, 0, 0, 0, 0, 0],
    [0x43, 0],
    [0x63, 0],
    [0x9f, 0x81, 0xff],
    [0xbf, 0x61, 0x61, 0xff],
    [0x5f, 0x5f, 0xff, 0xff],
    [0x7f, 0x7f, 0xff, 0xff],
    [0xc4, 0x9f, 0, 0xff],
    [0xc4, 0x83, 0, 1, 2],
    [0xc4, 0x82, 0, 0xf6],
    [0xc1, 0xfa, 0x7f, 0x80, 0, 0],
    [0xc1, 0xf9, 0x7e, 0],
  ])("rejects malformed input before base decoding: %j", (...bytes) => {
    const base = vi.spyOn(CborShapeDeserializer2.prototype, "read");
    try {
      expect(() => read(bytes, 1000)).toThrow(SerializationException);
      expect(base).not.toHaveBeenCalled();
    } finally {
      base.mockRestore();
    }
  });

  it.each([
    [0xc4, 0x9f, 0, 1, 0xff],
    [0xc4, 0x82, 0x20, 0xc2, 0x41, 1],
    [0xc1, 0xf9, 0x3c, 0],
    [0xc1, 0xfa, 0x3f, 0x80, 0, 0],
    [0xc1, 0xfb, 0x3f, 0xf0, 0, 0, 0, 0, 0, 0],
  ])("preserves supported semantic tags: %j", (...bytes) => {
    expect(read(bytes, 3)).toEqual(decoder.read(15, Uint8Array.from(bytes)));
  });

  it.each([
    false,
    true,
    null,
    0,
    -42,
    2 ** 40,
    1.5,
    Infinity,
    NaN,
    "brackets [ ] ",
    "é日本語",
    [1, { a: 2 }],
    { a: [1, 2] },
    new Uint8Array([0x81, 0xff]),
  ])("matches the client for valid values: %j", (value) => {
    const bytes = cbor.serialize(value);
    expect(new CborServerCodec(10).createDeserializer().read(15, bytes)).toEqual(decoder.read(15, bytes));
  });

  it("respects Uint8Array offsets and skips bytes outside the body", () => {
    const backing = Uint8Array.from([0xff, 0x81, 0xfa, 0x3f, 0x80, 0, 0, 0xff]);
    expect(new CborServerCodec(1).createDeserializer().read(15, backing.subarray(1, 7))).toEqual([1]);
  });
});
