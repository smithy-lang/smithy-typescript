// smithy-typescript generated code
import type { MetadataBearer as __MetadataBearer } from "@smithy/types";

import { _ep0, _mw0, command } from "../commandBuilder";
import type { EventStreamResponseUnionPayloadInput, EventStreamResponseUnionPayloadOutput } from "../models/models_0";
import { EventStreamResponseUnionPayload$ } from "../schemas/schemas_0";

/**
 * @public
 */
export type { __MetadataBearer };
/**
 * @public
 *
 * The input for {@link EventStreamResponseUnionPayloadCommand}.
 */
export interface EventStreamResponseUnionPayloadCommandInput extends EventStreamResponseUnionPayloadInput {}
/**
 * @public
 *
 * The output of {@link EventStreamResponseUnionPayloadCommand}.
 */
export interface EventStreamResponseUnionPayloadCommandOutput extends EventStreamResponseUnionPayloadOutput, __MetadataBearer {}

/**
 * @public
 *
 * @example
 * Use a bare-bones client and the command you need to make an API call.
 * ```javascript
 * import { RpcV2CborCorpusTestsClient, EventStreamResponseUnionPayloadCommand } from "@smithy/smithy-rpcv2-cbor-event-stream-schema"; // ES Modules import
 * // const { RpcV2CborCorpusTestsClient, EventStreamResponseUnionPayloadCommand } = require("@smithy/smithy-rpcv2-cbor-event-stream-schema"); // CommonJS import
 * // import type { RpcV2CborCorpusTestsClientConfig } from "@smithy/smithy-rpcv2-cbor-event-stream-schema";
 * const config = {}; // type is RpcV2CborCorpusTestsClientConfig
 * const client = new RpcV2CborCorpusTestsClient(config);
 * const input = {};
 * const command = new EventStreamResponseUnionPayloadCommand(input);
 * const response = await client.send(command);
 * // { // EventStreamResponseUnionPayloadOutput
 * //   events: { // UnionPayloadEventStream Union: only one key present
 * //     unionPayloadEvent: { // UnionPayloadEvent
 * //       contentType: "STRING_VALUE",
 * //       payload: { // CorpusUnion Union: only one key present
 * //         booleanValue: true || false,
 * //         byteValue: 0, // BYTE_VALUE
 * //         shortValue: Number("short"),
 * //         integerValue: Number("int"),
 * //         longValue: Number("long"),
 * //         floatValue: Number("float"),
 * //         doubleValue: Number("double"),
 * //         bigIntegerValue: Number("bigint"),
 * //         bigDecimalValue: Number("bigdecimal"),
 * //         stringValue: "STRING_VALUE",
 * //         blobValue: new Uint8Array(),
 * //         timestampValue: new Date("TIMESTAMP"),
 * //         enumValue: "Foo" || "Bar" || "Baz",
 * //         intEnumValue: 1 || 2 || 3,
 * //         listValue: [ // StringList
 * //           "STRING_VALUE",
 * //         ],
 * //         mapValue: { // StringMap
 * //           "<keys>": "STRING_VALUE",
 * //         },
 * //         structValue: { // SimpleStruct
 * //           stringMember: "STRING_VALUE",
 * //           integerMember: Number("int"),
 * //           booleanMember: true || false,
 * //         },
 * //         unionValue: { // CorpusSubUnion Union: only one key present
 * //           stringValue: "STRING_VALUE",
 * //           integerValue: Number("int"),
 * //         },
 * //       },
 * //     },
 * //   },
 * // };
 *
 * ```
 *
 * @param EventStreamResponseUnionPayloadCommandInput - {@link EventStreamResponseUnionPayloadCommandInput}
 * @returns {@link EventStreamResponseUnionPayloadCommandOutput}
 * @see {@link EventStreamResponseUnionPayloadCommandInput} for command's `input` shape.
 * @see {@link EventStreamResponseUnionPayloadCommandOutput} for command's `response` shape.
 * @see {@link RpcV2CborCorpusTestsClientResolvedConfig | config} for RpcV2CborCorpusTestsClient's `config` shape.
 *
 * @throws {@link RpcV2CborCorpusTestsServiceException}
 * <p>Base exception class for all service exceptions from RpcV2CborCorpusTests service.</p>
 *
 *
 */
export class EventStreamResponseUnionPayloadCommand extends command<EventStreamResponseUnionPayloadCommandInput, EventStreamResponseUnionPayloadCommandOutput>(
  _ep0,
  _mw0,
  "EventStreamResponseUnionPayload",
  EventStreamResponseUnionPayload$
) {
  /** @internal type navigation helper, not in runtime. */
  protected declare static __types: {
    api: {
      input: {};
      output: EventStreamResponseUnionPayloadOutput;
    };
    sdk: {
      input: EventStreamResponseUnionPayloadCommandInput;
      output: EventStreamResponseUnionPayloadCommandOutput;
    };
  };
}
