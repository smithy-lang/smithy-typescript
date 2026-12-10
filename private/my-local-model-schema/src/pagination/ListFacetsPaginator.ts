// smithy-typescript generated code
import { createItemsPaginator, createPaginator } from "@smithy/core";
import type { Paginator } from "@smithy/types";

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
) => Paginator<ListFacetsCommandOutput> = createPaginator<
  XYZServicePaginationConfiguration,
  ListFacetsCommandInput,
  ListFacetsCommandOutput
>(XYZServiceClient, ListFacetsCommand, "nextToken", "nextToken", "");

/**
 * @public
 */
export const paginateListFacetsItems: (
  config: XYZServicePaginationConfiguration,
  input: ListFacetsCommandInput,
  ...rest: any[]
) => Paginator<[FacetName, Exclude<NonNullable<ListFacetsCommandOutput["facets"]>[FacetName], undefined>]> = createItemsPaginator<
  XYZServicePaginationConfiguration,
  ListFacetsCommandInput,
  [FacetName, Exclude<NonNullable<ListFacetsCommandOutput["facets"]>[FacetName], undefined>]
>(paginateListFacets, "facets");
