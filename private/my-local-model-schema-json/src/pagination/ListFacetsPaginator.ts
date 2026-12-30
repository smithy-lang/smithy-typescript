// smithy-typescript generated code
import { createPaginator } from "@smithy/core";
import type { ItemsPaginator } from "@smithy/types";

import { ListFacetsCommand, ListFacetsCommandInput, ListFacetsCommandOutput } from "../commands/ListFacetsCommand";
import type { FacetName } from "../models/enums";
import { XYZServiceClient } from "../XYZServiceClient";
import type { XYZServicePaginationConfiguration } from "./Interfaces";

/**
 * @public
 */
export const paginateListFacets: (
  config: XYZServicePaginationConfiguration,
  input: ListFacetsCommandInput,
  ...rest: any[]
) => ItemsPaginator<ListFacetsCommandOutput, [FacetName, Exclude<NonNullable<ListFacetsCommandOutput["facets"]>[FacetName], undefined>]> = createPaginator<
  XYZServicePaginationConfiguration,
  ListFacetsCommandInput,
  ListFacetsCommandOutput,
  [FacetName, Exclude<NonNullable<ListFacetsCommandOutput["facets"]>[FacetName], undefined>]
>(XYZServiceClient, ListFacetsCommand, "nextToken", "nextToken", "", "facets");
