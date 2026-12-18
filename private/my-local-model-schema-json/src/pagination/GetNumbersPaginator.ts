// smithy-typescript generated code
import { createPaginator } from "@smithy/core";
import type { ItemsPaginator } from "@smithy/types";

import { GetNumbersCommand, GetNumbersCommandInput, GetNumbersCommandOutput } from "../commands/GetNumbersCommand";
import { XYZServiceClient } from "../XYZServiceClient";
import type { XYZServicePaginationConfiguration } from "./Interfaces";

/**
 * @public
 */
export const paginateGetNumbers: (
  config: XYZServicePaginationConfiguration,
  input: GetNumbersCommandInput,
  ...rest: any[]
) => ItemsPaginator<GetNumbersCommandOutput, NonNullable<GetNumbersCommandOutput["numbers"]>[number]> = createPaginator<
  XYZServicePaginationConfiguration,
  GetNumbersCommandInput,
  GetNumbersCommandOutput,
  NonNullable<GetNumbersCommandOutput["numbers"]>[number]
>(XYZServiceClient, GetNumbersCommand, "startToken", "nextToken", "maxResults", "numbers");
