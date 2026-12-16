// smithy-typescript generated code
import type { MetadataBearer as __MetadataBearer } from "@smithy/types";

import { _ep0, _mw0, command } from "../commandBuilder";
import type { EventStreamRequestInput, EventStreamRequestOutput } from "../models/models_0";
import { EventStreamRequest$ } from "../schemas/schemas_0";

/**
 * @public
 */
export type { __MetadataBearer };
/**
 * @public
 *
 * The input for {@link EventStreamRequestCommand}.
 */
export interface EventStreamRequestCommandInput extends EventStreamRequestInput {}
/**
 * @public
 *
 * The output of {@link EventStreamRequestCommand}.
 */
export interface EventStreamRequestCommandOutput extends EventStreamRequestOutput, __MetadataBearer {}

/**
 * @public
 *
 * @example
 * Use a bare-bones client and the command you need to make an API call.
 * ```javascript
 * import { RpcV2CborCorpusTestsClient, EventStreamRequestCommand } from "@smithy/smithy-rpcv2-cbor-event-stream-schema"; // ES Modules import
 * // const { RpcV2CborCorpusTestsClient, EventStreamRequestCommand } = require("@smithy/smithy-rpcv2-cbor-event-stream-schema"); // CommonJS import
 * // import type { RpcV2CborCorpusTestsClientConfig } from "@smithy/smithy-rpcv2-cbor-event-stream-schema";
 * const config = {}; // type is RpcV2CborCorpusTestsClientConfig
 * const client = new RpcV2CborCorpusTestsClient(config);
 * const input = { // EventStreamRequestInput
 *   events: { // RequestEventStream Union: only one key present
 *     sendMessage: { // SendMessageEvent
 *       content: "STRING_VALUE",
 *     },
 *     endStream: {},
 *   },
 * };
 * const command = new EventStreamRequestCommand(input);
 * const response = await client.send(command);
 * // {};
 *
 * ```
 *
 * @param EventStreamRequestCommandInput - {@link EventStreamRequestCommandInput}
 * @returns {@link EventStreamRequestCommandOutput}
 * @see {@link EventStreamRequestCommandInput} for command's `input` shape.
 * @see {@link EventStreamRequestCommandOutput} for command's `response` shape.
 * @see {@link RpcV2CborCorpusTestsClientResolvedConfig | config} for RpcV2CborCorpusTestsClient's `config` shape.
 *
 * @throws {@link RpcV2CborCorpusTestsServiceException}
 * <p>Base exception class for all service exceptions from RpcV2CborCorpusTests service.</p>
 *
 *
 */
export class EventStreamRequestCommand extends command<EventStreamRequestCommandInput, EventStreamRequestCommandOutput>(
  _ep0,
  _mw0,
  "EventStreamRequest",
  EventStreamRequest$
) {
  /** @internal type navigation helper, not in runtime. */
  protected declare static __types: {
    api: {
      input: EventStreamRequestInput;
      output: {};
    };
    sdk: {
      input: EventStreamRequestCommandInput;
      output: EventStreamRequestCommandOutput;
    };
  };
}
