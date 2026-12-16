// smithy-typescript generated code
import type { MetadataBearer as __MetadataBearer } from "@smithy/types";

import { _ep0, _mw0, command } from "../commandBuilder";
import type { EventStreamResponseStructPayloadInput, EventStreamResponseStructPayloadOutput } from "../models/models_0";
import { EventStreamResponseStructPayload$ } from "../schemas/schemas_0";

/**
 * @public
 */
export type { __MetadataBearer };
/**
 * @public
 *
 * The input for {@link EventStreamResponseStructPayloadCommand}.
 */
export interface EventStreamResponseStructPayloadCommandInput extends EventStreamResponseStructPayloadInput {}
/**
 * @public
 *
 * The output of {@link EventStreamResponseStructPayloadCommand}.
 */
export interface EventStreamResponseStructPayloadCommandOutput extends EventStreamResponseStructPayloadOutput, __MetadataBearer {}

/**
 * @public
 *
 * @example
 * Use a bare-bones client and the command you need to make an API call.
 * ```javascript
 * import { RpcV2CborCorpusTestsClient, EventStreamResponseStructPayloadCommand } from "@smithy/smithy-rpcv2-cbor-event-stream-schema"; // ES Modules import
 * // const { RpcV2CborCorpusTestsClient, EventStreamResponseStructPayloadCommand } = require("@smithy/smithy-rpcv2-cbor-event-stream-schema"); // CommonJS import
 * // import type { RpcV2CborCorpusTestsClientConfig } from "@smithy/smithy-rpcv2-cbor-event-stream-schema";
 * const config = {}; // type is RpcV2CborCorpusTestsClientConfig
 * const client = new RpcV2CborCorpusTestsClient(config);
 * const input = {};
 * const command = new EventStreamResponseStructPayloadCommand(input);
 * const response = await client.send(command);
 * // { // EventStreamResponseStructPayloadOutput
 * //   events: { // StructPayloadEventStream Union: only one key present
 * //     structPayloadEvent: { // StructPayloadEvent
 * //       contentType: "STRING_VALUE",
 * //       payload: { // SimpleStruct
 * //         stringMember: "STRING_VALUE",
 * //         integerMember: Number("int"),
 * //         booleanMember: true || false,
 * //       },
 * //     },
 * //   },
 * // };
 *
 * ```
 *
 * @param EventStreamResponseStructPayloadCommandInput - {@link EventStreamResponseStructPayloadCommandInput}
 * @returns {@link EventStreamResponseStructPayloadCommandOutput}
 * @see {@link EventStreamResponseStructPayloadCommandInput} for command's `input` shape.
 * @see {@link EventStreamResponseStructPayloadCommandOutput} for command's `response` shape.
 * @see {@link RpcV2CborCorpusTestsClientResolvedConfig | config} for RpcV2CborCorpusTestsClient's `config` shape.
 *
 * @throws {@link RpcV2CborCorpusTestsServiceException}
 * <p>Base exception class for all service exceptions from RpcV2CborCorpusTests service.</p>
 *
 *
 */
export class EventStreamResponseStructPayloadCommand extends command<EventStreamResponseStructPayloadCommandInput, EventStreamResponseStructPayloadCommandOutput>(
  _ep0,
  _mw0,
  "EventStreamResponseStructPayload",
  EventStreamResponseStructPayload$
) {
  /** @internal type navigation helper, not in runtime. */
  protected declare static __types: {
    api: {
      input: {};
      output: EventStreamResponseStructPayloadOutput;
    };
    sdk: {
      input: EventStreamResponseStructPayloadCommandInput;
      output: EventStreamResponseStructPayloadCommandOutput;
    };
  };
}
