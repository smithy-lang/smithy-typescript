const _BPE = "BlobPayloadEvent";
const _BPES = "BlobPayloadEventStream";
const _CSU = "CorpusSubUnion";
const _CU = "CorpusUnion";
const _EES = "ErrorEventStream";
const _ESD = "EventStreamDuplex";
const _ESDI = "EventStreamDuplexInput";
const _ESDO = "EventStreamDuplexOutput";
const _ESE = "EndStreamEvent";
const _ESEI = "EventStreamErrorInput";
const _ESEO = "EventStreamErrorOutput";
const _ESEv = "EventStreamError";
const _ESIR = "EventStreamInitialRequest";
const _ESIRI = "EventStreamInitialRequestInput";
const _ESIRIv = "EventStreamInitialResponseInput";
const _ESIRO = "EventStreamInitialRequestOutput";
const _ESIROv = "EventStreamInitialResponseOutput";
const _ESIRv = "EventStreamInitialResponse";
const _ESR = "EventStreamRequest";
const _ESRBP = "EventStreamResponseBlobPayload";
const _ESRBPI = "EventStreamResponseBlobPayloadInput";
const _ESRBPO = "EventStreamResponseBlobPayloadOutput";
const _ESRH = "EventStreamResponseHeaders";
const _ESRHI = "EventStreamResponseHeadersInput";
const _ESRHO = "EventStreamResponseHeadersOutput";
const _ESRI = "EventStreamRequestInput";
const _ESRIP = "EventStreamResponseImplicitPayload";
const _ESRIPI = "EventStreamResponseImplicitPayloadInput";
const _ESRIPO = "EventStreamResponseImplicitPayloadOutput";
const _ESRIv = "EventStreamResponseInput";
const _ESRO = "EventStreamRequestOutput";
const _ESROv = "EventStreamResponseOutput";
const _ESRSP = "EventStreamResponseStructPayload";
const _ESRSPI = "EventStreamResponseStructPayloadInput";
const _ESRSPO = "EventStreamResponseStructPayloadOutput";
const _ESRUP = "EventStreamResponseUnionPayload";
const _ESRUPI = "EventStreamResponseUnionPayloadInput";
const _ESRUPO = "EventStreamResponseUnionPayloadOutput";
const _ESRv = "EventStreamResponse";
const _HE = "HeaderEvent";
const _HES = "HeaderEventStream";
const _HEe = "HeartbeatEvent";
const _IPE = "ImplicitPayloadEvent";
const _IPES = "ImplicitPayloadEventStream";
const _LE = "ListEvent";
const _ME = "MapEvent";
const _MEe = "MessageEvent";
const _RES = "RequestEventStream";
const _RESe = "ResponseEventStream";
const _SE = "StreamError";
const _SEc = "ScalarsEvent";
const _SEt = "StructEvent";
const _SME = "SendMessageEvent";
const _SPE = "StructPayloadEvent";
const _SPES = "StructPayloadEventStream";
const _SS = "SimpleStruct";
const _UE = "UnionEvent";
const _UPE = "UnionPayloadEvent";
const _UPES = "UnionPayloadEventStream";
const _XP = "X-Priority";
const _XRI = "X-Request-Id";
const _XSI = "X-Session-Id";
const _XT = "X-Timeout";
const _b = "body";
const _bDM = "bigDecimalMember";
const _bDV = "bigDecimalValue";
const _bE = "blobEvent";
const _bH = "booleanHeader";
const _bHl = "blobHeader";
const _bHy = "byteHeader";
const _bIM = "bigIntegerMember";
const _bIV = "bigIntegerValue";
const _bM = "booleanMember";
const _bMl = "blobMember";
const _bMy = "byteMember";
const _bV = "booleanValue";
const _bVl = "blobValue";
const _bVy = "byteValue";
const _c = "code";
const _cT = "contentType";
const _co = "content";
const _cou = "count";
const _d = "data";
const _dE = "dataEvent";
const _dM = "doubleMember";
const _dV = "doubleValue";
const _e = "error";
const _eH = "eventHeader";
const _eP = "eventPayload";
const _eS = "endStream";
const _eV = "enumValue";
const _ev = "events";
const _fM = "floatMember";
const _fV = "floatValue";
const _hE = "headerEvent";
const _hEe = "heartbeatEvent";
const _hH = "httpHeader";
const _i = "integers";
const _iE = "intEnum";
const _iEV = "intEnumValue";
const _iH = "integerHeader";
const _iM = "integerMember";
const _iV = "integerValue";
const _lE = "listEvent";
const _lH = "longHeader";
const _lM = "longMember";
const _lV = "longValue";
const _lVi = "listValue";
const _m = "message";
const _mE = "messageEvent";
const _mEa = "mapEvent";
const _mV = "mapValue";
const _n = "nested";
const _p = "priority";
const _pa = "payload";
const _rI = "requestId";
const _s = "smithy.ts.sdk.synthetic.smithy.protocoltests.corpus";
const _sE = "stringEnum";
const _sEc = "scalarsEvent";
const _sEt = "streamError";
const _sEtr = "structEvent";
const _sH = "stringHeader";
const _sHh = "shortHeader";
const _sI = "sessionId";
const _sM = "shortMember";
const _sMe = "sendMessage";
const _sMt = "stringMember";
const _sPE = "structPayloadEvent";
const _sV = "stringValue";
const _sVh = "shortValue";
const _sVt = "structValue";
const _se = "server";
const _seq = "sequence";
const _st = "strings";
const _str = "streaming";
const _t = "timeout";
const _tH = "timestampHeader";
const _tM = "timestampMember";
const _tV = "timestampValue";
const _ti = "timestamps";
const _uE = "unionEvent";
const _uPE = "unionPayloadEvent";
const _uV = "unionValue";
const _v = "value";
const n0 = "smithy.protocoltests.corpus";

// smithy-typescript generated code
import { TypeRegistry } from "@smithy/core/schema";
import type {
  StaticErrorSchema,
  StaticListSchema,
  StaticMapSchema,
  StaticOperationSchema,
  StaticStructureSchema,
  StaticUnionSchema,
} from "@smithy/types";

import { StreamError } from "../models/errors";
import { RpcV2CborCorpusTestsServiceException } from "../models/RpcV2CborCorpusTestsServiceException";

/* eslint no-var: 0 */
const _s_registry = new TypeRegistry(_s);
export var RpcV2CborCorpusTestsServiceException$: StaticErrorSchema = [-3, _s, "RpcV2CborCorpusTestsServiceException", 0, [], []];
_s_registry.registerError(RpcV2CborCorpusTestsServiceException$, RpcV2CborCorpusTestsServiceException);
const n0_registry = new TypeRegistry(n0);
export var StreamError$: StaticErrorSchema = [-3, n0, _SE,
  { [_e]: _se },
  [_m, _c],
  [0, 1]
];
n0_registry.registerError(StreamError$, StreamError);
/**
 * TypeRegistry instances containing modeled errors.
 * @internal
 *
 */
export const errorTypeRegistries = [
  _s_registry,
  n0_registry,
]
export var BlobPayloadEvent$: StaticStructureSchema = [3, n0, _BPE,
  0,
  [_cT, _d],
  [[0, { [_eH]: 1 }], [21, { [_eP]: 1 }]]
];
export var EndStreamEvent$: StaticStructureSchema = [3, n0, _ESE,
  0,
  [],
  []
];
export var EventStreamDuplexInput$: StaticStructureSchema = [3, n0, _ESDI,
  0,
  [_rI, _ev],
  [[0, { [_hH]: _XRI }], [() => RequestEventStream$, 16]]
];
export var EventStreamDuplexOutput$: StaticStructureSchema = [3, n0, _ESDO,
  0,
  [_sI, _ev],
  [[0, { [_hH]: _XSI }], [() => ResponseEventStream$, 16]]
];
export var EventStreamErrorInput$: StaticStructureSchema = [3, n0, _ESEI,
  0,
  [],
  []
];
export var EventStreamErrorOutput$: StaticStructureSchema = [3, n0, _ESEO,
  0,
  [_ev],
  [[() => ErrorEventStream$, 16]], 1
];
export var EventStreamInitialRequestInput$: StaticStructureSchema = [3, n0, _ESIRI,
  0,
  [_rI, _p, _ev],
  [[0, { [_hH]: _XRI }], [1, { [_hH]: _XP }], [() => RequestEventStream$, 16]]
];
export var EventStreamInitialRequestOutput$: StaticStructureSchema = [3, n0, _ESIRO,
  0,
  [],
  []
];
export var EventStreamInitialResponseInput$: StaticStructureSchema = [3, n0, _ESIRIv,
  0,
  [],
  []
];
export var EventStreamInitialResponseOutput$: StaticStructureSchema = [3, n0, _ESIROv,
  0,
  [_sI, _t, _ev],
  [[0, { [_hH]: _XSI }], [1, { [_hH]: _XT }], [() => ResponseEventStream$, 16]]
];
export var EventStreamRequestInput$: StaticStructureSchema = [3, n0, _ESRI,
  0,
  [_ev],
  [[() => RequestEventStream$, 16]], 1
];
export var EventStreamRequestOutput$: StaticStructureSchema = [3, n0, _ESRO,
  0,
  [],
  []
];
export var EventStreamResponseBlobPayloadInput$: StaticStructureSchema = [3, n0, _ESRBPI,
  0,
  [],
  []
];
export var EventStreamResponseBlobPayloadOutput$: StaticStructureSchema = [3, n0, _ESRBPO,
  0,
  [_ev],
  [[() => BlobPayloadEventStream$, 16]], 1
];
export var EventStreamResponseHeadersInput$: StaticStructureSchema = [3, n0, _ESRHI,
  0,
  [],
  []
];
export var EventStreamResponseHeadersOutput$: StaticStructureSchema = [3, n0, _ESRHO,
  0,
  [_ev],
  [[() => HeaderEventStream$, 16]], 1
];
export var EventStreamResponseImplicitPayloadInput$: StaticStructureSchema = [3, n0, _ESRIPI,
  0,
  [],
  []
];
export var EventStreamResponseImplicitPayloadOutput$: StaticStructureSchema = [3, n0, _ESRIPO,
  0,
  [_ev],
  [[() => ImplicitPayloadEventStream$, 16]], 1
];
export var EventStreamResponseInput$: StaticStructureSchema = [3, n0, _ESRIv,
  0,
  [],
  []
];
export var EventStreamResponseOutput$: StaticStructureSchema = [3, n0, _ESROv,
  0,
  [_ev],
  [[() => ResponseEventStream$, 16]], 1
];
export var EventStreamResponseStructPayloadInput$: StaticStructureSchema = [3, n0, _ESRSPI,
  0,
  [],
  []
];
export var EventStreamResponseStructPayloadOutput$: StaticStructureSchema = [3, n0, _ESRSPO,
  0,
  [_ev],
  [[() => StructPayloadEventStream$, 16]], 1
];
export var EventStreamResponseUnionPayloadInput$: StaticStructureSchema = [3, n0, _ESRUPI,
  0,
  [],
  []
];
export var EventStreamResponseUnionPayloadOutput$: StaticStructureSchema = [3, n0, _ESRUPO,
  0,
  [_ev],
  [[() => UnionPayloadEventStream$, 16]], 1
];
export var HeaderEvent$: StaticStructureSchema = [3, n0, _HE,
  0,
  [_sH, _iH, _bH, _bHy, _sHh, _lH, _tH, _bHl, _b],
  [[0, { [_eH]: 1 }], [1, { [_eH]: 1 }], [2, { [_eH]: 1 }], [1, { [_eH]: 1 }], [1, { [_eH]: 1 }], [1, { [_eH]: 1 }], [4, { [_eH]: 1 }], [21, { [_eH]: 1 }], [0, { [_eP]: 1 }]]
];
export var HeartbeatEvent$: StaticStructureSchema = [3, n0, _HEe,
  0,
  [],
  []
];
export var ImplicitPayloadEvent$: StaticStructureSchema = [3, n0, _IPE,
  0,
  [_rI, _co, _cou, _n],
  [[0, { [_eH]: 1 }], 0, 1, () => SimpleStruct$]
];
export var ListEvent$: StaticStructureSchema = [3, n0, _LE,
  0,
  [_st, _i, _ti],
  [64 | 0, 64 | 1, 64 | 4]
];
export var MapEvent$: StaticStructureSchema = [3, n0, _ME,
  0,
  [_st, _i, _ti],
  [128 | 0, 128 | 1, 128 | 4]
];
export var MessageEvent$: StaticStructureSchema = [3, n0, _MEe,
  0,
  [_co, _seq],
  [0, 1]
];
export var ScalarsEvent$: StaticStructureSchema = [3, n0, _SEc,
  0,
  [_bM, _bMy, _sM, _iM, _lM, _fM, _dM, _bIM, _bDM, _sMt, _bMl, _tM, _sE, _iE],
  [2, 1, 1, 1, 1, 1, 1, 17, 19, 0, 21, 4, 0, 1]
];
export var SendMessageEvent$: StaticStructureSchema = [3, n0, _SME,
  0,
  [_co],
  [0]
];
export var SimpleStruct$: StaticStructureSchema = [3, n0, _SS,
  0,
  [_sMt, _iM, _bM],
  [0, 1, 2]
];
export var StructEvent$: StaticStructureSchema = [3, n0, _SEt,
  0,
  [_v],
  [() => SimpleStruct$]
];
export var StructPayloadEvent$: StaticStructureSchema = [3, n0, _SPE,
  0,
  [_cT, _pa],
  [[0, { [_eH]: 1 }], [() => SimpleStruct$, { [_eP]: 1 }]]
];
export var UnionEvent$: StaticStructureSchema = [3, n0, _UE,
  0,
  [_v],
  [() => CorpusUnion$]
];
export var UnionPayloadEvent$: StaticStructureSchema = [3, n0, _UPE,
  0,
  [_cT, _pa],
  [[0, { [_eH]: 1 }], [() => CorpusUnion$, { [_eP]: 1 }]]
];
var IntegerList = 64 | 1;
var StringList = 64 | 0;
var TimestampList = 64 | 4;
var IntegerMap = 128 | 1;
var StringMap = 128 | 0;
var TimestampMap = 128 | 4;
export var BlobPayloadEventStream$: StaticUnionSchema = [4, n0, _BPES,
  { [_str]: 1 },
  [_bE],
  [[() => BlobPayloadEvent$, 0]]
];
export var CorpusSubUnion$: StaticUnionSchema = [4, n0, _CSU,
  0,
  [_sV, _iV],
  [0, 1]
];
export var CorpusUnion$: StaticUnionSchema = [4, n0, _CU,
  0,
  [_bV, _bVy, _sVh, _iV, _lV, _fV, _dV, _bIV, _bDV, _sV, _bVl, _tV, _eV, _iEV, _lVi, _mV, _sVt, _uV],
  [2, 1, 1, 1, 1, 1, 1, 17, 19, 0, 21, 4, 0, 1, 64 | 0, 128 | 0, () => SimpleStruct$, () => CorpusSubUnion$]
];
export var ErrorEventStream$: StaticUnionSchema = [4, n0, _EES,
  { [_str]: 1 },
  [_mE, _sEt],
  [() => MessageEvent$, [() => StreamError$, 0]]
];
export var HeaderEventStream$: StaticUnionSchema = [4, n0, _HES,
  { [_str]: 1 },
  [_hE],
  [[() => HeaderEvent$, 0]]
];
export var ImplicitPayloadEventStream$: StaticUnionSchema = [4, n0, _IPES,
  { [_str]: 1 },
  [_dE],
  [[() => ImplicitPayloadEvent$, 0]]
];
export var RequestEventStream$: StaticUnionSchema = [4, n0, _RES,
  { [_str]: 1 },
  [_sMe, _eS],
  [() => SendMessageEvent$, () => EndStreamEvent$]
];
export var ResponseEventStream$: StaticUnionSchema = [4, n0, _RESe,
  { [_str]: 1 },
  [_sEc, _lE, _mEa, _sEtr, _uE, _hEe],
  [() => ScalarsEvent$, () => ListEvent$, () => MapEvent$, () => StructEvent$, () => UnionEvent$, () => HeartbeatEvent$]
];
export var StructPayloadEventStream$: StaticUnionSchema = [4, n0, _SPES,
  { [_str]: 1 },
  [_sPE],
  [[() => StructPayloadEvent$, 0]]
];
export var UnionPayloadEventStream$: StaticUnionSchema = [4, n0, _UPES,
  { [_str]: 1 },
  [_uPE],
  [[() => UnionPayloadEvent$, 0]]
];
export var EventStreamDuplex$: StaticOperationSchema = [9, n0, _ESD,
  0, () => EventStreamDuplexInput$, () => EventStreamDuplexOutput$
];
export var EventStreamError$: StaticOperationSchema = [9, n0, _ESEv,
  0, () => EventStreamErrorInput$, () => EventStreamErrorOutput$
];
export var EventStreamInitialRequest$: StaticOperationSchema = [9, n0, _ESIR,
  0, () => EventStreamInitialRequestInput$, () => EventStreamInitialRequestOutput$
];
export var EventStreamInitialResponse$: StaticOperationSchema = [9, n0, _ESIRv,
  0, () => EventStreamInitialResponseInput$, () => EventStreamInitialResponseOutput$
];
export var EventStreamRequest$: StaticOperationSchema = [9, n0, _ESR,
  0, () => EventStreamRequestInput$, () => EventStreamRequestOutput$
];
export var EventStreamResponse$: StaticOperationSchema = [9, n0, _ESRv,
  0, () => EventStreamResponseInput$, () => EventStreamResponseOutput$
];
export var EventStreamResponseBlobPayload$: StaticOperationSchema = [9, n0, _ESRBP,
  0, () => EventStreamResponseBlobPayloadInput$, () => EventStreamResponseBlobPayloadOutput$
];
export var EventStreamResponseHeaders$: StaticOperationSchema = [9, n0, _ESRH,
  0, () => EventStreamResponseHeadersInput$, () => EventStreamResponseHeadersOutput$
];
export var EventStreamResponseImplicitPayload$: StaticOperationSchema = [9, n0, _ESRIP,
  0, () => EventStreamResponseImplicitPayloadInput$, () => EventStreamResponseImplicitPayloadOutput$
];
export var EventStreamResponseStructPayload$: StaticOperationSchema = [9, n0, _ESRSP,
  0, () => EventStreamResponseStructPayloadInput$, () => EventStreamResponseStructPayloadOutput$
];
export var EventStreamResponseUnionPayload$: StaticOperationSchema = [9, n0, _ESRUP,
  0, () => EventStreamResponseUnionPayloadInput$, () => EventStreamResponseUnionPayloadOutput$
];
