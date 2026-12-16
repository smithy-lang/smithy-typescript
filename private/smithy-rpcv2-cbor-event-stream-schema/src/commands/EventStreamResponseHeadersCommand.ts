// smithy-typescript generated code
import type { MetadataBearer as __MetadataBearer } from "@smithy/types";

import { _ep0, _mw0, command } from "../commandBuilder";
import type { EventStreamResponseHeadersInput, EventStreamResponseHeadersOutput } from "../models/models_0";
import { EventStreamResponseHeaders$ } from "../schemas/schemas_0";

/**
 * @public
 */
export type { __MetadataBearer };
/**
 * @public
 *
 * The input for {@link EventStreamResponseHeadersCommand}.
 */
export interface EventStreamResponseHeadersCommandInput extends EventStreamResponseHeadersInput {}
/**
 * @public
 *
 * The output of {@link EventStreamResponseHeadersCommand}.
 */
export interface EventStreamResponseHeadersCommandOutput extends EventStreamResponseHeadersOutput, __MetadataBearer {}

/**
 * @public
 *
 * @example
 * Use a bare-bones client and the command you need to make an API call.
 * ```javascript
 * import { RpcV2CborCorpusTestsClient, EventStreamResponseHeadersCommand } from "@smithy/smithy-rpcv2-cbor-event-stream-schema"; // ES Modules import
 * // const { RpcV2CborCorpusTestsClient, EventStreamResponseHeadersCommand } = require("@smithy/smithy-rpcv2-cbor-event-stream-schema"); // CommonJS import
 * // import type { RpcV2CborCorpusTestsClientConfig } from "@smithy/smithy-rpcv2-cbor-event-stream-schema";
 * const config = {}; // type is RpcV2CborCorpusTestsClientConfig
 * const client = new RpcV2CborCorpusTestsClient(config);
 * const input = {};
 * const command = new EventStreamResponseHeadersCommand(input);
 * const response = await client.send(command);
 * // { // EventStreamResponseHeadersOutput
 * //   events: { // HeaderEventStream Union: only one key present
 * //     headerEvent: { // HeaderEvent
 * //       stringHeader: "STRING_VALUE",
 * //       integerHeader: Number("int"),
 * //       booleanHeader: true || false,
 * //       byteHeader: 0, // BYTE_VALUE
 * //       shortHeader: Number("short"),
 * //       longHeader: Number("long"),
 * //       timestampHeader: new Date("TIMESTAMP"),
 * //       blobHeader: new Uint8Array(),
 * //       body: "STRING_VALUE",
 * //     },
 * //   },
 * // };
 *
 * ```
 *
 * @param EventStreamResponseHeadersCommandInput - {@link EventStreamResponseHeadersCommandInput}
 * @returns {@link EventStreamResponseHeadersCommandOutput}
 * @see {@link EventStreamResponseHeadersCommandInput} for command's `input` shape.
 * @see {@link EventStreamResponseHeadersCommandOutput} for command's `response` shape.
 * @see {@link RpcV2CborCorpusTestsClientResolvedConfig | config} for RpcV2CborCorpusTestsClient's `config` shape.
 *
 * @throws {@link RpcV2CborCorpusTestsServiceException}
 * <p>Base exception class for all service exceptions from RpcV2CborCorpusTests service.</p>
 *
 *
 */
export class EventStreamResponseHeadersCommand extends command<EventStreamResponseHeadersCommandInput, EventStreamResponseHeadersCommandOutput>(
  _ep0,
  _mw0,
  "EventStreamResponseHeaders",
  EventStreamResponseHeaders$
) {
  /** @internal type navigation helper, not in runtime. */
  protected declare static __types: {
    api: {
      input: {};
      output: EventStreamResponseHeadersOutput;
    };
    sdk: {
      input: EventStreamResponseHeadersCommandInput;
      output: EventStreamResponseHeadersCommandOutput;
    };
  };
}
