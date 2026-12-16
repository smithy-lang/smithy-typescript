import { Crc32 } from "@smithy/core/checksum";
import { hasOwn } from "@smithy/core/transport";
import { fromUtf8, toUtf8 } from "@smithy/core/serde";
import { describe, expect, test as it } from "vitest";

import { EventStreamCodec } from "./EventStreamCodec";
import { vectors } from "./TestVectors.fixture";

describe("eventstream parsing", () => {
  const eventStreamCodec = new EventStreamCodec(toUtf8, fromUtf8);

  for (const vectorName in vectors) {
    if (!hasOwn(vectors, vectorName)) {
      continue;
    }
    const vector = vectors[vectorName];
    it(`should handle the ${vectorName} test case`, () => {
      if (vector.expectation === "failure") {
        expect(() => eventStreamCodec.decode(vector.encoded)).toThrow();
      } else {
        expect(eventStreamCodec.encode(vector.decoded)).toEqual(vector.encoded);
        expect(eventStreamCodec.decode(vector.encoded)).toEqual(vector.decoded);
      }
    });
  }

  describe("header size validation", () => {
    it("should fail to encode a message with a too-long header value", () => {
      expect(() =>
        eventStreamCodec.encode({
          headers: {
            ":event-type": { type: "string", value: "x".repeat(65536) },
          },
          body: new Uint8Array(),
        })
      ).toThrowError("@smithy/core/event-streams - header value (string) exceeds 32767 bytes: 65536");
    });

    it("should fail to encode a message with a too-long header name", () => {
      expect(() =>
        eventStreamCodec.encode({
          headers: {
            ["x".repeat(256)]: { type: "boolean", value: true },
          },
          body: new Uint8Array(),
        })
      ).toThrowError("@smithy/core/event-streams - header name exceeds 255 bytes: 256");
    });
  });

  describe("header bounds validation", () => {
    const outOfBounds = "@smithy/core/event-streams - header extends past the end of the header section";

    const crc32 = (bytes: Uint8Array): number => {
      const checksum = new Crc32();
      checksum.update(bytes);
      return checksum.digestSync();
    };

    // Builds a message with correct lengths and checksums around raw header bytes.
    const message = (headers: Uint8Array, body: Uint8Array): Uint8Array => {
      const total = 16 + headers.byteLength + body.byteLength;
      const out = new Uint8Array(total);
      const view = new DataView(out.buffer);
      view.setUint32(0, total, false);
      view.setUint32(4, headers.byteLength, false);
      view.setUint32(8, crc32(out.subarray(0, 8)), false);
      out.set(headers, 12);
      out.set(body, 12 + headers.byteLength);
      view.setUint32(total - 4, crc32(out.subarray(0, total - 4)), false);
      return out;
    };

    // A string header named "x" whose declared value length is larger than the 3 bytes present.
    const oversizedStringHeader = Uint8Array.from([0x01, 0x78, 7, 0x00, 0x0a, 0x61, 0x62, 0x63]);

    it("should not read a header value into the message body", () => {
      const encoded = message(oversizedStringHeader, fromUtf8("PAYLOAD-12"));

      expect(() => eventStreamCodec.decode(encoded)).toThrowError(outOfBounds);
    });

    it("should not read a header value past the end of a message that is a view of a larger buffer", () => {
      const encoded = message(oversizedStringHeader, new Uint8Array());
      const backing = new Uint8Array(encoded.byteLength + 64).fill(0x58);
      backing.set(encoded);

      expect(() => eventStreamCodec.decode(backing.subarray(0, encoded.byteLength))).toThrowError(outOfBounds);
    });
  });
});
