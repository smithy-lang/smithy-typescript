// smithy-typescript generated code
import type { RpcV2CborCorpusTestsClientConfig } from "./RpcV2CborCorpusTestsClient";
import { getRuntimeConfig as getBrowserRuntimeConfig } from "./runtimeConfig.browser";

/**
 * @internal
 */
export const getRuntimeConfig = (config: RpcV2CborCorpusTestsClientConfig) => {
  const browserDefaults = getBrowserRuntimeConfig(config);
  return {
    ...browserDefaults,
    ...config,
    runtime: "react-native",
  };
};
