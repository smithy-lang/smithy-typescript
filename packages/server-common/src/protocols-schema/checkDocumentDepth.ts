import { SerializationException } from "../validation/errors";

/**
 * Counts JSON containers without decoding UTF-8 or allocating the document.
 * JSON.parse remains responsible for syntax validation.
 * @internal
 */
export function checkJsonDepth(bytes: Uint8Array, maxDepth: number): void {
  let depth = 0;
  let inString = false;
  for (let i = 0; i < bytes.length; ++i) {
    const byte = bytes[i];
    if (inString) {
      if (byte === 0x5c) {
        ++i; // An escape consumes the next byte, including an escaped quote or backslash.
      } else if (byte === 0x22) {
        inString = false;
      }
    } else if (byte === 0x22) {
      inString = true;
    } else if (byte === 0x7b || byte === 0x5b) {
      if (++depth > maxDepth) {
        throw new SerializationException();
      }
    } else if (byte === 0x7d || byte === 0x5d) {
      if (--depth < 0) {
        throw new SerializationException();
      }
    }
  }
}
