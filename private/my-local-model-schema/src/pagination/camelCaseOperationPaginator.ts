// smithy-typescript generated code
import { createPaginator } from "@smithy/core";
import type { ItemsPaginator } from "@smithy/types";

import {
  CamelCaseOperationCommand,
  CamelCaseOperationCommandInput,
  CamelCaseOperationCommandOutput,
} from "../commands/CamelCaseOperationCommand";
import { XYZServiceClient } from "../XYZServiceClient";
import type { XYZServicePaginationConfiguration } from "./Interfaces";

/**
 * @public
 */
export const paginatecamelCaseOperation: (
  config: XYZServicePaginationConfiguration,
  input: CamelCaseOperationCommandInput,
  ...rest: any[]
) => ItemsPaginator<CamelCaseOperationCommandOutput, NonNullable<CamelCaseOperationCommandOutput["results"]>[number]> = createPaginator<
  XYZServicePaginationConfiguration,
  CamelCaseOperationCommandInput,
  CamelCaseOperationCommandOutput,
  NonNullable<CamelCaseOperationCommandOutput["results"]>[number]
>(XYZServiceClient, CamelCaseOperationCommand, "token", "token", "", "results");
