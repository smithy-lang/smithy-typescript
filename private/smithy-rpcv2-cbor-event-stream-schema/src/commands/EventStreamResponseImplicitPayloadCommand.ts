// smithy-typescript generated code
import type { MetadataBearer as __MetadataBearer } from "@smithy/types";

import { _ep0, _mw0, command } from "../commandBuilder";
import type {
  EventStreamResponseImplicitPayloadInput,
  EventStreamResponseImplicitPayloadOutput,
} from "../models/models_0";
import { EventStreamResponseImplicitPayload$ } from "../schemas/schemas_0";

/**
 * @public
 */
export type { __MetadataBearer };
/**
 * @public
 *
 * The input for {@link EventStreamResponseImplicitPayloadCommand}.
 */
export interface EventStreamResponseImplicitPayloadCommandInput extends EventStreamResponseImplicitPayloadInput {}
/**
 * @public
 *
 * The output of {@link EventStreamResponseImplicitPayloadCommand}.
 */
export interface EventStreamResponseImplicitPayloadCommandOutput extends EventStreamResponseImplicitPayloadOutput, __MetadataBearer {}

/**
 * @public
 *
 * @example
 * Use a bare-bones client and the command you need to make an API call.
 * ```javascript
 * import { RpcV2CborCorpusTestsClient, EventStreamResponseImplicitPayloadCommand } from "@smithy/smithy-rpcv2-cbor-event-stream-schema"; // ES Modules import
 * // const { RpcV2CborCorpusTestsClient, EventStreamResponseImplicitPayloadCommand } = require("@smithy/smithy-rpcv2-cbor-event-stream-schema"); // CommonJS import
 * // import type { RpcV2CborCorpusTestsClientConfig } from "@smithy/smithy-rpcv2-cbor-event-stream-schema";
 * const config = {}; // type is RpcV2CborCorpusTestsClientConfig
 * const client = new RpcV2CborCorpusTestsClient(config);
 * const input = {};
 * const command = new EventStreamResponseImplicitPayloadCommand(input);
 * const response = await client.send(command);
 * // { // EventStreamResponseImplicitPayloadOutput
 * //   events: { // ImplicitPayloadEventStream Union: only one key present
 * //     dataEvent: { // ImplicitPayloadEvent
 * //       requestId: "STRING_VALUE",
 * //       content: "STRING_VALUE",
 * //       count: Number("int"),
 * //       nested: { // SimpleStruct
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
 * @param EventStreamResponseImplicitPayloadCommandInput - {@link EventStreamResponseImplicitPayloadCommandInput}
 * @returns {@link EventStreamResponseImplicitPayloadCommandOutput}
 * @see {@link EventStreamResponseImplicitPayloadCommandInput} for command's `input` shape.
 * @see {@link EventStreamResponseImplicitPayloadCommandOutput} for command's `response` shape.
 * @see {@link RpcV2CborCorpusTestsClientResolvedConfig | config} for RpcV2CborCorpusTestsClient's `config` shape.
 *
 * @throws {@link RpcV2CborCorpusTestsServiceException}
 * <p>Base exception class for all service exceptions from RpcV2CborCorpusTests service.</p>
 *
 *
 */
export class EventStreamResponseImplicitPayloadCommand extends command<EventStreamResponseImplicitPayloadCommandInput, EventStreamResponseImplicitPayloadCommandOutput>(
  _ep0,
  _mw0,
  "EventStreamResponseImplicitPayload",
  EventStreamResponseImplicitPayload$
) {
  /** @internal type navigation helper, not in runtime. */
  protected declare static __types: {
    api: {
      input: {};
      output: EventStreamResponseImplicitPayloadOutput;
    };
    sdk: {
      input: EventStreamResponseImplicitPayloadCommandInput;
      output: EventStreamResponseImplicitPayloadCommandOutput;
    };
  };
}
