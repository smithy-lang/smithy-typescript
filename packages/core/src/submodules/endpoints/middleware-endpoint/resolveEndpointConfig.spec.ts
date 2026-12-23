import { describe, expect, test as it, vi } from "vitest";

import { resolveEndpointConfig } from "../index";

describe(resolveEndpointConfig.name, () => {
  it("maintains object custody", () => {
    const input = {
      tls: true,
      useFipsEndpoint: true,
      useDualstackEndpoint: true,
      endpointProvider: vi.fn(),
      urlParser: vi.fn(),
      region: async () => "us-east-1",
    };
    expect(resolveEndpointConfig(input)).toBe(input);
  });

  it("caches endpoints only when the config says so", () => {
    const base = { endpointProvider: vi.fn(), urlParser: vi.fn(), region: async () => "us-east-1" };
    expect(resolveEndpointConfig({ ...base }).cacheEndpoints).toBe(false);
    expect(resolveEndpointConfig({ ...base, cacheEndpoints: true }).cacheEndpoints).toBe(true);
  });
});
