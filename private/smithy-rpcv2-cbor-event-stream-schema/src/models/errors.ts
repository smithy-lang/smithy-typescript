// smithy-typescript generated code
import type { ExceptionOptionType as __ExceptionOptionType } from "@smithy/core/client";

import { RpcV2CborCorpusTestsServiceException as __BaseException } from "./RpcV2CborCorpusTestsServiceException";

/**
 * @public
 */
export class StreamError extends __BaseException {
  public static readonly shapeId: string = "smithy.protocoltests.corpus#StreamError";
  readonly name = "StreamError" as const;
  readonly $fault = "server" as const;
  code?: number | undefined;
  /**
   * @internal
   */
  constructor(opts: __ExceptionOptionType<StreamError, __BaseException>) {
    super({
      name: "StreamError",
      $fault: "server",
      ...opts,
    });
    Object.setPrototypeOf(this, StreamError.prototype);
    this.code = opts.code;
  }
}
