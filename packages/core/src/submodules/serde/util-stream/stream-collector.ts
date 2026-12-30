import { Writable, type Readable } from "node:stream";
import type { ReadableStream as IReadableStream } from "node:stream/web";

import { concatBytes } from "../concatBytes";
import { collectBlob, collectReadableStream } from "./stream-collector.browser";
import { isBlob, isReadableStream } from "./stream-type-check";

/**
 * @internal
 */
export const streamCollector = (stream: Readable | IReadableStream | ReadableStream | Blob): Promise<Uint8Array> => {
  if (isBlob(stream)) {
    return collectBlob(stream);
  }
  if (isReadableStream(stream)) {
    return collectReadableStream(stream);
  }
  const nodeStream = stream as Readable & { _readableState?: { ended?: boolean } };
  // A stream that has pushed its end with nothing buffered, such as a HEAD response, only needs to end to free its socket.
  // CAUTION: _readableState is a Node internal. Without it, this falls through to the pipe below.
  // A stream that has already failed emits neither "end" nor "error" again, so it is left to the pipe below as well.
  if (nodeStream.readableLength === 0 && nodeStream._readableState?.ended && !nodeStream.errored) {
    if (nodeStream.readableEnded) {
      return Promise.resolve(new Uint8Array());
    }
    // CAUTION: resolve on "end", which releases a keep-alive socket. Resolving earlier lets the caller's next
    // request open another socket, which can reach a different server than the request before it.
    return new Promise((resolve, reject) => {
      nodeStream.once("end", () => resolve(new Uint8Array()));
      nodeStream.once("error", reject);
      nodeStream.resume();
    });
  }
  return new Promise((resolve, reject) => {
    const collector = new Collector();
    nodeStream.pipe(collector);
    nodeStream.on("error", (err: Error) => {
      collector.end();
      reject(err);
    });
    if (nodeStream.errored) {
      // "error" may have been emitted before the listener was attached, and is only emitted once.
      reject(nodeStream.errored);
    }
    collector.on("error", reject);
    collector.on("finish", function (this: Collector) {
      const bytes = concatBytes(this.bufferedBytes);
      resolve(bytes);
    });
  });
};

/**
 * @internal
 */
class Collector extends Writable {
  public readonly bufferedBytes: Buffer[] = [];
  _write(chunk: Buffer, encoding: string, callback: (err?: Error) => void) {
    this.bufferedBytes.push(chunk);
    callback();
  }
}
