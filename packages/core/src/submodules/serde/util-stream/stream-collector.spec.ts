import http, { type IncomingMessage } from "node:http";
import type { AddressInfo } from "node:net";
import { Readable, type ReadableOptions } from "node:stream";
import { describe, expect, test as it, vi } from "vitest";

import { streamCollector } from "./stream-collector";

class ReadFromBuffers extends Readable {
  private buffersToRead: Buffer[];
  private numBuffersRead = 0;
  private errorAfter: number;

  constructor(options: ReadableOptions & { buffers: Buffer[]; errorAfter?: number }) {
    super(options);
    this.buffersToRead = options.buffers;
    this.errorAfter = typeof options.errorAfter === "number" ? options.errorAfter : -1;
  }

  _read() {
    if (this.errorAfter !== -1 && this.errorAfter === this.numBuffersRead) {
      this.emit("error", new Error("Mock Error"));
      return;
    }
    if (this.numBuffersRead >= this.buffersToRead.length) {
      return this.push(null);
    }
    return this.push(this.buffersToRead[this.numBuffersRead++]);
  }
}

describe("streamCollector (Node)", () => {
  it("returns a Uint8Array containing all data from a stream", async () => {
    const mockReadStream = new ReadFromBuffers({
      buffers: [Buffer.from("foo"), Buffer.from("bar"), Buffer.from("buzz")],
    });
    const result = await streamCollector(mockReadStream);
    expect(result).toEqual(new Uint8Array([102, 111, 111, 98, 97, 114, 98, 117, 122, 122]));
  });

  it("returns empty Uint8Array for empty stream", async () => {
    const stream = new ReadFromBuffers({ buffers: [] });
    const result = await streamCollector(stream);
    expect(result).toEqual(new Uint8Array(0));
  });

  it("propagates errors from the stream", async () => {
    const stream = new ReadFromBuffers({ buffers: [], errorAfter: 0 });
    await expect(streamCollector(stream)).rejects.toThrow("Mock Error");
  });

  it("rejects when the stream has failed before it is collected", async () => {
    const stream = new ReadFromBuffers({ buffers: [Buffer.from("foo")] });
    const failed = new Promise((resolve) => stream.once("error", resolve));
    stream.destroy(new Error("Mock Error"));
    await failed;
    await expect(streamCollector(stream)).rejects.toThrow("Mock Error");
  });

  it("rejects when the stream has ended and failed before it is collected", async () => {
    const stream = new Readable({ read() {} });
    const failed = new Promise((resolve) => stream.once("error", resolve));
    stream.push(null);
    stream.destroy(new Error("Mock Error"));
    await failed;
    await expect(streamCollector(stream)).rejects.toThrow("Mock Error");
  });

  it("collects a ReadableStream into Uint8Array", async () => {
    const stream = new ReadableStream({
      start(controller) {
        controller.enqueue(new Uint8Array([1, 2]));
        controller.enqueue(new Uint8Array([3, 4]));
        controller.close();
      },
    });
    const result = await streamCollector(stream);
    expect(result).toEqual(new Uint8Array([1, 2, 3, 4]));
  });

  it("collects a Blob into Uint8Array", async () => {
    const blob = new Blob([new Uint8Array([1, 2, 3, 4])]);
    const result = await streamCollector(blob);
    expect(result).toEqual(new Uint8Array([1, 2, 3, 4]));
  });

  it("returns empty Uint8Array for empty Blob", async () => {
    const blob = new Blob([]);
    const result = await streamCollector(blob);
    expect(result).toEqual(new Uint8Array(0));
  });

  it("returns an ended stream with nothing buffered without piping it", async () => {
    const stream = new Readable({ read() {} });
    stream.push(null);
    const pipe = vi.spyOn(stream, "pipe");
    const ended = new Promise((r) => stream.once("end", r));
    expect(await streamCollector(stream)).toEqual(new Uint8Array(0));
    await ended;
    expect(pipe).not.toHaveBeenCalled();
  });

  it("collects a lazy stream that has not pushed its data yet", async () => {
    const stream = Readable.from([Buffer.from("abc")]);
    expect(await streamCollector(stream)).toEqual(new Uint8Array([97, 98, 99]));
  });

  describe("IncomingMessage", () => {
    const withServer = async (
      fn: (send: (method: string) => Promise<IncomingMessage>) => Promise<void>,
      maxSockets = 1
    ) => {
      const server = http.createServer((req, res) => {
        res.setHeader("content-length", "5");
        res.end(req.method === "HEAD" ? undefined : "hello");
      });
      await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
      const { port } = server.address() as AddressInfo;
      const agent = new http.Agent({ keepAlive: true, maxSockets });
      const send = (method: string) =>
        new Promise<IncomingMessage>((resolve, reject) =>
          http
            .request({ host: "127.0.0.1", port, method, agent }, async (res) => {
              await new Promise((r) => setImmediate(r));
              resolve(res);
            })
            .on("error", reject)
            .end()
        );
      try {
        await fn(send);
      } finally {
        agent.destroy();
        await new Promise((r) => server.close(r));
      }
    };

    it("ends a complete HEAD response without collecting it, so its socket is reused", async () => {
      await withServer(async (send) => {
        const first = await send("HEAD");
        const socket = first.socket;
        expect(first.complete).toBe(true);
        const pipe = vi.spyOn(first, "pipe");
        const ended = new Promise((r) => first.once("end", r));
        expect(await streamCollector(first)).toEqual(new Uint8Array(0));
        await ended;
        expect(pipe).not.toHaveBeenCalled();
        const second = await send("HEAD");
        expect(second.socket).toBe(socket);
        await streamCollector(second);
      });
    });

    it("frees the socket of a HEAD response before resolving, so the next request reuses it", async () => {
      await withServer(async (send) => {
        const first = await send("HEAD");
        const socket = first.socket;
        await streamCollector(first);
        const second = await send("HEAD");
        expect(second.socket).toBe(socket);
        await streamCollector(second);
      }, Infinity);
    });

    it("collects the body of a complete GET response", async () => {
      await withServer(async (send) => {
        const res = await send("GET");
        expect(res.complete).toBe(true);
        expect(await streamCollector(res)).toEqual(new Uint8Array(Buffer.from("hello")));
      });
    });
  });
});
