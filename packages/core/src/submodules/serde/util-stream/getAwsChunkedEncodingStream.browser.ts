import type { Checksum, GetAwsChunkedEncodingStream, GetAwsChunkedEncodingStreamOptions, Hash } from "@smithy/types";

// fetch requires Uint8Array chunks in a ReadableStream request body.
const toBytes = (chunk: unknown, encoder: TextEncoder): Uint8Array => {
  if (chunk instanceof Uint8Array) {
    return chunk;
  }
  if (typeof chunk === "string") {
    return encoder.encode(chunk);
  }
  throw new TypeError(
    `aws-chunked encoding: unsupported stream chunk type ${(chunk as any)?.constructor?.name ?? typeof chunk}`
  );
};

/**
 * @internal
 */
export const getAwsChunkedEncodingStream: GetAwsChunkedEncodingStream<ReadableStream> = (
  readableStream: ReadableStream,
  options: GetAwsChunkedEncodingStreamOptions
) => {
  const { base64Encoder, bodyLengthChecker, checksumAlgorithmFn, checksumLocationName, streamHasher } = options;

  const checksumRequired =
    base64Encoder !== undefined &&
    bodyLengthChecker !== undefined &&
    checksumAlgorithmFn !== undefined &&
    checksumLocationName !== undefined &&
    // Unused here. Required for consistency with the Node.js implementation.
    streamHasher !== undefined;
  // Checksum the bytes actually sent; the browser streamHasher only reads Blobs.
  const hash: Checksum | Hash | undefined = checksumRequired ? new checksumAlgorithmFn!() : undefined;

  const encoder = new TextEncoder();
  // ToDo: Validate the ReadableStream and getReader() is accessible before calling.
  // ReactNative doesn't support ReadableStream. They might not be available in older browsers, or some polyfills.
  const reader = readableStream.getReader();
  return new ReadableStream({
    async pull(controller) {
      while (true) {
        const { value, done } = await reader.read();

        if (done) {
          controller.enqueue(encoder.encode(`0\r\n`));
          if (checksumRequired) {
            const checksum = base64Encoder!(await hash!.digest());
            controller.enqueue(encoder.encode(`${checksumLocationName}:${checksum}\r\n\r\n`));
          }
          controller.close();
          return;
        }

        const bytes = toBytes(value, encoder);
        // A zero-length chunk would terminate the body.
        if (bytes.byteLength === 0) {
          continue;
        }
        hash?.update(bytes);
        controller.enqueue(encoder.encode(`${bytes.byteLength.toString(16)}\r\n`));
        controller.enqueue(bytes);
        controller.enqueue(encoder.encode("\r\n"));
        return;
      }
    },
    async cancel(reason) {
      await reader.cancel(reason);
    },
  });
};
