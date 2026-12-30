import type { IncomingMessage, RequestOptions } from "node:http";
import { ProviderError } from "@smithy/core/config";

/**
 * @internal
 */
export async function httpRequest(options: RequestOptions): Promise<Buffer> {
  // Loaded on demand because importing node:http is slow, and most bundled applications never call this function.
  // The default export is used so that runtime request interception works.
  const http = await import("node:http");
  const node_http = http.default ?? http;

  return new Promise((resolve, reject) => {
    const req = node_http.request({
      method: "GET",
      ...options,
      // Node.js http module doesn't accept hostname with square brackets
      // Refs: https://github.com/nodejs/node/issues/39738
      hostname: options.hostname?.replace(/^\[(.+)\]$/, "$1"),
    });

    req.on("error", (err) => {
      reject(Object.assign(new ProviderError("Unable to connect to instance metadata service"), err));
      req.destroy();
    });

    req.on("timeout", () => {
      reject(new ProviderError("TimeoutError from instance metadata service"));
      req.destroy();
    });

    req.on("response", (res: IncomingMessage) => {
      const { statusCode = 400 } = res;
      if (statusCode < 200 || 300 <= statusCode) {
        reject(
          Object.assign(new ProviderError("Error response received from instance metadata service"), { statusCode })
        );
        req.destroy();
      }

      const chunks: Array<Buffer> = [];
      res.on("data", (chunk) => {
        chunks.push(chunk as Buffer);
      });
      // A connection that breaks after the headers emits "error" and not "end".
      res.on("error", (err) => {
        reject(Object.assign(new ProviderError("Unable to read response from instance metadata service"), err));
      });
      res.on("end", () => {
        resolve(Buffer.concat(chunks));
        req.destroy();
      });
    });

    req.end();
  });
}
