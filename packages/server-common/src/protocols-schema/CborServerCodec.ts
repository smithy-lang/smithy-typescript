import { CborCodec, CborShapeDeserializer2 } from "@smithy/core/cbor";
import type { Schema } from "@smithy/types";
import { SerializationException } from "../validation/errors";

/**
 * Adds request validation without changing the client codec or its decoding path.
 * @internal
 */
export class CborServerCodec extends CborCodec {
  public constructor(private readonly maxNestingDepth: number) {
    super();
    if (!Number.isSafeInteger(maxNestingDepth) || maxNestingDepth < 1) {
      throw new RangeError("maxNestingDepth must be a positive safe integer.");
    }
  }

  public override createDeserializer(): CborShapeDeserializer2 {
    const deserializer = new CborServerDeserializer(this.maxNestingDepth);
    deserializer.setSerdeContext(this.serdeContext!);
    return deserializer;
  }
}

class CborServerDeserializer extends CborShapeDeserializer2 {
  public constructor(private readonly maxNestingDepth: number) {
    super();
  }

  public override read(schema: Schema, bytes: Uint8Array): any {
    validateRequest(bytes, this.maxNestingDepth);
    // Do not catch schema or application failures from the base decoder.
    return super.read(schema, bytes);
  }
}

type Frame = {
  major: number;
  remaining: number;
  seen: number;
  tag?: number;
  integerPair?: boolean;
};

/**
 * Iterative wire scan. The stack is bounded by the configured depth. Strings and
 * scalar bytes are skipped without decoding or allocating the document. Validate
 * the base decoder's string and tag expectations to keep both traversals aligned.
 */
function validateRequest(bytes: Uint8Array, maxDepth: number): void {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const stack: Frame[] = [{ major: -1, remaining: 1, seen: 0 }];
  let pos = 0;
  while (stack.length) {
    const parent = stack[stack.length - 1];
    if (parent.remaining === 0) {
      stack.pop();
      continue;
    }
    if (pos >= bytes.length) {
      throw new SerializationException();
    }
    if (bytes[pos] === 0xff && parent.remaining === Infinity) {
      if ((parent.major === 5 && parent.seen % 2 !== 0) || (parent.integerPair && parent.seen !== 2)) {
        throw new SerializationException();
      }
      ++pos;
      stack.pop();
      continue;
    }
    const head = bytes[pos++];
    const major = head >> 5;
    const minor = head & 31;
    const indefinite = minor === 31;
    if ((indefinite && (major < 2 || major > 5)) || (minor >= 28 && minor <= 30)) {
      throw new SerializationException();
    }
    const argumentStart = pos;
    let argument = minor;
    if (minor >= 24 && !indefinite) {
      const width = 2 ** (minor - 24);
      if (width > bytes.length - pos) {
        throw new SerializationException();
      }
      argument = 0;
      for (let i = 0; i < width; ++i) {
        argument = argument * 256 + bytes[pos++];
      }
    }

    // Smithy maps have definite text keys. Indefinite strings have definite chunks.
    if (
      (parent.major === 5 && parent.seen % 2 === 0 && (major !== 3 || indefinite)) ||
      ((parent.major === 2 || parent.major === 3) && (major !== parent.major || indefinite)) ||
      (parent.major === 6 && (parent.tag === 2 || parent.tag === 3) && (major !== 2 || indefinite)) ||
      (parent.major === 6 && parent.tag === 4 && major !== 4)
    ) {
      throw new SerializationException();
    }

    const epoch = parent.major === 6 && parent.tag === 1;
    if (epoch || parent.integerPair) {
      let numeric: number | undefined;
      if (major === 0 || major === 1) {
        numeric = major === 0 ? argument : -1 - argument;
      } else if (major === 7) {
        if (minor === 25) {
          const sign = argument & 0x8000 ? -1 : 1;
          const exponent = (argument >> 10) & 31;
          const fraction = argument & 1023;
          numeric = sign * (exponent === 0 ? fraction * 2 ** -24 : 2 ** (exponent - 15) * (1 + fraction / 1024));
          if (exponent === 31) {
            numeric = fraction ? NaN : sign * Infinity;
          }
        } else if (minor === 26) {
          numeric = view.getFloat32(argumentStart);
        } else if (minor === 27) {
          numeric = view.getFloat64(argumentStart);
        }
      }
      const bignum = major === 6 && (argument === 2 || argument === 3);
      if (
        (epoch &&
          (numeric === undefined || !Number.isFinite(numeric) || (major < 2 && argument > Number.MAX_SAFE_INTEGER))) ||
        (parent.integerPair && !bignum && (numeric === undefined || !Number.isInteger(numeric)))
      ) {
        throw new SerializationException();
      }
    }

    ++parent.seen;
    --parent.remaining;
    const container = major === 4 || major === 5 || major === 6 || (indefinite && (major === 2 || major === 3));
    if (container && stack.length > maxDepth) {
      throw new SerializationException();
    }
    if ((major === 2 || major === 3) && !indefinite) {
      if (argument > bytes.length - pos) {
        throw new SerializationException();
      }
      pos += argument;
    } else if (container) {
      const integerPair = parent.major === 6 && parent.tag === 4;
      const remaining = indefinite ? Infinity : major === 6 ? 1 : argument * (major === 5 ? 2 : 1);
      // Every child needs at least one byte. Reject impossible counts before base allocation.
      if ((!indefinite && remaining > bytes.length - pos) || (integerPair && !indefinite && argument !== 2)) {
        throw new SerializationException();
      }
      stack.push({ major, remaining, seen: 0, tag: major === 6 ? argument : undefined, integerPair });
    } else if (major === 7 && ![20, 21, 22, 23, 25, 26, 27].includes(minor)) {
      throw new SerializationException();
    }
  }
  if (pos !== bytes.length) {
    throw new SerializationException();
  }
}
