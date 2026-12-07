// smithy-typescript generated code
import type { MetadataBearer as __MetadataBearer } from "@smithy/types";

import { _ep0, _mw0, command } from "../commandBuilder";
import type { EventStreamErrorInput, EventStreamErrorOutput } from "../models/models_0";
import { EventStreamError$ } from "../schemas/schemas_0";

/**
 * @public
 */
export type { __MetadataBearer };
/**
 * @public
 *
 * The input for {@link EventStreamErrorCommand}.
 */
export interface EventStreamErrorCommandInput extends EventStreamErrorInput {}
/**
 * @public
 *
 * The output of {@link EventStreamErrorCommand}.
 */
export interface EventStreamErrorCommandOutput extends EventStreamErrorOutput, __MetadataBearer {}

/**
 * @public
 *
 * @example
 * Use a bare-bones client and the command you need to make an API call.
 * ```javascript
 * import { RpcV2CborCorpusTestsClient, EventStreamErrorCommand } from "@smithy/smithy-rpcv2-cbor-event-stream-schema"; // ES Modules import
 * // const { RpcV2CborCorpusTestsClient, EventStreamErrorCommand } = require("@smithy/smithy-rpcv2-cbor-event-stream-schema"); // CommonJS import
 * // import type { RpcV2CborCorpusTestsClientConfig } from "@smithy/smithy-rpcv2-cbor-event-stream-schema";
 * const config = {}; // type is RpcV2CborCorpusTestsClientConfig
 * const client = new RpcV2CborCorpusTestsClient(config);
 * const input = {};
 * const command = new EventStreamErrorCommand(input);
 * const response = await client.send(command);
 * // { // EventStreamErrorOutput
 * //   events: { // ErrorEventStream Union: only one key present
 * //     messageEvent: { // MessageEvent
 * //       content: "STRING_VALUE",
 * //       sequence: Number("int"),
 * //     },
 * //     streamError: { // StreamError
 * //       message: "STRING_VALUE",
 * //       code: Number("int"),
 * //     },
 * //   },
 * // };
 *
 * ```
 *
 * @param EventStreamErrorCommandInput - {@link EventStreamErrorCommandInput}
 * @returns {@link EventStreamErrorCommandOutput}
 * @see {@link EventStreamErrorCommandInput} for command's `input` shape.
 * @see {@link EventStreamErrorCommandOutput} for command's `response` shape.
 * @see {@link RpcV2CborCorpusTestsClientResolvedConfig | config} for RpcV2CborCorpusTestsClient's `config` shape.
 *
 * @throws {@link RpcV2CborCorpusTestsServiceException}
 * <p>Base exception class for all service exceptions from RpcV2CborCorpusTests service.</p>
 *
 *
 */
export class EventStreamErrorCommand extends command<EventStreamErrorCommandInput, EventStreamErrorCommandOutput>(
  _ep0,
  _mw0,
  "EventStreamError",
  EventStreamError$
) {
  /** @internal type navigation helper, not in runtime. */
  protected declare static __types: {
    api: {
      input: {};
      output: EventStreamErrorOutput;
    };
    sdk: {
      input: EventStreamErrorCommandInput;
      output: EventStreamErrorCommandOutput;
    };
  };
}
