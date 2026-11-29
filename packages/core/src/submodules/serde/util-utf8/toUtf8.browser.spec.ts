import type { Encoder } from "@smithy/types";
import { describe, expect, test as it, vi } from "vitest";

import { fromUtf8 } from "./fromUtf8.browser";
import { toUtf8 } from "./toUtf8.browser";

describe("toUtf8", () => {
  it("should use the Encoding API", () => {
    const expected = "ABC";
    const decode = vi.fn().mockReturnValue(expected);
    vi.stubGlobal(
      "TextDecoder",
      vi.fn(() => ({ decode }))
    );
    try {
      expect(toUtf8(new Uint8Array(0))).toBe(expected);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it.each([
    "\uFEFF",
    "\uFEFFhello",
    "\uFEFF\uFEFFhello",
    "\uFEFF\u00e9",
    "\uFEFF\uD83D\uDE80",
    "hello",
    "a\uFEFFb",
    "",
  ])("round trips UTF-8 text %j without removing characters", (text) => {
    expect(toUtf8(fromUtf8(text))).toBe(text);
  });

  it("preserves a leading byte order mark in a typed-array view", () => {
    const bytes = new Uint8Array([0, 0xef, 0xbb, 0xbf, 0x41, 0]);
    expect(toUtf8(bytes.subarray(1, -1))).toBe("\uFEFFA");
  });

  it("passes through strings with a leading byte order mark", () => {
    expect(toUtf8("\uFEFFhello")).toBe("\uFEFFhello");
  });

  it("passes through strings", () => {
    expect(toUtf8("hello")).toEqual("hello");
  });

  it("throws on non-string non-Uint8Array", () => {
    expect(() => (toUtf8 as Encoder)(new Date())).toThrow();
    expect(() => (toUtf8 as Encoder)({})).toThrow();
  });
});
