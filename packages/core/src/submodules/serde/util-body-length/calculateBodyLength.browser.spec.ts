import { beforeAll, describe, expect, test as it, vi } from "vitest";

import { calculateBodyLength } from "./calculateBodyLength.browser";

describe(calculateBodyLength.name, () => {
  describe("without TextEncoder", () => {
    let calculateWithoutTextEncoder: typeof calculateBodyLength;

    beforeAll(async () => {
      vi.resetModules();
      vi.stubGlobal("TextEncoder", undefined);
      try {
        calculateWithoutTextEncoder = (await import("./calculateBodyLength.browser")).calculateBodyLength;
      } finally {
        vi.unstubAllGlobals();
        vi.resetModules();
      }
    });

    it.each([
      { desc: "two-byte character before an unpaired low surrogate", input: "\u00e9\udc00", output: 5 },
      { desc: "three-byte character before an unpaired low surrogate", input: "\u20ac\udc00", output: 6 },
      { desc: "consecutive unpaired low surrogates", input: "\udc00\udc00", output: 6 },
      { desc: "repeated non-ASCII and unpaired low surrogate", input: "\u00e9\udc00\u00e9\udc00", output: 10 },
      { desc: "non-ASCII followed by consecutive low surrogates", input: "\u00e9\udc00\udc00", output: 8 },
      { desc: "non-ASCII between unpaired low surrogates", input: "\udc00\u00e9\udc00", output: 8 },
      { desc: "unpaired surrogate before a valid pair", input: "\u20ac\udc00\ud800\udc00", output: 10 },
      { desc: "empty", input: "", output: 0 },
      { desc: "ASCII", input: "plain", output: 5 },
      { desc: "multi-byte BMP characters", input: "\u00e9\u20ac", output: 5 },
      { desc: "valid surrogate pair", input: "\ud83d\ude80", output: 4 },
      { desc: "unpaired high surrogate", input: "\ud800", output: 3 },
      { desc: "unpaired low surrogate", input: "\udc00", output: 3 },
      { desc: "ASCII before an unpaired low surrogate", input: "a\udc00", output: 4 },
      { desc: "valid pair followed by an unpaired low surrogate", input: "\ud800\udc00\udc00", output: 7 },
    ])("$desc", ({ input, output }) => {
      expect(calculateWithoutTextEncoder(input)).toBe(output);
    });
  });

  describe("should handle string input", () => {
    it.each([
      { desc: "basic", input: "foo", output: 3 },
      { desc: "emoji", input: "foo 🥺", output: 8 },
      { desc: "multi-byte characters", input: "2。", output: 4 },
    ])("%s", ({ input, output }) => {
      expect(calculateBodyLength(input)).toEqual(output);
    });
  });

  describe("should handle input with byteLength", () => {
    const sizes = [1, 256, 65536];

    describe("ArrayBuffer", () => {
      it.each(sizes)("size: %s", (size) => {
        expect(calculateBodyLength(new ArrayBuffer(size))).toEqual(size);
      });
    });

    describe("TypedArray", () => {
      it.each(sizes)("size: %s", (size) => {
        expect(calculateBodyLength(new Uint8Array(size))).toEqual(size);
      });
    });
  });

  it("should handle File object", () => {
    // Mock File Object https://developer.mozilla.org/en-US/docs/Web/API/File/File#example
    const lastModifiedDate = new Date();
    const mockFileObject = {
      lastModified: lastModifiedDate.getTime(),
      lastModifiedDate,
      name: "foo.txt",
      size: 3,
      type: "text/plain",
      webkitRelativePath: "",
    };
    expect(calculateBodyLength(mockFileObject)).toEqual(mockFileObject.size);
  });

  describe("throws error if Body Length computation fails", () => {
    it.each([true, 1, {}, []])("%s", (body) => {
      expect(() => {
        expect(calculateBodyLength(body));
      }).toThrowError(`Body Length computation failed for ${body}`);
    });
  });
});
