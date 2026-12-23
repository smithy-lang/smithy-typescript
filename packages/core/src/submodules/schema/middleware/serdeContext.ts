import type { EndpointBearer, HandlerExecutionContext } from "@smithy/types";

/**
 * CAUTION: the config keys are inherited, not own properties.
 *
 * @internal
 */
export const createSerdeContext = <T = any>(
  config: object,
  context: HandlerExecutionContext,
  endpoint?: EndpointBearer["endpoint"]
): T => {
  const serdeContext = Object.assign(Object.create(config), context);
  if (endpoint) {
    serdeContext.endpoint = endpoint;
  }
  return serdeContext;
};
