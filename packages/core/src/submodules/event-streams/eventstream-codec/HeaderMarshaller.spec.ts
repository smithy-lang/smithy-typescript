import { fromUtf8, toUtf8 } from "@smithy/core/serde";
import type { MessageHeaders } from "@smithy/types";
import { describe, expect, test as it } from "vitest";

import { HeaderMarshaller } from "./HeaderMarshaller";
import { Int64 } from "./Int64";

describe("HeaderMarshaller", () => {
  const marshaller = new HeaderMarshaller(toUtf8, fromUtf8);
  const name = Uint8Array.from([0x04, 0xf0, 0x9f, 0xa6, 0x84]);

  const testCases: Array<[string, Uint8Array, MessageHeaders]> = [
    [
      "boolean true headers",
      Uint8Array.from([...name, 0]),
      {
        "🦄": {
          type: "boolean",
          value: true,
        },
      },
    ],
    [
      "boolean false headers",
      Uint8Array.from([...name, 1]),
      {
        "🦄": {
          type: "boolean",
          value: false,
        },
      },
    ],
    [
      "byte headers",
      Uint8Array.from([...name, 2, 0x7f]),
      {
        "🦄": {
          type: "byte",
          value: 127,
        },
      },
    ],
    [
      "short headers",
      Uint8Array.from([...name, 3, 0x7f, 0xff]),
      {
        "🦄": {
          type: "short",
          value: 32767,
        },
      },
    ],
    [
      "integer headers",
      Uint8Array.from([...name, 4, 0x7f, 0xff, 0xff, 0xff]),
      {
        "🦄": {
          type: "integer",
          value: 2147483647,
        },
      },
    ],
    [
      "long headers",
      Uint8Array.from([...name, 5, 0x00, 0x1f, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff]),
      {
        "🦄": {
          type: "long",
          value: new Int64(Uint8Array.from([0x00, 0x1f, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff])),
        },
      },
    ],
    [
      "binary headers",
      Uint8Array.from([...name, 6, 0x00, 0x08, 0xde, 0xad, 0xbe, 0xef, 0xca, 0xfe, 0xba, 0xbe]),
      {
        "🦄": {
          type: "binary",
          value: Uint8Array.from([0xde, 0xad, 0xbe, 0xef, 0xca, 0xfe, 0xba, 0xbe]),
        },
      },
    ],
    [
      "string headers",
      Uint8Array.from([
        ...name,
        7,
        0x00,
        0x2e,
        0xd8,
        0xaf,
        0xd8,
        0xb3,
        0xd8,
        0xaa,
        0xe2,
        0x80,
        0x8c,
        0xd9,
        0x86,
        0xd9,
        0x88,
        0xd8,
        0xb4,
        0xd8,
        0xaa,
        0xd9,
        0x87,
        0xe2,
        0x80,
        0x8c,
        0xd9,
        0x87,
        0xd8,
        0xa7,
        0x20,
        0xd9,
        0x86,
        0xd9,
        0x85,
        0xdb,
        0x8c,
        0xe2,
        0x80,
        0x8c,
        0xd8,
        0xb3,
        0xd9,
        0x88,
        0xd8,
        0xb2,
        0xd9,
        0x86,
        0xd8,
        0xaf,
      ]),
      {
        "🦄": {
          type: "string",
          value: "دست‌نوشته‌ها نمی‌سوزند",
        },
      },
    ],
    [
      "timestamp headers",
      Uint8Array.from([...name, 8, 0x00, 0x00, 0x01, 0x61, 0x97, 0x16, 0xac, 0xc2]),
      {
        "🦄": {
          type: "timestamp",
          value: new Date(1518658301122),
        },
      },
    ],
    [
      "UUID headers",
      Uint8Array.from([
        ...name,
        9,
        0xff,
        0xff,
        0xff,
        0xff,
        0xff,
        0xff,
        0xff,
        0xff,
        0xff,
        0xff,
        0xff,
        0xff,
        0xff,
        0xff,
        0xff,
        0xff,
      ]),
      {
        "🦄": {
          type: "uuid",
          value: "ffffffff-ffff-ffff-ffff-ffffffffffff",
        },
      },
    ],
    [
      "a sequence of headers",
      Uint8Array.from([
        0x04, 0xf0, 0x9f, 0xa6, 0x84, 0x06, 0x00, 0x04, 0xde, 0xad, 0xbe, 0xef, 0x04, 0xf0, 0x9f, 0x8f, 0x87, 0x00,
        0x04, 0xf0, 0x9f, 0x90, 0x8e, 0x07, 0x00, 0x07, 0xe2, 0x98, 0x83, 0xf0, 0x9f, 0x92, 0xa9, 0x04, 0xf0, 0x9f,
        0x90, 0xb4, 0x01,
      ]),
      {
        "🦄": {
          type: "binary",
          value: Uint8Array.from([0xde, 0xad, 0xbe, 0xef]),
        },
        "🏇": {
          type: "boolean",
          value: true,
        },
        "🐎": {
          type: "string",
          value: "☃💩",
        },
        "🐴": {
          type: "boolean",
          value: false,
        },
      },
    ],
  ];

  describe("#format", () => {
    for (const [description, encoded, decoded] of testCases) {
      it(`should format ${description}`, () => {
        expect(marshaller.format(decoded)).toEqual(encoded);
      });
    }

    it("should throw if it receives an invalid UUID", () => {
      expect(() =>
        marshaller.format({
          uuid: {
            type: "uuid",
            value: "foo",
          },
        })
      ).toThrowError("Invalid UUID received");
    });

    it("should reject an invalid timestamp instead of encoding the Unix epoch", () => {
      expect(() => marshaller.format({ time: { type: "timestamp", value: new Date(NaN) } })).toThrowError(
        "NaN must be finite to represent as an Int64"
      );
    });

    it.each([0, -1, 8640000000000000, -8640000000000000])("should round-trip timestamp %s", (milliseconds) => {
      const headers: MessageHeaders = { time: { type: "timestamp", value: new Date(milliseconds) } };
      const encoded = marshaller.format(headers);
      expect(marshaller.parse(new DataView(encoded.buffer))).toEqual(headers);
    });

    describe("size validation", () => {
      it("should format a 32767-byte string value", () => {
        expect(() => marshaller.format({ h: { type: "string", value: "a".repeat(32767) } })).not.toThrow();
      });

      it("should throw on a 32768-byte string value", () => {
        expect(() => marshaller.format({ h: { type: "string", value: "a".repeat(32768) } })).toThrowError(
          "@smithy/core/event-streams - header value (string) exceeds 32767 bytes: 32768"
        );
      });

      it("should throw on a 65536-byte string value", () => {
        expect(() => marshaller.format({ h: { type: "string", value: "a".repeat(65536) } })).toThrowError(
          "@smithy/core/event-streams - header value (string) exceeds 32767 bytes: 65536"
        );
      });

      it("should validate string byte length, not character count", () => {
        // "🦄" is 1 code point but 4 UTF-8 bytes; 8192 * 4 = 32768 bytes.
        expect(() => marshaller.format({ h: { type: "string", value: "🦄".repeat(8192) } })).toThrowError(
          "@smithy/core/event-streams - header value (string) exceeds 32767 bytes: 32768"
        );
      });

      it("should format a 32767-byte binary value", () => {
        expect(() => marshaller.format({ h: { type: "binary", value: new Uint8Array(32767) } })).not.toThrow();
      });

      it("should throw on a 32768-byte binary value", () => {
        expect(() => marshaller.format({ h: { type: "binary", value: new Uint8Array(32768) } })).toThrowError(
          "@smithy/core/event-streams - header value (binary) exceeds 32767 bytes: 32768"
        );
      });

      it("should throw on a 65536-byte binary value", () => {
        expect(() => marshaller.format({ h: { type: "binary", value: new Uint8Array(65536) } })).toThrowError(
          "@smithy/core/event-streams - header value (binary) exceeds 32767 bytes: 65536"
        );
      });

      it("should format a 255-byte header name", () => {
        expect(() => marshaller.format({ ["a".repeat(255)]: { type: "boolean", value: true } })).not.toThrow();
      });

      it("should throw on a 256-byte header name", () => {
        expect(() => marshaller.format({ ["a".repeat(256)]: { type: "boolean", value: true } })).toThrowError(
          "@smithy/core/event-streams - header name exceeds 255 bytes: 256"
        );
      });
    });
  });

  describe("#parse", () => {
    for (const [description, encoded, decoded] of testCases) {
      it(`should parse ${description}`, () => {
        expect(marshaller.parse(new DataView(encoded.buffer))).toEqual(decoded);
      });
    }

    it("should throw when unrecognized header types are encountered", () => {
      const header = Uint8Array.from([...name, 10]);

      expect(() => marshaller.parse(new DataView(header.buffer))).toThrowError("Unrecognized header type tag");
    });

    describe("bounds validation", () => {
      const outOfBounds = "@smithy/core/event-streams - header extends past the end of the header section";

      // Each header is followed by trailing bytes that sit outside the header section view.
      const truncatedCases: Array<[string, Uint8Array]> = [
        ["a header name", Uint8Array.from([0x05, 0x61, 0x62])],
        ["a long value", Uint8Array.from([...name, 5, 0x00, 0x00, 0x00])],
        ["a binary value", Uint8Array.from([...name, 6, 0x00, 0x0a, 0x01, 0x02, 0x03])],
        ["a string value", Uint8Array.from([...name, 7, 0x00, 0x0a, 0x61, 0x62, 0x63])],
        ["a timestamp value", Uint8Array.from([...name, 8, 0x00, 0x00, 0x00])],
        ["a uuid value", Uint8Array.from([...name, 9, 0xaa, 0xbb])],
      ];

      for (const [description, header] of truncatedCases) {
        it(`should throw when ${description} extends past the header section`, () => {
          const trailing = Uint8Array.from(Array(32).fill(0x58));
          const backing = new Uint8Array(header.byteLength + trailing.byteLength);
          backing.set(header);
          backing.set(trailing, header.byteLength);

          expect(() => marshaller.parse(new DataView(backing.buffer, 0, header.byteLength))).toThrowError(outOfBounds);
        });
      }

      it("should not read past a header section that is a view of a larger buffer", () => {
        const header = Uint8Array.from([...name, 7, 0x00, 0x10, 0x61, 0x62, 0x63]);
        const backing = new Uint8Array(8 + header.byteLength + 32).fill(0x58);
        backing.set(header, 8);

        expect(() => marshaller.parse(new DataView(backing.buffer, 8, header.byteLength))).toThrowError(outOfBounds);
      });

      it("should parse a value that ends exactly at the header section boundary", () => {
        const header = Uint8Array.from([...name, 7, 0x00, 0x03, 0x61, 0x62, 0x63]);
        const backing = new Uint8Array(header.byteLength + 8).fill(0x58);
        backing.set(header);

        expect(marshaller.parse(new DataView(backing.buffer, 0, header.byteLength))).toEqual({
          "🦄": { type: "string", value: "abc" },
        });
      });
    });
  });
});
