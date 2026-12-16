// smithy-typescript generated code
import type { MetadataBearer as __MetadataBearer } from "@smithy/types";

import { _ep0, _mw0, command } from "../commandBuilder";
import type { DiscriminatedUnionStructure } from "../models/models_0";
import { DiscriminatedUnionOperation$ } from "../schemas/schemas_0";

/**
 * @public
 */
export type { __MetadataBearer };
/**
 * @public
 *
 * The input for {@link DiscriminatedUnionOperationCommand}.
 */
export interface DiscriminatedUnionOperationCommandInput extends DiscriminatedUnionStructure {}
/**
 * @public
 *
 * The output of {@link DiscriminatedUnionOperationCommand}.
 */
export interface DiscriminatedUnionOperationCommandOutput extends DiscriminatedUnionStructure, __MetadataBearer {}

/**
 * @public
 *
 * @example
 * Use a bare-bones client and the command you need to make an API call.
 * ```javascript
 * import { RpcV2JsonProtocolClient, DiscriminatedUnionOperationCommand } from "@smithy/smithy-rpcv2-json-schema"; // ES Modules import
 * // const { RpcV2JsonProtocolClient, DiscriminatedUnionOperationCommand } = require("@smithy/smithy-rpcv2-json-schema"); // CommonJS import
 * // import type { RpcV2JsonProtocolClientConfig } from "@smithy/smithy-rpcv2-json-schema";
 * const config = {}; // type is RpcV2JsonProtocolClientConfig
 * const client = new RpcV2JsonProtocolClient(config);
 * const input = { // DiscriminatedUnionStructure
 *   shape: { // DiscriminatedShape Union: only one key present
 *     circle: { // DiscriminatedCircle
 *       radius: Number("int"),
 *     },
 *     rectangle: { // DiscriminatedRectangle
 *       width: Number("int"),
 *       height: Number("int"),
 *     },
 *     frame: { // DiscriminatedFrame
 *       content: {//  Union: only one key present
 *         circle: {
 *           radius: Number("int"),
 *         },
 *         rectangle: {
 *           width: Number("int"),
 *           height: Number("int"),
 *         },
 *         frame: {
 *           content: "<DiscriminatedShape>",
 *         },
 *         labeled: { // DiscriminatedLabeled
 *           label: { // DiscriminatedLabel Union: only one key present
 *             text: "STRING_VALUE",
 *             code: Number("int"),
 *           },
 *         },
 *       },
 *     },
 *     labeled: {
 *       label: {//  Union: only one key present
 *         text: "STRING_VALUE",
 *         code: Number("int"),
 *       },
 *     },
 *   },
 *   defaultShape: { // DefaultDiscriminatedShape Union: only one key present
 *     circle: {
 *       radius: Number("int"),
 *     },
 *   },
 *   shapes: [ // DiscriminatedShapeList
 *     "<DiscriminatedShape>",
 *   ],
 * };
 * const command = new DiscriminatedUnionOperationCommand(input);
 * const response = await client.send(command);
 * // { // DiscriminatedUnionStructure
 * //   shape: { // DiscriminatedShape Union: only one key present
 * //     circle: { // DiscriminatedCircle
 * //       radius: Number("int"),
 * //     },
 * //     rectangle: { // DiscriminatedRectangle
 * //       width: Number("int"),
 * //       height: Number("int"),
 * //     },
 * //     frame: { // DiscriminatedFrame
 * //       content: {//  Union: only one key present
 * //         circle: {
 * //           radius: Number("int"),
 * //         },
 * //         rectangle: {
 * //           width: Number("int"),
 * //           height: Number("int"),
 * //         },
 * //         frame: {
 * //           content: "<DiscriminatedShape>",
 * //         },
 * //         labeled: { // DiscriminatedLabeled
 * //           label: { // DiscriminatedLabel Union: only one key present
 * //             text: "STRING_VALUE",
 * //             code: Number("int"),
 * //           },
 * //         },
 * //       },
 * //     },
 * //     labeled: {
 * //       label: {//  Union: only one key present
 * //         text: "STRING_VALUE",
 * //         code: Number("int"),
 * //       },
 * //     },
 * //   },
 * //   defaultShape: { // DefaultDiscriminatedShape Union: only one key present
 * //     circle: {
 * //       radius: Number("int"),
 * //     },
 * //   },
 * //   shapes: [ // DiscriminatedShapeList
 * //     "<DiscriminatedShape>",
 * //   ],
 * // };
 *
 * ```
 *
 * @param DiscriminatedUnionOperationCommandInput - {@link DiscriminatedUnionOperationCommandInput}
 * @returns {@link DiscriminatedUnionOperationCommandOutput}
 * @see {@link DiscriminatedUnionOperationCommandInput} for command's `input` shape.
 * @see {@link DiscriminatedUnionOperationCommandOutput} for command's `response` shape.
 * @see {@link RpcV2JsonProtocolClientResolvedConfig | config} for RpcV2JsonProtocolClient's `config` shape.
 *
 * @throws {@link RpcV2JsonProtocolServiceException}
 * <p>Base exception class for all service exceptions from RpcV2JsonProtocol service.</p>
 *
 *
 */
export class DiscriminatedUnionOperationCommand extends command<DiscriminatedUnionOperationCommandInput, DiscriminatedUnionOperationCommandOutput>(
  _ep0,
  _mw0,
  "DiscriminatedUnionOperation",
  DiscriminatedUnionOperation$
) {
  /** @internal type navigation helper, not in runtime. */
  protected declare static __types: {
    api: {
      input: DiscriminatedUnionStructure;
      output: DiscriminatedUnionStructure;
    };
    sdk: {
      input: DiscriminatedUnionOperationCommandInput;
      output: DiscriminatedUnionOperationCommandOutput;
    };
  };
}
