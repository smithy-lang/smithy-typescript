import type { StaticOperationSchema } from "@smithy/types";
import { describe, expect, test as it } from "vitest";

import { operationFromStatic } from "./operation";

describe(operationFromStatic.name, () => {
  const op: StaticOperationSchema = [9, "ns", "GetThing", { http: ["GET", "/{Bucket}/{Key+}", 200] }, "unit", "unit"];

  it("returns the same object form for the same static schema", () => {
    const first = operationFromStatic(op);
    expect(first).toEqual({ namespace: "ns", name: "GetThing", traits: op[3], input: "unit", output: "unit" });
    expect(operationFromStatic(op)).toBe(first);
  });

  it("returns an empty operation for a missing static schema", () => {
    expect(operationFromStatic(undefined as any)).toEqual({
      namespace: undefined,
      name: undefined,
      traits: undefined,
      input: undefined,
      output: undefined,
    });
  });
});
