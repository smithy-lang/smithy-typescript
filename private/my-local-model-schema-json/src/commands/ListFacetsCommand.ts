// smithy-typescript generated code
import type { MetadataBearer as __MetadataBearer } from "@smithy/types";

import { _ep3, _mw0, command } from "../commandBuilder";
import type { ListFacetsInput, ListFacetsOutput } from "../models/models_0";
import { ListFacets$ } from "../schemas/schemas_0";

/**
 * @public
 */
export type { __MetadataBearer };
/**
 * @public
 *
 * The input for {@link ListFacetsCommand}.
 */
export interface ListFacetsCommandInput extends ListFacetsInput {}
/**
 * @public
 *
 * The output of {@link ListFacetsCommand}.
 */
export interface ListFacetsCommandOutput extends ListFacetsOutput, __MetadataBearer {}

/**
 * @public
 *
 * @example
 * Use a bare-bones client and the command you need to make an API call.
 * ```javascript
 * import { XYZServiceClient, ListFacetsCommand } from "xyz-schema-json"; // ES Modules import
 * // const { XYZServiceClient, ListFacetsCommand } = require("xyz-schema-json"); // CommonJS import
 * // import type { XYZServiceClientConfig } from "xyz-schema-json";
 * const config = {}; // type is XYZServiceClientConfig
 * const client = new XYZServiceClient(config);
 * const input = { // ListFacetsInput
 *   nextToken: "STRING_VALUE",
 * };
 * const command = new ListFacetsCommand(input);
 * const response = await client.send(command);
 * // { // ListFacetsOutput
 * //   nextToken: "STRING_VALUE",
 * //   facets: { // FacetCounts
 * //     "<keys>": Number("int"),
 * //   },
 * // };
 *
 * ```
 *
 * @param ListFacetsCommandInput - {@link ListFacetsCommandInput}
 * @returns {@link ListFacetsCommandOutput}
 * @see {@link ListFacetsCommandInput} for command's `input` shape.
 * @see {@link ListFacetsCommandOutput} for command's `response` shape.
 * @see {@link XYZServiceClientResolvedConfig | config} for XYZServiceClient's `config` shape.
 *
 * @throws {@link MainServiceLinkedError} (client fault)
 *
 * @throws {@link XYZServiceSyntheticServiceException}
 *
 * Base exception class for all service exceptions from XYZService service.
 */
export class ListFacetsCommand extends command<ListFacetsCommandInput, ListFacetsCommandOutput>(
  _ep3,
  _mw0,
  "ListFacets",
  ListFacets$
) {
  /** @internal type navigation helper, not in runtime. */
  protected declare static __types: {
    api: {
      input: ListFacetsInput;
      output: ListFacetsOutput;
    };
    sdk: {
      input: ListFacetsCommandInput;
      output: ListFacetsCommandOutput;
    };
  };
}
