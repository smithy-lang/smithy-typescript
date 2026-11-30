import type { QueryParameterBag } from "@smithy/types";
import { describe, expect, test as it } from "vitest";

import { parseQueryString } from "./parseQueryString";

describe("parseQueryString", () => {
  const testCases = new Map<string, QueryParameterBag>([
    [
      "?snap=cr%C3%A4ckle&snap=p%C3%B4p&fizz=buzz&quux",
      {
        snap: ["cräckle", "pôp"],
        fizz: "buzz",
        quux: null,
      },
    ],
    ["?", {}],
    ["?foo=", { foo: "" }],
    ["foo=bar&foo=baz&foo=quux", { foo: ["bar", "baz", "quux"] }],
    ["token=abc=", { token: "abc=" }],
    ["?token=abc==&mode=read", { token: "abc==", mode: "read" }],
    ["equation=left=middle=right", { equation: "left=middle=right" }],
    ["value==", { value: "=" }],
    ["=a=b", { "": "a=b" }],
    ["na%3Dme=a=b", { "na=me": "a=b" }],
    ["tag=one=two&tag=three==", { tag: ["one=two", "three=="] }],
    ["token=abc%3D%3D", { token: "abc==" }],
    ["flag&empty=&zero=0&false=false", { flag: null, empty: "", zero: "0", false: "false" }],
    ["formula=a+b", { formula: "a+b" }],
  ]);

  for (const [querystring, parsed] of testCases) {
    it(`should correctly parse ${querystring}`, () => {
      expect(parseQueryString(querystring)).toEqual(parsed);
    });
  }
});
