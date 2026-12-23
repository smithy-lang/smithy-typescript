/**
 * Key under which resolved endpoint parameters carry a precomputed cache key.
 * Symbol.for lets duplicate copies of this package agree on the key.
 *
 * @internal
 */
export const ENDPOINT_KEY_HINT: unique symbol = Symbol.for("@smithy/core/endpoints/keyHint") as any;

/**
 * A cache key built from the values that stay the same for one operation of one client,
 * and the values the operation takes from its input.
 *
 * @internal
 */
export interface EndpointKeyHint {
  /**
   * Identifies the client's fixed values and the names below.
   */
  prefix: string;
  /**
   * Parameters that can differ between requests. The same array is used for each request of the operation.
   */
  names: string[];
  /**
   * The values of the names above as they were resolved.
   */
  values: unknown[];
}
