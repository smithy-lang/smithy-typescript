const TEXT_ENCODER = typeof TextEncoder == "function" ? new TextEncoder() : null;

/**
 * @internal
 */
export const calculateBodyLength = (body: any): number | undefined => {
  if (typeof body === "string") {
    if (TEXT_ENCODER) {
      return TEXT_ENCODER.encode(body).byteLength;
    }

    let len = body.length;

    for (let i = len - 1; i >= 0; i--) {
      const code = body.charCodeAt(i);
      if (code > 0x7f && code <= 0x7ff) {
        len++;
      } else if (code > 0x7ff && code <= 0xffff) {
        len += 2;
      }
      if (code >= 0xdc00 && code <= 0xdfff && i > 0) {
        const previous = body.charCodeAt(i - 1);
        if (previous >= 0xd800 && previous <= 0xdbff) {
          i--;
        }
      }
    }

    return len;
  } else if (typeof body.byteLength === "number") {
    // handles Uint8Array, ArrayBuffer, Buffer, and ArrayBufferView
    return body.byteLength;
  } else if (typeof body.size === "number") {
    // handles browser File object
    return body.size;
  }
  throw new Error(`Body Length computation failed for ${body}`);
};
