import { PassThrough, type Readable } from "node:stream";

import { splitStream as splitWebStream } from "./splitStream.browser";
import { isBlob, isReadableStream } from "./stream-type-check";

/**
 * @internal
 * @param stream - to be split.
 * @returns stream split into two identical streams.
 */
export async function splitStream(stream: Readable): Promise<[Readable, Readable]>;
/**
 * @internal
 */
export async function splitStream(stream: ReadableStream): Promise<[ReadableStream, ReadableStream]>;
/**
 * @internal
 */
export async function splitStream(
  stream: Readable | ReadableStream
): Promise<[Readable | ReadableStream, Readable | ReadableStream]> {
  if (isReadableStream(stream) || isBlob(stream)) {
    return splitWebStream(stream);
  }
  const stream1 = new PassThrough();
  const stream2 = new PassThrough();
  stream.pipe(stream1);
  stream.pipe(stream2);
  // pipe() does not forward errors: without this listener a source error is unhandled
  // and both branches stay open forever. Destroy both so consumers observe the failure.
  stream.once("error", (err) => {
    stream1.destroy(err);
    stream2.destroy(err);
  });
  return [stream1, stream2];
}
