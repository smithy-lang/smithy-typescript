import { getSmithyContext, toEndpointV1 } from "@smithy/core/transport";
import type {
  EndpointBearer,
  HandlerExecutionContext,
  SerializeHandler,
  SerializeHandlerArguments,
  StaticOperationSchema,
} from "@smithy/types";

import { operationFromStatic } from "../schemas/operation";
import type { PreviouslyResolved } from "./schema-middleware-types";
import { createSerdeContext } from "./serdeContext";

/**
 * @internal
 */
export const schemaSerializationMiddleware =
  (config: PreviouslyResolved) =>
  (next: SerializeHandler<any, any>, context: HandlerExecutionContext) =>
  async (args: SerializeHandlerArguments<any>) => {
    const { operationSchema } = getSmithyContext(context) as {
      operationSchema: StaticOperationSchema;
    };

    const endpoint = context.endpointV2
      ? async () => toEndpointV1(context.endpointV2!)
      : (config as unknown as EndpointBearer).endpoint!;

    const request = await config.protocol.serializeRequest(
      operationFromStatic(operationSchema),
      args.input,
      createSerdeContext(config, context, endpoint)
    );
    return next({
      ...args,
      request,
    });
  };
