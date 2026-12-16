// smithy-typescript generated code
import type { MetadataBearer as __MetadataBearer } from "@smithy/types";

import { _ep0, _mw0, command } from "../commandBuilder";
import type { EventStreamInitialResponseInput, EventStreamInitialResponseOutput } from "../models/models_0";
import { EventStreamInitialResponse$ } from "../schemas/schemas_0";

/**
 * @public
 */
export type { __MetadataBearer };
/**
 * @public
 *
 * The input for {@link EventStreamInitialResponseCommand}.
 */
export interface EventStreamInitialResponseCommandInput extends EventStreamInitialResponseInput {}
/**
 * @public
 *
 * The output of {@link EventStreamInitialResponseCommand}.
 */
export interface EventStreamInitialResponseCommandOutput extends EventStreamInitialResponseOutput, __MetadataBearer {}

/**
 * @public
 *
 * @example
 * Use a bare-bones client and the command you need to make an API call.
 * ```javascript
 * import { RpcV2CborCorpusTestsClient, EventStreamInitialResponseCommand } from "@smithy/smithy-rpcv2-cbor-event-stream-schema"; // ES Modules import
 * // const { RpcV2CborCorpusTestsClient, EventStreamInitialResponseCommand } = require("@smithy/smithy-rpcv2-cbor-event-stream-schema"); // CommonJS import
 * // import type { RpcV2CborCorpusTestsClientConfig } from "@smithy/smithy-rpcv2-cbor-event-stream-schema";
 * const config = {}; // type is RpcV2CborCorpusTestsClientConfig
 * const client = new RpcV2CborCorpusTestsClient(config);
 * const input = {};
 * const command = new EventStreamInitialResponseCommand(input);
 * const response = await client.send(command);
 * // { // EventStreamInitialResponseOutput
 * //   sessionId: "STRING_VALUE",
 * //   timeout: Number("int"),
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
 * @param EventStreamInitialResponseCommandInput - {@link EventStreamInitialResponseCommandInput}
 * @returns {@link EventStreamInitialResponseCommandOutput}
 * @see {@link EventStreamInitialResponseCommandInput} for command's `input` shape.
 * @see {@link EventStreamInitialResponseCommandOutput} for command's `response` shape.
 * @see {@link RpcV2CborCorpusTestsClientResolvedConfig | config} for RpcV2CborCorpusTestsClient's `config` shape.
 *
 * @throws {@link RpcV2CborCorpusTestsServiceException}
 * <p>Base exception class for all service exceptions from RpcV2CborCorpusTests service.</p>
 *
 *
 */
export class EventStreamInitialResponseCommand extends command<EventStreamInitialResponseCommandInput, EventStreamInitialResponseCommandOutput>(
  _ep0,
  _mw0,
  "EventStreamInitialResponse",
  EventStreamInitialResponse$
) {
  /** @internal type navigation helper, not in runtime. */
  protected declare static __types: {
    api: {
      input: {};
      output: EventStreamInitialResponseOutput;
    };
    sdk: {
      input: EventStreamInitialResponseCommandInput;
      output: EventStreamInitialResponseCommandOutput;
    };
  };
}
