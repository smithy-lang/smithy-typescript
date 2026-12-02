import { fromUtf8 } from "@smithy/core/serde";
import { describe, expect, it } from "vitest";
import { SerializationException } from "../validation/errors";
import { checkJsonDepth } from "./checkDocumentDepth";

describe("JSON depth scanner", () => {
  it.each([
    "[".repeat(200),
    "]}".repeat(100),
    '"' + "[".repeat(200),
    "\\" + "[".repeat(200),
    '\\"' + "[".repeat(200),
    'é\\"[{}]',
    "\n\t\u0000",
    "😀[{}]",
  ])("ignores string contents and escapes: %s", (value) => {
    expect(() => checkJsonDepth(fromUtf8(JSON.stringify({ value })), 1)).not.toThrow();
  });

  it("counts a container after a string that ends with a backslash", () => {
    expect(() => checkJsonDepth(fromUtf8(JSON.stringify({ value: "\\", next: [] })), 1)).toThrow(
      SerializationException
    );
  });

  it("counts escaped Unicode quotes as string contents", () => {
    expect(() => checkJsonDepth(fromUtf8('{"value":"\\u0022' + "[".repeat(100) + '"}'), 1)).not.toThrow();
  });

  it("counts objects, arrays, and siblings correctly", () => {
    expect(() => checkJsonDepth(fromUtf8('{"a":[{},[]],"b":{}}'), 3)).not.toThrow();
    expect(() => checkJsonDepth(fromUtf8('{"a":[{},[]],"b":{}}'), 2)).toThrow(SerializationException);
  });

  it("reads only the Uint8Array view", () => {
    const bytes = fromUtf8("[[[{}]]]");
    expect(() => checkJsonDepth(bytes.subarray(3, 5), 1)).not.toThrow();
  });
});
