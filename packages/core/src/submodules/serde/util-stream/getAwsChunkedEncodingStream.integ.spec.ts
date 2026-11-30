import { AwsCrc32, crc32 } from "@aws-crypto/crc32";
import { HttpRequest } from "@smithy/core/protocols";
import { FetchHttpHandler } from "@smithy/fetch-http-handler";
import { describe, expect, test as it } from "vitest";

import { getAwsChunkedEncodingStream } from "./getAwsChunkedEncodingStream.browser";

describe("aws-chunked ReadableStream body sent through FetchHttpHandler", () => {
  const checksumLocationName = "x-amz-checksum-crc32";

  const crc32Base64 = (data: Uint8Array) => {
    const digest = Buffer.alloc(4);
    digest.writeUInt32BE(crc32(data) >>> 0);
    return digest.toString("base64");
  };

  /**
   * Parses an aws-chunked body, asserting the framing.
   */
  const decodeAwsChunked = (wire: Buffer) => {
    const payload: Buffer[] = [];
    let offset = 0;
    const readLine = () => {
      const end = wire.indexOf("\r\n", offset);
      expect(end).toBeGreaterThanOrEqual(0);
      const line = wire.subarray(offset, end).toString("latin1");
      offset = end + 2;
      return line;
    };
    while (true) {
      const sizeLine = readLine();
      expect(sizeLine).toMatch(/^[0-9a-f]+$/);
      const size = parseInt(sizeLine, 16);
      if (size === 0) {
        break;
      }
      payload.push(wire.subarray(offset, offset + size));
      offset += size;
      expect(wire.subarray(offset, offset + 2).toString("latin1")).toBe("\r\n");
      offset += 2;
    }
    const trailers: string[] = [];
    while (true) {
      const line = readLine();
      if (line === "") {
        break;
      }
      trailers.push(line);
    }
    expect(offset).toBe(wire.length);
    return { payload: Buffer.concat(payload), trailers };
  };

  it("sends the source bytes and their checksum", async () => {
    const data = new Uint8Array(20_000);
    for (let i = 0; i < data.length; i++) {
      data[i] = (i * 7 + 0x80) & 0xff;
    }
    const text = "héllo wörld";
    const expected = Buffer.concat([data.subarray(0, 8192), Buffer.from(text, "utf8"), data.subarray(8192)]);

    const source = new ReadableStream({
      start(controller) {
        controller.enqueue(data.subarray(0, 8192));
        controller.enqueue(text);
        controller.enqueue(data.subarray(8192));
        controller.close();
      },
    });

    const body = getAwsChunkedEncodingStream(source, {
      base64Encoder: (bytes: Uint8Array) => Buffer.from(bytes).toString("base64"),
      bodyLengthChecker: () => 0,
      checksumAlgorithmFn: AwsCrc32,
      checksumLocationName,
      streamHasher: async () => new Uint8Array(4),
    });

    let wire: Buffer | undefined;
    const handler = new FetchHttpHandler({
      customFetch: async (input: RequestInfo | URL) => {
        wire = Buffer.from(await (input as Request).arrayBuffer());
        return new Response(null, { status: 200 });
      },
    });

    await handler.handle(
      new HttpRequest({
        method: "PUT",
        protocol: "https:",
        hostname: "bucket.s3.us-west-2.amazonaws.com",
        path: "/key",
        headers: { "content-encoding": "aws-chunked" },
        body,
      })
    );

    const { payload, trailers } = decodeAwsChunked(wire!);
    expect(Buffer.compare(payload, expected)).toBe(0);
    expect(trailers).toEqual([`${checksumLocationName}:${crc32Base64(expected)}`]);
  });
});
