import { describe, expect, test as it } from "vitest";

import { EndpointCache } from "./EndpointCache";
import { ENDPOINT_KEY_HINT } from "./endpointKeyHint";

describe(EndpointCache.name, () => {
  const endpoint1: any = {};
  const endpoint2: any = {};

  it("should store and retrieve items", () => {
    const cache = new EndpointCache({
      size: 50,
      params: ["A", "B", "C"],
    });

    expect(cache.get({ A: "b", B: "b" }, () => endpoint1)).toBe(endpoint1);
    expect(cache.get({ A: "b", B: "b" }, () => endpoint1)).toBe(endpoint1);
    expect(cache.get({ A: "b", B: "b", C: "c" }, () => endpoint1)).toBe(endpoint1);
    expect(cache.get({ A: "b", B: "b", C: "c" }, () => endpoint1)).toBe(endpoint1);
    expect(cache.get({ A: "b", B: "b", C: "cc" }, () => endpoint2)).toBe(endpoint2);
    expect(cache.get({ A: "b", B: "b", C: "cc" }, () => endpoint2)).toBe(endpoint2);

    expect(cache.size()).toEqual(3);
  });

  it("should accept a custom parameter list", () => {
    const cache = new EndpointCache({
      size: 50,
      params: ["A", "B"],
    });

    expect(cache.get({ A: "b", B: "b" }, () => endpoint1)).toBe(endpoint1);
    expect(cache.get({ A: "b", B: "b", C: "c" }, () => endpoint1)).toBe(endpoint1);
    expect(cache.get({ A: "b", B: "b", C: "cc" }, () => endpoint2)).toBe(endpoint1);

    expect(cache.size()).toEqual(1);
  });

  it("bypasses caching if param values include the cache key delimiter", () => {
    const cache = new EndpointCache({
      size: 50,
      params: ["A", "B"],
    });

    expect(cache.get({ A: "b", B: "aaa|;aaa" }, () => endpoint1)).toBe(endpoint1);
    expect(cache.size()).toEqual(0);
  });

  it("bypasses caching if param list is empty", () => {
    const cache = new EndpointCache({
      size: 50,
      params: [],
    });

    expect(cache.get({ A: "b", B: "b" }, () => endpoint1)).toBe(endpoint1);
    expect(cache.size()).toEqual(0);
  });

  it("bypasses caching if no param list is supplied", () => {
    const cache = new EndpointCache({
      size: 50,
    });

    expect(cache.get({ A: "b", B: "b" }, () => endpoint1)).toBe(endpoint1);
    expect(cache.size()).toEqual(0);
  });

  it("distinguishes an empty-string param from an absent one", () => {
    const cache = new EndpointCache({
      size: 50,
      params: ["A", "B"],
    });

    expect(cache.get({ A: "b", B: "" }, () => endpoint1)).toBe(endpoint1);
    expect(cache.get({ A: "b" }, () => endpoint2)).toBe(endpoint2);
    expect(cache.get({ A: "b", B: "" }, () => endpoint2)).toBe(endpoint1);
    expect(cache.get({ A: "b" }, () => endpoint1)).toBe(endpoint2);

    expect(cache.size()).toEqual(2);
  });

  it("should be an LRU cache", () => {
    const cache = new EndpointCache({
      size: 5,
      params: ["A", "B"],
    });

    for (let i = 0; i < 50; ++i) {
      cache.get({ A: "b", B: "b" + i }, () => endpoint1);
    }

    const size = cache.size();
    expect(size).toBeLessThan(16);
    expect(cache.get({ A: "b", B: "b49" }, () => endpoint2)).toBe(endpoint1);
    expect(cache.size()).toEqual(size);

    expect(cache.get({ A: "b", B: "b1" }, () => endpoint2)).toBe(endpoint2);
    expect(cache.size()).toEqual(size + 1);
  });

  describe("key hints", () => {
    const names = ["Bucket", "Key"];
    const hinted = (prefix: string, Bucket: string, Key: string, extra: Record<string, unknown> = {}) => ({
      Bucket,
      Key,
      ...extra,
      [ENDPOINT_KEY_HINT]: { prefix, names, values: [Bucket, Key] },
    });

    it("keys on the cache parameters among the hinted values and keeps clients apart by prefix", () => {
      const cache = new EndpointCache({ size: 50, params: ["Bucket", "Region"] });

      expect(cache.get(hinted("us", "a", "k1"), () => endpoint1)).toBe(endpoint1);
      expect(cache.get(hinted("us", "a", "k2"), () => endpoint2)).toBe(endpoint1);
      expect(cache.get(hinted("eu", "a", "k1"), () => endpoint2)).toBe(endpoint2);
      expect(cache.size()).toEqual(2);
    });

    it("falls back to hashing when a parameter no longer has the hinted value", () => {
      const cache = new EndpointCache({ size: 50, params: ["Bucket", "Region"] });
      const params: any = hinted("us", "a", "k", { Region: "r" });
      params.Bucket = "changed";

      expect(cache.get(params, () => endpoint1)).toBe(endpoint1);
      expect(cache.get({ Bucket: "changed", Region: "r" }, () => endpoint2)).toBe(endpoint1);
    });

    it("bypasses the hint when a value includes the cache key delimiter", () => {
      const cache = new EndpointCache({ size: 50, params: ["Bucket"] });

      expect(cache.get(hinted("us", "a|;b", "k"), () => endpoint1)).toBe(endpoint1);
      expect(cache.size()).toEqual(0);
    });
  });
});
