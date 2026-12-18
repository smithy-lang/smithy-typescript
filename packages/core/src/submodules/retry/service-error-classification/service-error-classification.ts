import type { SdkError } from "@smithy/types";

import {
  CLOCK_SKEW_ERROR_CODES,
  NODEJS_NETWORK_ERROR_CODES,
  NODEJS_TIMEOUT_ERROR_CODES,
  THROTTLING_ERROR_CODES,
  TRANSIENT_ERROR_CODES,
  TRANSIENT_ERROR_STATUS_CODES,
} from "./constants";

export const isRetryableByTrait = (error: SdkError) => error?.$retryable !== undefined;

/**
 * @deprecated use isClockSkewCorrectedError. This is only used in deprecated code.
 */
export const isClockSkewError = (error: SdkError) => CLOCK_SKEW_ERROR_CODES.includes(error.name);

/**
 * @returns whether the error resulted in a systemClockOffset aka clock skew correction.
 */
export const isClockSkewCorrectedError = (error: SdkError) => error.$metadata?.clockSkewCorrected;

/**
 * @returns whether the credentials that signed the request were invalidated, so a retry signs with refreshed credentials.
 */
export const isCredentialsInvalidatedError = (error: SdkError) => error.$metadata?.credentialsInvalidated;

/**
 *
 * @internal
 */
export const isBrowserNetworkError = (error: SdkError) => {
  const errorMessages = new Set([
    "Failed to fetch", // Chrome
    "NetworkError when attempting to fetch resource", // Firefox
    "The Internet connection appears to be offline", // Safari 16
    "Load failed", // Safari 17+
    "Network request failed", // `cross-fetch`
  ]);

  const isValid = error && error instanceof TypeError;

  if (!isValid) {
    return false;
  }

  return (
    errorMessages.has(error.message) ||
    // Firefox ends its message with a period: "NetworkError when attempting to fetch resource."
    error.message.startsWith("NetworkError when attempting to fetch resource")
  );
};

export const isThrottlingError = (error: SdkError) =>
  error.$metadata?.httpStatusCode === 429 ||
  THROTTLING_ERROR_CODES.includes(error.name) ||
  error.$retryable?.throttling == true;

/**
 * Though NODEJS_TIMEOUT_ERROR_CODES are platform specific, they are
 * included here because there is an error scenario with unknown root
 * cause where the NodeHttpHandler does not decorate the Error with
 * the name "TimeoutError" to be checked by the TRANSIENT_ERROR_CODES condition.
 *
 * Errors named "AbortError" are considered terminal. AbortSignal.timeout()
 * produces an underlying cause which would otherwise be considered retryable as
 * a TimeoutError.
 */
export const isTransientError = (error: SdkError, depth = 0): boolean =>
  error?.name !== "AbortError" &&
  (isRetryableByTrait(error) ||
    isClockSkewCorrectedError(error) ||
    isCredentialsInvalidatedError(error) ||
    (error.name === "InvalidSignatureException" && error.message?.includes("Signature expired")) ||
    TRANSIENT_ERROR_CODES.includes(error.name) ||
    NODEJS_TIMEOUT_ERROR_CODES.includes((error as { code?: string })?.code || "") ||
    NODEJS_NETWORK_ERROR_CODES.includes((error as { code?: string })?.code || "") ||
    TRANSIENT_ERROR_STATUS_CODES.includes(error.$metadata?.httpStatusCode || 0) ||
    isBrowserNetworkError(error) ||
    isNodeJsHttp2TransientError(error) ||
    (error.cause !== undefined && depth <= 10 && isTransientError(error.cause, depth + 1)));

export const isServerError = (error: SdkError) => {
  if (error.$metadata?.httpStatusCode !== undefined) {
    const statusCode = error.$metadata.httpStatusCode;
    if (500 <= statusCode && statusCode <= 599 && !isTransientError(error)) {
      return true;
    }
    return false;
  }
  return false;
};

/**
 * @internal
 */
export function isNodeJsHttp2TransientError(error: Error & { code?: string }): boolean {
  return error.code === "ERR_HTTP2_STREAM_ERROR" && error.message.includes("NGHTTP2_REFUSED_STREAM");
}
