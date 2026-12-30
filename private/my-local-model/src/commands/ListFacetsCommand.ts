// smithy-typescript generated code
import { Command as $Command } from "@smithy/core/client";
import { getEndpointPlugin } from "@smithy/core/endpoints";
import { getSerdePlugin } from "@smithy/core/serde";
import type { MetadataBearer as __MetadataBearer } from "@smithy/types";

import { commonParams } from "../endpoint/EndpointParameters";
import type { ListFacetsInput, ListFacetsOutput } from "../models/models_0";
import { de_ListFacetsCommand, se_ListFacetsCommand } from "../protocols/Rpcv2cbor";
import type { ServiceInputTypes, ServiceOutputTypes, XYZServiceClientResolvedConfig } from "../XYZServiceClient";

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
 * import { XYZServiceClient, ListFacetsCommand } from "xyz"; // ES Modules import
 * // const { XYZServiceClient, ListFacetsCommand } = require("xyz"); // CommonJS import
 * // import type { XYZServiceClientConfig } from "xyz";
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
export class ListFacetsCommand extends $Command
  .classBuilder<
    ListFacetsCommandInput,
    ListFacetsCommandOutput,
    XYZServiceClientResolvedConfig,
    ServiceInputTypes,
    ServiceOutputTypes
  >()
  .ep(commonParams)
  .m(function (this: any, Command: any, cs: any, config: XYZServiceClientResolvedConfig, o: any) {
    return [
      getSerdePlugin(config, this.serialize, this.deserialize),
      getEndpointPlugin(config, Command.getEndpointParameterInstructions()),
    ];
  })
  .s("XYZService", "ListFacets", {})
  .n("XYZServiceClient", "ListFacetsCommand")
  .f(void 0, void 0)
  .ser(se_ListFacetsCommand)
  .de(de_ListFacetsCommand)
  .build() {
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
