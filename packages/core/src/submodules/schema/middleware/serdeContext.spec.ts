import { describe, expect, test as it } from "vitest";

import { createSerdeContext } from "./serdeContext";

describe(createSerdeContext.name, () => {
  it("exposes config keys and lets the context and endpoint override them", () => {
    const endpoint = async () => ({ protocol: "https:", hostname: "localhost", path: "/" });
    const config = { a: 1, b: 2, endpoint: undefined };
    const context = createSerdeContext(config, { b: 3 } as any, endpoint);
    expect(context.a).toBe(1);
    expect(context.b).toBe(3);
    expect(context.endpoint).toBe(endpoint);
  });

  it("does not modify the config", () => {
    const config = { a: 1 };
    createSerdeContext(config, { a: 2 } as any);
    expect(config).toEqual({ a: 1 });
  });

  it("reads the live config", () => {
    const config: { a: number } = { a: 1 };
    const context = createSerdeContext(config, {});
    config.a = 2;
    expect(context.a).toBe(2);
    expect(Object.getPrototypeOf(context)).toBe(config);
  });
});
