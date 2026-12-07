// smithy-typescript generated code
import type { MetadataBearer as __MetadataBearer } from "@smithy/types";

import { _ep0, _mw0, command } from "../commandBuilder";
import type { EventStreamInitialRequestInput, EventStreamInitialRequestOutput } from "../models/models_0";
import { EventStreamInitialRequest$ } from "../schemas/schemas_0";

/**
 * @public
 */
export type { __MetadataBearer };
/**
 * @public
 *
 * The input for {@link EventStreamInitialRequestCommand}.
 */
export interface EventStreamInitialRequestCommandInput extends EventStreamInitialRequestInput {}
/**
 * @public
 *
 * The output of {@link EventStreamInitialRequestCommand}.
 */
export interface EventStreamInitialRequestCommandOutput extends EventStreamInitialRequestOutput, __MetadataBearer {}

/**
 * @public
 *
 * @example
 * Use a bare-bones client and the command you need to make an API call.
 * ```javascript
 * import { RpcV2CborCorpusTestsClient, EventStreamInitialRequestCommand } from "@smithy/smithy-rpcv2-cbor-event-stream-schema"; // ES Modules import
 * // const { RpcV2CborCorpusTestsClient, EventStreamInitialRequestCommand } = require("@smithy/smithy-rpcv2-cbor-event-stream-schema"); // CommonJS import
 * // import type { RpcV2CborCorpusTestsClientConfig } from "@smithy/smithy-rpcv2-cbor-event-stream-schema";
 * const config = {}; // type is RpcV2CborCorpusTestsClientConfig
 * const client = new RpcV2CborCorpusTestsClient(config);
 * const input = { // EventStreamInitialRequestInput
 *   requestId: "STRING_VALUE",
 *   priority: Number("int"),
 *   events: { // RequestEventStream Union: only one key present
 *     sendMessage: { // SendMessageEvent
 *       content: "STRING_VALUE",
 *     },
 *     endStream: {},
 *   },
 * };
 * const command = new EventStreamInitialRequestCommand(input);
 * const response = await client.send(command);
 * // {};
 *
 * ```
 *
 * @param EventStreamInitialRequestCommandInput - {@link EventStreamInitialRequestCommandInput}
 * @returns {@link EventStreamInitialRequestCommandOutput}
 * @see {@link EventStreamInitialRequestCommandInput} for command's `input` shape.
 * @see {@link EventStreamInitialRequestCommandOutput} for command's `response` shape.
 * @see {@link RpcV2CborCorpusTestsClientResolvedConfig | config} for RpcV2CborCorpusTestsClient's `config` shape.
 *
 * @throws {@link RpcV2CborCorpusTestsServiceException}
 * <p>Base exception class for all service exceptions from RpcV2CborCorpusTests service.</p>
 *
 *
 */
export class EventStreamInitialRequestCommand extends command<EventStreamInitialRequestCommandInput, EventStreamInitialRequestCommandOutput>(
  _ep0,
  _mw0,
  "EventStreamInitialRequest",
  EventStreamInitialRequest$
) {
  /** @internal type navigation helper, not in runtime. */
  protected declare static __types: {
    api: {
      input: EventStreamInitialRequestInput;
      output: {};
    };
    sdk: {
      input: EventStreamInitialRequestCommandInput;
      output: EventStreamInitialRequestCommandOutput;
    };
  };
}
