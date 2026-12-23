import { describe, expect, test as it } from "vitest";

import { isValidHostname } from "./isValidHostname";

describe("implementation selection", () => {
  it("should return true for valid hostnames", () => {
    const validHostnames = ["foo", "foo.bar", "1foo.bar", "foo.bar1"];
    for (const hostname of validHostnames) {
      expect(isValidHostname(hostname)).toBe(true);
    }
  });

  it.each(["a", "Z", "0", "EXAMPLE.COM", "Api.Example.com", "A-1.EXAMPLE.COM"])(
    "should accept a single-character or case-insensitive hostname: %s",
    (hostname) => {
      expect(isValidHostname(hostname)).toBe(true);
    }
  );

  it.each(["", "-", ".", "-EXAMPLE.COM", "EXAMPLE.COM-", "EXAMPLE.COM.", "A/B", "A?B", "A#B", "A@B", "A B"])(
    "should continue to reject invalid hostname characters and boundaries: %s",
    (hostname) => {
      expect(isValidHostname(hostname)).toBe(false);
    }
  );

  it("should return false for invalid hostnames", () => {
    const invalidHostnames = ["foo.com/?bar", ".foo"];
    for (const hostname of invalidHostnames) {
      expect(isValidHostname(hostname)).toBe(false);
    }
  });
});
