import { concatBytes, toUint8Array } from "@smithy/core/serde";
import type { Checksum, SourceData } from "@smithy/types";

import {
  type ResolvedShaWebCryptoOptions,
  resolveShaWebCryptoOptions,
  type ShaWebCryptoOptions,
} from "../ShaWebCryptoOptions";
import { Sha256Js } from "./Sha256Js";

const { digest, sign, importKey } = globalThis?.crypto?.subtle ?? {};
const subtle: SubtleCrypto | undefined =
  typeof digest === "function" && typeof sign === "function" && typeof importKey === "function"
    ? globalThis.crypto.subtle
    : undefined;

/**
 * SHA-256 using the Web Crypto API (crypto.subtle) when available,
 * falling back to the pure JS implementation.
 *
 * Caution: this implementation is forced to buffer the data entirely.
 * Use the pure-JS or Sha256Node implementations for large streaming data.
 * @public
 */
export class Sha256WebCrypto implements Checksum {
  public readonly digestLength = 32 as const;
  private readonly secret?: Uint8Array;
  private pending: Uint8Array[] = [];
  private pendingBytes = 0;
  private fallback?: Sha256Js;
  private finished = false;
  private readonly options: ResolvedShaWebCryptoOptions;

  /**
   * Returns a constructor that applies `options` to every instance, for callers
   * that construct checksums themselves with only a secret, such as the
   * `checksumAlgorithms` client config:
   *
   * ```ts
   * new S3Client({
   *   checksumAlgorithms: { SHA256: Sha256WebCrypto.withOptions({ maxPendingBytes: 64 * 1024 * 1024 }) },
   * });
   * ```
   *
   * Options are validated here rather than on first use.
   */
  public static withOptions(options: ShaWebCryptoOptions): new (secret?: SourceData) => Sha256WebCrypto {
    const resolved = resolveShaWebCryptoOptions(options);
    return class extends this {
      public constructor(secret?: SourceData) {
        super(secret, resolved);
      }
    };
  }

  public constructor(secret?: SourceData, options?: ShaWebCryptoOptions) {
    if (secret) {
      this.secret = toUint8Array(secret);
    }
    this.options = resolveShaWebCryptoOptions(options);
  }

  public update(data: Uint8Array): void {
    if (this.finished) {
      throw new Error("Attempted to update an already finished HMAC.");
    }
    if (this.fallback) {
      this.fallback.update(data);
      return;
    }

    this.pending.push(data.slice());
    this.pendingBytes += data.byteLength;

    if (this.pendingBytes >= this.options.maxPendingBytes) {
      this.switchToFallback();
    }
  }

  public async digest(): Promise<Uint8Array> {
    if (this.fallback) {
      return this.fallback.digest();
    }

    if (this.secret && this.finished) {
      throw new Error("Attempted to digest an already finished HMAC.");
    }

    const data = concatBytes(this.pending);
    if (subtle) {
      if (this.secret) {
        this.finished = true;
        const key = await subtle.importKey(
          "raw",
          // TODO(TS6): use Uint8Array<ArrayBuffer> for this.secret to remove cast
          // after dropping support for TS < 5.7.
          this.secret as unknown as BufferSource,
          { name: "HMAC", hash: "SHA-256" },
          false,
          ["sign"]
        );
        // TODO(TS6): type concatBytes return as Uint8Array<ArrayBuffer> to remove cast
        // after dropping support for TS < 5.7.
        const sig = await subtle.sign("HMAC", key, data as unknown as BufferSource);
        return new Uint8Array(sig);
      }

      // TODO(TS6): type concatBytes return as Uint8Array<ArrayBuffer> to remove cast
      // after dropping support for TS < 5.7.
      const hash = await subtle.digest("SHA-256", data as unknown as BufferSource);
      return new Uint8Array(hash);
    }

    const sha256 = new Sha256Js(this.secret);
    sha256.update(data);
    return sha256.digest();
  }

  public reset(): void {
    this.pending = [];
    this.pendingBytes = 0;
    this.fallback = undefined;
    this.finished = false;
  }

  private switchToFallback(): void {
    const sha256Js = new Sha256Js(this.secret);
    for (const chunk of this.pending) {
      sha256Js.update(chunk);
    }
    this.fallback = sha256Js;
    this.pending = [];
    this.pendingBytes = 0;
  }
}
