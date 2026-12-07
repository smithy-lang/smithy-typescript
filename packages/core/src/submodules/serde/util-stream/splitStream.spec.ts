import { Readable } from "node:stream";
import { streamCollector as webStreamCollector } from "@smithy/fetch-http-handler";
import { streamCollector } from "@smithy/node-http-handler";
import { describe, expect, test as it } from "vitest";

import { splitStream } from "./splitStream";
import { splitStream as splitWebStream } from "./splitStream.browser";

describe(splitStream.name, () => {
  it("should split a node:Readable stream", async () => {
    const data = Buffer.from("abcd");

    const myStream = Readable.from(data);
    const [a, b] = await splitStream(myStream);

    const buffer1 = await streamCollector(a);
    const buffer2 = await streamCollector(b);

    expect(buffer1).toEqual(new Uint8Array([97, 98, 99, 100]));
    expect(buffer1).toEqual(buffer2);
  });
  it("should propagate a source error to both branches of a node:Readable split", async () => {
    const source = new Readable({ read() {} });
    const [a, b] = await splitStream(source);
    const failure = new Error("source failed");

    const results = Promise.allSettled([streamCollector(a), streamCollector(b)]);
    source.push("ab");
    source.destroy(failure);

    const [r1, r2] = await results;
    expect(r1).toMatchObject({ status: "rejected", reason: failure });
    expect(r2).toMatchObject({ status: "rejected", reason: failure });
  });
  it("should split a web:ReadableStream stream", async () => {
    if (typeof ReadableStream !== "undefined") {
      const inputChunks = [97, 98, 99, 100];

      const myStream = new ReadableStream({
        start(controller) {
          for (const inputChunk of inputChunks) {
            controller.enqueue(new Uint8Array([inputChunk]));
          }
          controller.close();
        },
      });

      const [a, b] = await splitWebStream(myStream);

      const bytes1 = await webStreamCollector(a);
      const bytes2 = await webStreamCollector(b);

      expect(bytes1).toEqual(new Uint8Array([97, 98, 99, 100]));
      expect(bytes1).toEqual(bytes2);
    }
  });
  it("should split a web:Blob", async () => {
    if (typeof Blob !== "undefined") {
      const inputChunks = [97, 98, 99, 100];

      const myBlob = new Blob([new Uint8Array(inputChunks)]);

      const [a, b] = await splitWebStream(myBlob);

      const bytes1 = await webStreamCollector(a);
      const bytes2 = await webStreamCollector(b);

      expect(bytes1).toEqual(new Uint8Array([97, 98, 99, 100]));
      expect(bytes1).toEqual(bytes2);
    }
  });
});
