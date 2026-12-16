/*
 * Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
 * SPDX-License-Identifier: Apache-2.0
 */

import { HttpRequest } from "@smithy/core/protocols";
import type { StaticOperationSchema, StaticSimpleSchema, StaticStructureSchema } from "@smithy/types";
import { describe, expect, it, vi } from "vitest";

import { AwsRestJsonServerProtocol } from "../protocols-schema/layer-2-protocols/AwsRestJsonServerProtocol";
import { SchemaServiceHandler } from "../service-handler/SchemaServiceHandler";
import { validateServerSchema } from "./validateServerSchema";

const integer = (name: string): StaticSimpleSchema => [0, "test", name, { integer: 1 }, 1];
const choice: StaticSimpleSchema = [
  0,
  "test",
  "Choice",
  {
    enum: [
      ["rock", "paper", "scissors", "secret"],
      ["rock", "paper", "scissors"],
    ],
  },
  0,
];
const intEnum: StaticSimpleSchema = [0, "test", "IntEnum", { integer: 1, intEnum: [3, -2, 0] }, 1];
const dice: StaticStructureSchema = [3, "test", "Dice", 0, ["sides"], [[integer("Integer"), { range: [1, 6] }]]];
const nested: StaticStructureSchema = [
  3,
  "test",
  "Nested",
  0,
  ["payload"],
  [
    [
      3,
      "test",
      "Payload",
      0,
      ["items"],
      [[1, "test", "Items", 0, [3, "test", "Item", 0, ["quantity"], [integer("Integer")]]]],
    ],
  ],
];
const constraint = (path: string, suffix: string) =>
  `Value at '${path}' failed to satisfy constraint: Member ${suffix}`;

describe("server schema integer and enum validation", () => {
  it.each(["Byte", "Short", "Integer", "Long", "IntEnum"])("rejects fractional %s values", (name) => {
    for (const value of [2.5, 5.5, NaN, Infinity, -Infinity]) {
      expect(validateServerSchema(integer(name), value, "/value")).toEqual([
        constraint("/value", "must be an integer"),
      ]);
    }
  });

  it("preserves representable long values above the safe-integer boundary", () => {
    for (const value of [0, -0, -1, Number.MAX_SAFE_INTEGER, 2 ** 53, 2 ** 53 + 2]) {
      expect(validateServerSchema(integer("Long"), value)).toEqual([]);
    }
  });

  it("accepts fractional float and double values", () => {
    expect(validateServerSchema(1, 2.5)).toEqual([]);
    expect(validateServerSchema([0, "test", "Float", { range: [1, 6] }, 1], 5.5)).toEqual([]);
  });

  it("rejects fractional dice sides within range", () => {
    expect(validateServerSchema(dice, { sides: 2.5 })).toEqual([constraint("/sides", "must be an integer")]);
  });

  it("matches the official range message", () => {
    expect(validateServerSchema(dice, { sides: 7 })).toEqual([
      constraint("/sides", "must be between 1 and 6, inclusive"),
    ]);
  });

  it("rejects invalid enum values without exposing internal values or rejected data", () => {
    const expected = [constraint("/choice", "must satisfy enum value set: [paper, rock, scissors]")];
    for (const value of ["invalid", "toString", "__proto__", "x".repeat(10000)]) {
      expect(validateServerSchema(choice, value, "/choice")).toEqual(expected);
    }
    for (const value of ["rock", "paper", "scissors", "secret"]) {
      expect(validateServerSchema(choice, value)).toEqual([]);
    }
  });

  it("checks intEnum membership and sorts numeric values", () => {
    expect(validateServerSchema(intEnum, 4, "/choice")).toEqual([
      constraint("/choice", "must satisfy enum value set: [-2, 0, 3]"),
    ]);
    expect(validateServerSchema(intEnum, 2.5, "/choice")).toEqual([constraint("/choice", "must be an integer")]);
    for (const value of [-2, 0, 3]) {
      expect(validateServerSchema(intEnum, value)).toEqual([]);
    }
  });

  it("uses JSON pointers through nested structures and lists", () => {
    expect(validateServerSchema(nested, { payload: { items: [{ quantity: 5.5 }] } })).toEqual([
      constraint("/payload/items/0/quantity", "must be an integer"),
    ]);
  });

  it("checks enum map keys at the map path and escapes value paths", () => {
    const map: any = [2, "test", "Map", 0, choice, choice];
    expect(validateServerSchema(map, { invalid: "rock" }, "/map")).toEqual([
      constraint("/map", "must satisfy enum value set: [paper, rock, scissors]"),
    ]);
    expect(validateServerSchema([2, "test", "Values", 0, 0, integer("Integer")], { "a~/b": 5.5 }, "/map")).toEqual([
      constraint("/map/a~0~1b", "must be an integer"),
    ]);
  });

  it("checks enum members in unions and permits absent optional members", () => {
    const union: any = [4, "test", "Union", 0, ["first", "second"], [choice, choice]];
    expect(validateServerSchema(union, { first: "invalid" })).toEqual([
      constraint("/first", "must satisfy enum value set: [paper, rock, scissors]"),
    ]);
    expect(validateServerSchema(choice, null)).toEqual([]);
    expect(validateServerSchema(integer("Integer"), undefined)).toEqual([]);
  });
});

describe("local request validation", () => {
  async function request(input: StaticStructureSchema, data: object, validationEnabled = true) {
    const invoke = vi.fn(async () => ({}));
    const operation: StaticOperationSchema = [9, "test", "Test", { http: ["POST", "/test", 200] }, input, "unit"];
    const handler = new SchemaServiceHandler({
      protocols: [new AwsRestJsonServerProtocol({ defaultNamespace: "test" })],
      handlers: { Test: invoke },
      operationSchemas: [operation],
      validationEnabled,
    });
    const response = await handler.handle({
      request: new HttpRequest({
        method: "POST",
        path: "/test",
        headers: { "content-type": "application/json" },
        body: new TextEncoder().encode(JSON.stringify(data)),
      }),
      identity: {},
      userAttributes: new Map(),
    });
    return { response, invoke };
  }

  it.each([
    [dice, { sides: 2.5 }, "/sides", "must be an integer"],
    [
      [3, "test", "Game", 0, ["choice"], [choice]],
      { choice: "invalid" },
      "/choice",
      "must satisfy enum value set: [paper, rock, scissors]",
    ],
    [nested, { payload: { items: [{ quantity: 5.5 }] } }, "/payload/items/0/quantity", "must be an integer"],
    [dice, { sides: 7 }, "/sides", "must be between 1 and 6, inclusive"],
  ] as [StaticStructureSchema, object, string, string][])(
    "returns the standard exception for %j",
    async (schema, data, path, suffix) => {
      const { response, invoke } = await request(schema, data);
      const message = constraint(path, suffix);
      expect(response.statusCode).toBe(400);
      expect(response.headers["x-amzn-errortype"]).toBe("ValidationException");
      expect(JSON.parse(new TextDecoder().decode(response.body))).toEqual({
        message: `1 validation error detected. ${message}`,
        fieldList: [{ path, message }],
      });
      expect(invoke).not.toHaveBeenCalled();
    }
  );

  it("retains the explicit validation opt-out", async () => {
    const { response, invoke } = await request(dice, { sides: 2.5 }, false);
    expect(response.statusCode).toBe(200);
    expect(invoke).toHaveBeenCalledOnce();
  });
});
