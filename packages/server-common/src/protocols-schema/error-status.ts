import { NormalizedSchema } from "@smithy/core/schema";

import { resolveErrorSchema } from "./error-schema";

type ErrorStatus = {
  readonly $fault?: "client" | "server";
  readonly $metadata?: {
    readonly httpStatusCode?: number;
  };
  readonly statusCode?: number;
};

/**
 * Resolves an HTTP status code for a server error.
 *
 * Explicit runtime status codes take precedence over the modeled `httpError`
 * trait. Errors without either use the Smithy defaults for client and server
 * faults.
 *
 * @internal
 */
export const resolveErrorStatusCode = (
  error: unknown,
  schema = error !== null && typeof error === "object" ? resolveErrorSchema(error) : undefined
): number => {
  const status = error as ErrorStatus | undefined;
  const runtimeStatus = status?.$metadata?.httpStatusCode ?? status?.statusCode;
  if (typeof runtimeStatus === "number") {
    return runtimeStatus;
  }
  const traits = schema ? NormalizedSchema.of(schema).getOwnTraits() : undefined;
  if (typeof traits?.httpError === "number") {
    return traits.httpError;
  }
  return (status?.$fault ?? traits?.error) === "client" ? 400 : 500;
};
