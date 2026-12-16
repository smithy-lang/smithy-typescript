// @vitest-environment happy-dom
import type { ChecksumConstructor } from "@smithy/types";
import { afterEach, describe, expect, it, vi } from "vitest";

import { sha256HashVectors, sha256HmacVectors, toHex } from "../checksum.fixture";
import { Sha256Js } from "./Sha256Js";
import { Sha256WebCrypto } from "./Sha256WebCrypto";

describe("Sha256WebCrypto", () => {
  describe("hash vectors", () => {
    for (const [input, expected] of sha256HashVectors) {
      it(`should hash ${input.length} bytes to ${expected.slice(0, 16)}...`, async () => {
        const hash = new Sha256WebCrypto();
        hash.update(input);
        expect(toHex(await hash.digest())).toBe(expected);
      });
    }
  });

  describe("HMAC vectors (RFC 4231)", () => {
    for (const [key, data, expected] of sha256HmacVectors) {
      it(`should HMAC with ${key.length}-byte key to ${expected.slice(0, 16)}...`, async () => {
        const hash = new Sha256WebCrypto(key);
        hash.update(data);
        expect(toHex(await hash.digest())).toBe(expected);
      });
    }
  });

  it("should reset state", async () => {
    const hash = new Sha256WebCrypto();
    hash.update(Uint8Array.from([1, 2, 3]));
    hash.reset();
    hash.update(Uint8Array.from([97, 98, 99]));
    expect(toHex(await hash.digest())).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  });

  it("should be immune to caller buffer mutation", async () => {
    const hash = new Sha256WebCrypto();
    const buf = Uint8Array.from([97, 98, 99]);
    hash.update(buf);
    buf[0] = 0;
    expect(toHex(await hash.digest())).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  });

  it("should produce identical results to Sha256Js (pure JS)", async () => {
    const data = Uint8Array.from([10, 20, 30, 40, 50]);
    const js = new Sha256Js();
    js.update(data);
    const wc = new Sha256WebCrypto();
    wc.update(data);
    expect(await wc.digest()).toEqual(await js.digest());
  });

  describe("maxPendingBytes", () => {
    const MiB = 1024 * 1024;
    const bytes = (n: number) => Uint8Array.from({ length: n }, (_, i) => (i * 31) & 0xff);
    const expectedHash = async (data: Uint8Array, secret?: Uint8Array) => {
      const js = new Sha256Js(secret);
      js.update(data);
      return toHex(await js.digest());
    };

    afterEach(() => {
      vi.restoreAllMocks();
    });

    it("should use crypto.subtle below the default 8 MiB limit", async () => {
      const digest = vi.spyOn(globalThis.crypto.subtle, "digest");
      const data = bytes(8 * MiB - 1);
      const hash = new Sha256WebCrypto();
      hash.update(data);
      expect(toHex(await hash.digest())).toBe(await expectedHash(data));
      expect(digest).toHaveBeenCalledTimes(1);
    });

    it("should fall back to Sha256Js at the default 8 MiB limit", async () => {
      const digest = vi.spyOn(globalThis.crypto.subtle, "digest");
      const data = bytes(8 * MiB);
      const hash = new Sha256WebCrypto();
      hash.update(data);
      expect(toHex(await hash.digest())).toBe(await expectedHash(data));
      expect(digest).not.toHaveBeenCalled();
    });

    it("should fall back once a lower limit is reached across incremental updates", async () => {
      const digest = vi.spyOn(globalThis.crypto.subtle, "digest");
      const data = bytes(100);
      const hash = new Sha256WebCrypto(undefined, { maxPendingBytes: 64 });
      hash.update(data.subarray(0, 40));
      hash.update(data.subarray(40, 70));
      hash.update(data.subarray(70));
      expect(toHex(await hash.digest())).toBe(await expectedHash(data));
      expect(digest).not.toHaveBeenCalled();
    });

    it("should keep using crypto.subtle above 8 MiB with a higher limit", async () => {
      const digest = vi.spyOn(globalThis.crypto.subtle, "digest");
      const data = bytes(9 * MiB);
      const hash = new Sha256WebCrypto(undefined, { maxPendingBytes: Infinity });
      hash.update(data);
      expect(toHex(await hash.digest())).toBe(await expectedHash(data));
      expect(digest).toHaveBeenCalledTimes(1);
    });

    it("should use crypto.subtle just below a 16 MiB limit", async () => {
      const digest = vi.spyOn(globalThis.crypto.subtle, "digest");
      const data = bytes(16 * MiB - 1);
      const hash = new Sha256WebCrypto(undefined, { maxPendingBytes: 16 * MiB });
      hash.update(data);
      expect(toHex(await hash.digest())).toBe(await expectedHash(data));
      expect(digest).toHaveBeenCalledTimes(1);
    });

    it("should fall back to Sha256Js at a 16 MiB limit", async () => {
      const digest = vi.spyOn(globalThis.crypto.subtle, "digest");
      const data = bytes(16 * MiB);
      const hash = new Sha256WebCrypto(undefined, { maxPendingBytes: 16 * MiB });
      hash.update(data);
      expect(toHex(await hash.digest())).toBe(await expectedHash(data));
      expect(digest).not.toHaveBeenCalled();
    });

    it("should apply the limit to HMAC", async () => {
      const sign = vi.spyOn(globalThis.crypto.subtle, "sign");
      const key = bytes(32);
      const data = bytes(100);
      const hash = new Sha256WebCrypto(key, { maxPendingBytes: 64 });
      hash.update(data);
      expect(toHex(await hash.digest())).toBe(await expectedHash(data, key));
      expect(sign).not.toHaveBeenCalled();
    });

    it("should keep the configured limit after reset", async () => {
      const digest = vi.spyOn(globalThis.crypto.subtle, "digest");
      const data = bytes(100);
      const hash = new Sha256WebCrypto(undefined, { maxPendingBytes: 64 });
      hash.update(data);
      hash.reset();
      hash.update(data);
      expect(toHex(await hash.digest())).toBe(await expectedHash(data));
      expect(digest).not.toHaveBeenCalled();
    });

    it("should use the default when maxPendingBytes is explicitly undefined", async () => {
      const digest = vi.spyOn(globalThis.crypto.subtle, "digest");
      const data = bytes(100);
      const hash = new Sha256WebCrypto(undefined, { maxPendingBytes: undefined });
      hash.update(data);
      expect(toHex(await hash.digest())).toBe(await expectedHash(data));
      expect(digest).toHaveBeenCalledTimes(1);
    });

    for (const limit of [0, -1, -8 * MiB, Number.NEGATIVE_INFINITY]) {
      it(`should fall back to Sha256Js on the first update with maxPendingBytes of ${limit}`, async () => {
        const digest = vi.spyOn(globalThis.crypto.subtle, "digest");
        const data = bytes(1);
        const hash = new Sha256WebCrypto(undefined, { maxPendingBytes: limit });
        hash.update(data);
        expect(toHex(await hash.digest())).toBe(await expectedHash(data));
        expect(digest).not.toHaveBeenCalled();
      });
    }
  });

  describe("withOptions", () => {
    const bytes = (n: number) => Uint8Array.from({ length: n }, (_, i) => (i * 31) & 0xff);

    afterEach(() => {
      vi.restoreAllMocks();
    });

    it("should return a constructor that applies the options when called without them", async () => {
      const digest = vi.spyOn(globalThis.crypto.subtle, "digest");
      const data = bytes(100);
      const Configured: ChecksumConstructor = Sha256WebCrypto.withOptions({ maxPendingBytes: 64 });
      const hash = new Configured();
      hash.update(data);
      const js = new Sha256Js();
      js.update(data);
      expect(toHex(await hash.digest())).toBe(toHex(await js.digest()));
      expect(digest).not.toHaveBeenCalled();
    });

    it("should pass the secret through for HMAC", async () => {
      const key = bytes(32);
      const data = bytes(100);
      const hash = new (Sha256WebCrypto.withOptions({ maxPendingBytes: Infinity }))(key);
      hash.update(data);
      const js = new Sha256Js(key);
      js.update(data);
      expect(toHex(await hash.digest())).toBe(toHex(await js.digest()));
    });

    it("should return instances of the class it is called on", () => {
      class Custom extends Sha256WebCrypto {}
      const hash = new (Custom.withOptions({ maxPendingBytes: 64 }))();
      expect(hash).toBeInstanceOf(Custom);
      expect(hash).toBeInstanceOf(Sha256WebCrypto);
    });
  });
});
