// smithy-typescript generated code
import type { MetadataBearer as __MetadataBearer } from "@smithy/types";

import { _ep0, _mw0, command } from "../commandBuilder";
import type { EventStreamResponseBlobPayloadInput, EventStreamResponseBlobPayloadOutput } from "../models/models_0";
import { EventStreamResponseBlobPayload$ } from "../schemas/schemas_0";

/**
 * @public
 */
export type { __MetadataBearer };
/**
 * @public
 *
 * The input for {@link EventStreamResponseBlobPayloadCommand}.
 */
export interface EventStreamResponseBlobPayloadCommandInput extends EventStreamResponseBlobPayloadInput {}
/**
 * @public
 *
 * The output of {@link EventStreamResponseBlobPayloadCommand}.
 */
export interface EventStreamResponseBlobPayloadCommandOutput extends EventStreamResponseBlobPayloadOutput, __MetadataBearer {}

/**
 * @public
 *
 * @example
 * Use a bare-bones client and the command you need to make an API call.
 * ```javascript
 * import { RpcV2CborCorpusTestsClient, EventStreamResponseBlobPayloadCommand } from "@smithy/smithy-rpcv2-cbor-event-stream-schema"; // ES Modules import
 * // const { RpcV2CborCorpusTestsClient, EventStreamResponseBlobPayloadCommand } = require("@smithy/smithy-rpcv2-cbor-event-stream-schema"); // CommonJS import
 * // import type { RpcV2CborCorpusTestsClientConfig } from "@smithy/smithy-rpcv2-cbor-event-stream-schema";
 * const config = {}; // type is RpcV2CborCorpusTestsClientConfig
 * const client = new RpcV2CborCorpusTestsClient(config);
 * const input = {};
 * const command = new EventStreamResponseBlobPayloadCommand(input);
 * const response = await client.send(command);
 * // { // EventStreamResponseBlobPayloadOutput
 * //   events: { // BlobPayloadEventStream Union: only one key present
 * //     blobEvent: { // BlobPayloadEvent
 * //       contentType: "STRING_VALUE",
 * //       data: new Uint8Array(),
 * //     },
 * //   },
 * // };
 *
 * ```
 *
 * @param EventStreamResponseBlobPayloadCommandInput - {@link EventStreamResponseBlobPayloadCommandInput}
 * @returns {@link EventStreamResponseBlobPayloadCommandOutput}
 * @see {@link EventStreamResponseBlobPayloadCommandInput} for command's `input` shape.
 * @see {@link EventStreamResponseBlobPayloadCommandOutput} for command's `response` shape.
 * @see {@link RpcV2CborCorpusTestsClientResolvedConfig | config} for RpcV2CborCorpusTestsClient's `config` shape.
 *
 * @throws {@link RpcV2CborCorpusTestsServiceException}
 * <p>Base exception class for all service exceptions from RpcV2CborCorpusTests service.</p>
 *
 *
 */
export class EventStreamResponseBlobPayloadCommand extends command<EventStreamResponseBlobPayloadCommandInput, EventStreamResponseBlobPayloadCommandOutput>(
  _ep0,
  _mw0,
  "EventStreamResponseBlobPayload",
  EventStreamResponseBlobPayload$
) {
  /** @internal type navigation helper, not in runtime. */
  protected declare static __types: {
    api: {
      input: {};
      output: EventStreamResponseBlobPayloadOutput;
    };
    sdk: {
      input: EventStreamResponseBlobPayloadCommandInput;
      output: EventStreamResponseBlobPayloadCommandOutput;
    };
  };
}
