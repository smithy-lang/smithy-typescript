// smithy-typescript generated code
import type { MetadataBearer as __MetadataBearer } from "@smithy/types";

import { _ep0, _mw0, command } from "../commandBuilder";
import type { EventStreamDuplexInput, EventStreamDuplexOutput } from "../models/models_0";
import { EventStreamDuplex$ } from "../schemas/schemas_0";

/**
 * @public
 */
export type { __MetadataBearer };
/**
 * @public
 *
 * The input for {@link EventStreamDuplexCommand}.
 */
export interface EventStreamDuplexCommandInput extends EventStreamDuplexInput {}
/**
 * @public
 *
 * The output of {@link EventStreamDuplexCommand}.
 */
export interface EventStreamDuplexCommandOutput extends EventStreamDuplexOutput, __MetadataBearer {}

/**
 * @public
 *
 * @example
 * Use a bare-bones client and the command you need to make an API call.
 * ```javascript
 * import { RpcV2CborCorpusTestsClient, EventStreamDuplexCommand } from "@smithy/smithy-rpcv2-cbor-event-stream-schema"; // ES Modules import
 * // const { RpcV2CborCorpusTestsClient, EventStreamDuplexCommand } = require("@smithy/smithy-rpcv2-cbor-event-stream-schema"); // CommonJS import
 * // import type { RpcV2CborCorpusTestsClientConfig } from "@smithy/smithy-rpcv2-cbor-event-stream-schema";
 * const config = {}; // type is RpcV2CborCorpusTestsClientConfig
 * const client = new RpcV2CborCorpusTestsClient(config);
 * const input = { // EventStreamDuplexInput
 *   requestId: "STRING_VALUE",
 *   events: { // RequestEventStream Union: only one key present
 *     sendMessage: { // SendMessageEvent
 *       content: "STRING_VALUE",
 *     },
 *     endStream: {},
 *   },
 * };
 * const command = new EventStreamDuplexCommand(input);
 * const response = await client.send(command);
 * // { // EventStreamDuplexOutput
 * //   sessionId: "STRING_VALUE",
 * //   events: { // ResponseEventStream Union: only one key present
 * //     scalarsEvent: { // ScalarsEvent
 * //       booleanMember: true || false,
 * //       byteMember: 0, // BYTE_VALUE
 * //       shortMember: Number("short"),
 * //       integerMember: Number("int"),
 * //       longMember: Number("long"),
 * //       floatMember: Number("float"),
 * //       doubleMember: Number("double"),
 * //       bigIntegerMember: Number("bigint"),
 * //       bigDecimalMember: Number("bigdecimal"),
 * //       stringMember: "STRING_VALUE",
 * //       blobMember: new Uint8Array(),
 * //       timestampMember: new Date("TIMESTAMP"),
 * //       stringEnum: "Foo" || "Bar" || "Baz",
 * //       intEnum: 1 || 2 || 3,
 * //     },
 * //     listEvent: { // ListEvent
 * //       strings: [ // StringList
 * //         "STRING_VALUE",
 * //       ],
 * //       integers: [ // IntegerList
 * //         Number("int"),
 * //       ],
 * //       timestamps: [ // TimestampList
 * //         new Date("TIMESTAMP"),
 * //       ],
 * //     },
 * //     mapEvent: { // MapEvent
 * //       strings: { // StringMap
 * //         "<keys>": "STRING_VALUE",
 * //       },
 * //       integers: { // IntegerMap
 * //         "<keys>": Number("int"),
 * //       },
 * //       timestamps: { // TimestampMap
 * //         "<keys>": new Date("TIMESTAMP"),
 * //       },
 * //     },
 * //     structEvent: { // StructEvent
 * //       value: { // SimpleStruct
 * //         stringMember: "STRING_VALUE",
 * //         integerMember: Number("int"),
 * //         booleanMember: true || false,
 * //       },
 * //     },
 * //     unionEvent: { // UnionEvent
 * //       value: { // CorpusUnion Union: only one key present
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
 * //         listValue: [
 * //           "STRING_VALUE",
 * //         ],
 * //         mapValue: {
 * //           "<keys>": "STRING_VALUE",
 * //         },
 * //         structValue: {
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
 * //     heartbeatEvent: {},
 * //   },
 * // };
 *
 * ```
 *
 * @param EventStreamDuplexCommandInput - {@link EventStreamDuplexCommandInput}
 * @returns {@link EventStreamDuplexCommandOutput}
 * @see {@link EventStreamDuplexCommandInput} for command's `input` shape.
 * @see {@link EventStreamDuplexCommandOutput} for command's `response` shape.
 * @see {@link RpcV2CborCorpusTestsClientResolvedConfig | config} for RpcV2CborCorpusTestsClient's `config` shape.
 *
 * @throws {@link RpcV2CborCorpusTestsServiceException}
 * <p>Base exception class for all service exceptions from RpcV2CborCorpusTests service.</p>
 *
 *
 */
export class EventStreamDuplexCommand extends command<EventStreamDuplexCommandInput, EventStreamDuplexCommandOutput>(
  _ep0,
  _mw0,
  "EventStreamDuplex",
  EventStreamDuplex$
) {
  /** @internal type navigation helper, not in runtime. */
  protected declare static __types: {
    api: {
      input: EventStreamDuplexInput;
      output: EventStreamDuplexOutput;
    };
    sdk: {
      input: EventStreamDuplexCommandInput;
      output: EventStreamDuplexCommandOutput;
    };
  };
}
