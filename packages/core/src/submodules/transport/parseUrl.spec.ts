import type { Endpoint } from "@smithy/types";
import { describe, expect, test as it } from "vitest";

import { parseUrl } from "./parseUrl";

describe("parseUrl", () => {
  const testCases = new Map<string, Endpoint>([
    [
      "https://www.example.com/path/to%20the/file.ext?snap=cr%C3%A4ckle&snap=p%C3%B4p&fizz=buzz&quux",
      {
        protocol: "https:",
        hostname: "www.example.com",
        path: "/path/to%20the/file.ext",
        query: {
          snap: ["cräckle", "pôp"],
          fizz: "buzz",
          quux: null,
        },
      },
    ],
    [
      "http://example.com:54321",
      {
        protocol: "http:",
        hostname: "example.com",
        port: 54321,
        path: "/",
      },
    ],
    [
      "https://example.com?foo=bar",
      {
        protocol: "https:",
        hostname: "example.com",
        path: "/",
        query: { foo: "bar" },
      },
    ],
  ]);

  const testFunc = typeof URL !== "undefined" ? it : it.skip;

  for (const [url, parsed] of testCases) {
    testFunc(`should correctly parse ${url}`, () => {
      expect(parseUrl(url)).toEqual(parsed);
    });
  }

  for (const asUrlObject of [false, true]) {
    testFunc(`preserves query value delimiters from ${asUrlObject ? "URL objects" : "strings"}`, () => {
      const url = "https://example.com/path?token=abc==&tag=one=two&tag=last%3D&flag&empty=";
      expect(parseUrl(asUrlObject ? new URL(url) : url)).toEqual({
        protocol: "https:",
        hostname: "example.com",
        path: "/path",
        query: { token: "abc==", tag: ["one=two", "last="], flag: null, empty: "" },
      });
    });
  }
});
