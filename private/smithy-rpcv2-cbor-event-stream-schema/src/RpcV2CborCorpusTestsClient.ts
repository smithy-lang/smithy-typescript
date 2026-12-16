// smithy-typescript generated code
import {
  DefaultIdentityProviderConfig,
  getHttpAuthSchemeEndpointRuleSetPlugin,
  getHttpSigningPlugin,
} from "@smithy/core";
import {
  type DefaultsMode as __DefaultsMode,
  type SmithyConfiguration as __SmithyConfiguration,
  type SmithyResolvedConfiguration as __SmithyResolvedConfiguration,
  Client as __Client,
} from "@smithy/core/client";
import {
  type EndpointInputConfig,
  type EndpointRequiredInputConfig,
  type EndpointRequiredResolvedConfig,
  type EndpointResolvedConfig,
  resolveEndpointConfig,
  resolveEndpointRequiredConfig,
} from "@smithy/core/endpoints";
import {
  type EventStreamSerdeInputConfig,
  type EventStreamSerdeResolvedConfig,
  resolveEventStreamSerdeConfig,
} from "@smithy/core/event-streams";
import { type HttpHandlerUserInput as __HttpHandlerUserInput, getContentLengthPlugin } from "@smithy/core/protocols";
import {
  type RetryInputConfig,
  type RetryResolvedConfig,
  getRetryPlugin,
  resolveRetryConfig,
} from "@smithy/core/retry";
import { getSchemaSerdePlugin } from "@smithy/core/schema";
import type {
  BodyLengthCalculator as __BodyLengthCalculator,
  CheckOptionalClientConfig as __CheckOptionalClientConfig,
  ChecksumConstructor as __ChecksumConstructor,
  Decoder as __Decoder,
  Encoder as __Encoder,
  EventStreamSerdeProvider as __EventStreamSerdeProvider,
  HashConstructor as __HashConstructor,
  HttpHandlerOptions as __HttpHandlerOptions,
  Logger as __Logger,
  Provider as __Provider,
  StreamCollector as __StreamCollector,
  UrlParser as __UrlParser,
} from "@smithy/types";

import {
  type HttpAuthSchemeInputConfig,
  type HttpAuthSchemeResolvedConfig,
  defaultRpcV2CborCorpusTestsHttpAuthSchemeParametersProvider,
  resolveHttpAuthSchemeConfig,
} from "./auth/httpAuthSchemeProvider";
import type {
  EventStreamDuplexCommandInput,
  EventStreamDuplexCommandOutput,
} from "./commands/EventStreamDuplexCommand";
import type { EventStreamErrorCommandInput, EventStreamErrorCommandOutput } from "./commands/EventStreamErrorCommand";
import type {
  EventStreamInitialRequestCommandInput,
  EventStreamInitialRequestCommandOutput,
} from "./commands/EventStreamInitialRequestCommand";
import type {
  EventStreamInitialResponseCommandInput,
  EventStreamInitialResponseCommandOutput,
} from "./commands/EventStreamInitialResponseCommand";
import type {
  EventStreamRequestCommandInput,
  EventStreamRequestCommandOutput,
} from "./commands/EventStreamRequestCommand";
import type {
  EventStreamResponseBlobPayloadCommandInput,
  EventStreamResponseBlobPayloadCommandOutput,
} from "./commands/EventStreamResponseBlobPayloadCommand";
import type {
  EventStreamResponseCommandInput,
  EventStreamResponseCommandOutput,
} from "./commands/EventStreamResponseCommand";
import type {
  EventStreamResponseHeadersCommandInput,
  EventStreamResponseHeadersCommandOutput,
} from "./commands/EventStreamResponseHeadersCommand";
import type {
  EventStreamResponseImplicitPayloadCommandInput,
  EventStreamResponseImplicitPayloadCommandOutput,
} from "./commands/EventStreamResponseImplicitPayloadCommand";
import type {
  EventStreamResponseStructPayloadCommandInput,
  EventStreamResponseStructPayloadCommandOutput,
} from "./commands/EventStreamResponseStructPayloadCommand";
import type {
  EventStreamResponseUnionPayloadCommandInput,
  EventStreamResponseUnionPayloadCommandOutput,
} from "./commands/EventStreamResponseUnionPayloadCommand";
import {
  type ClientInputEndpointParameters,
  type ClientResolvedEndpointParameters,
  type EndpointParameters,
  resolveClientEndpointParameters,
} from "./endpoint/EndpointParameters";
import { getRuntimeConfig as __getRuntimeConfig } from "./runtimeConfig";
import { type RuntimeExtension, type RuntimeExtensionsConfig, resolveRuntimeExtensions } from "./runtimeExtensions";

export { __Client };

/**
 * @public
 */
export type ServiceInputTypes =
  | EventStreamDuplexCommandInput
  | EventStreamErrorCommandInput
  | EventStreamInitialRequestCommandInput
  | EventStreamInitialResponseCommandInput
  | EventStreamRequestCommandInput
  | EventStreamResponseBlobPayloadCommandInput
  | EventStreamResponseCommandInput
  | EventStreamResponseHeadersCommandInput
  | EventStreamResponseImplicitPayloadCommandInput
  | EventStreamResponseStructPayloadCommandInput
  | EventStreamResponseUnionPayloadCommandInput;

/**
 * @public
 */
export type ServiceOutputTypes =
  | EventStreamDuplexCommandOutput
  | EventStreamErrorCommandOutput
  | EventStreamInitialRequestCommandOutput
  | EventStreamInitialResponseCommandOutput
  | EventStreamRequestCommandOutput
  | EventStreamResponseBlobPayloadCommandOutput
  | EventStreamResponseCommandOutput
  | EventStreamResponseHeadersCommandOutput
  | EventStreamResponseImplicitPayloadCommandOutput
  | EventStreamResponseStructPayloadCommandOutput
  | EventStreamResponseUnionPayloadCommandOutput;

/**
 * @public
 */
export interface ClientDefaults extends Partial<__SmithyConfiguration<__HttpHandlerOptions>> {
  /**
   * The HTTP handler to use or its constructor options. Fetch in browser and Https in Nodejs.
   */
  requestHandler?: __HttpHandlerUserInput;

  /**
   * A constructor for a class implementing the {@link @smithy/types#ChecksumConstructor} interface
   * that computes the SHA-256 HMAC or checksum of a string or binary buffer.
   * @internal
   */
  sha256?: __ChecksumConstructor | __HashConstructor;

  /**
   * The function that will be used to convert strings into HTTP endpoints.
   * @internal
   */
  urlParser?: __UrlParser;

  /**
   * A function that can calculate the length of a request body.
   * @internal
   */
  bodyLengthChecker?: __BodyLengthCalculator;

  /**
   * A function that converts a stream into an array of bytes.
   * @internal
   */
  streamCollector?: __StreamCollector;

  /**
   * The function that will be used to convert a base64-encoded string to a byte array.
   * @internal
   */
  base64Decoder?: __Decoder;

  /**
   * The function that will be used to convert binary data to a base64-encoded string.
   * @internal
   */
  base64Encoder?: __Encoder;

  /**
   * The function that will be used to convert a UTF8-encoded string to a byte array.
   * @internal
   */
  utf8Decoder?: __Decoder;

  /**
   * The function that will be used to convert binary data to a UTF-8 encoded string.
   * @internal
   */
  utf8Encoder?: __Encoder;

  /**
   * The runtime environment.
   * @internal
   */
  runtime?: string;

  /**
   * Disable dynamically changing the endpoint of the client based on the hostPrefix
   * trait of an operation.
   */
  disableHostPrefix?: boolean;

  /**
   * Value for how many times a request will be made at most in case of retry.
   */
  maxAttempts?: number | __Provider<number>;

  /**
   * Specifies which retry algorithm to use.
   * Accepted values are "standard" and "adaptive".
   * @see https://docs.aws.amazon.com/sdkref/latest/guide/feature-retry-behavior.html
   *
   */
  retryMode?: string | __Provider<string>;

  /**
   * Optional logger for logging debug/info/warn/error.
   */
  logger?: __Logger;

  /**
   * Optional extensions
   */
  extensions?: RuntimeExtension[];

  /**
   * The function that provides necessary utilities for generating and parsing event stream
   */
  eventStreamSerdeProvider?: __EventStreamSerdeProvider;

  /**
   * The {@link @smithy/smithy-client#DefaultsMode} that will be used to determine how certain default configuration options are resolved in the SDK.
   */
  defaultsMode?: __DefaultsMode | __Provider<__DefaultsMode>;
}

/**
 * @public
 */
export type RpcV2CborCorpusTestsClientConfigType = Partial<__SmithyConfiguration<__HttpHandlerOptions>> &
  ClientDefaults &
  RetryInputConfig &
  EndpointInputConfig<EndpointParameters> &
  EndpointRequiredInputConfig &
  EventStreamSerdeInputConfig &
  HttpAuthSchemeInputConfig &
  ClientInputEndpointParameters;
/**
 * @public
 *
 *  The configuration interface of RpcV2CborCorpusTestsClient class constructor that set the region, credentials and other options.
 */
export interface RpcV2CborCorpusTestsClientConfig extends RpcV2CborCorpusTestsClientConfigType {}

/**
 * @public
 */
export type RpcV2CborCorpusTestsClientResolvedConfigType = __SmithyResolvedConfiguration<__HttpHandlerOptions> &
  Required<ClientDefaults> &
  RuntimeExtensionsConfig &
  RetryResolvedConfig &
  EndpointResolvedConfig<EndpointParameters> &
  EndpointRequiredResolvedConfig &
  EventStreamSerdeResolvedConfig &
  HttpAuthSchemeResolvedConfig &
  ClientResolvedEndpointParameters;
/**
 * @public
 *
 *  The resolved configuration interface of RpcV2CborCorpusTestsClient class. This is resolved and normalized from the {@link RpcV2CborCorpusTestsClientConfig | constructor configuration interface}.
 */
export interface RpcV2CborCorpusTestsClientResolvedConfig extends RpcV2CborCorpusTestsClientResolvedConfigType {}

/**
 * @public
 */
export class RpcV2CborCorpusTestsClient extends __Client<
  __HttpHandlerOptions,
  ServiceInputTypes,
  ServiceOutputTypes,
  RpcV2CborCorpusTestsClientResolvedConfig
> {
  /**
   * The resolved configuration of RpcV2CborCorpusTestsClient class. This is resolved and normalized from the {@link RpcV2CborCorpusTestsClientConfig | constructor configuration interface}.
   */
  readonly config: RpcV2CborCorpusTestsClientResolvedConfig;

  constructor(...[configuration]: __CheckOptionalClientConfig<RpcV2CborCorpusTestsClientConfig>) {
    const _config_0 = __getRuntimeConfig(configuration || {});
    super(_config_0 as any);
    this.initConfig = _config_0;
    const _config_1 = resolveClientEndpointParameters(_config_0);
    const _config_2 = resolveRetryConfig(_config_1);
    const _config_3 = resolveEndpointConfig(_config_2);
    const _config_4 = resolveEndpointRequiredConfig(_config_3);
    const _config_5 = resolveEventStreamSerdeConfig(_config_4);
    const _config_6 = resolveHttpAuthSchemeConfig(_config_5);
    const _config_7 = resolveRuntimeExtensions(_config_6, configuration?.extensions || []);
    this.config = _config_7;
    this.middlewareStack.use(getSchemaSerdePlugin(this.config));
    this.middlewareStack.use(getRetryPlugin(this.config));
    this.middlewareStack.use(getContentLengthPlugin(this.config));
    this.middlewareStack.use(
      getHttpAuthSchemeEndpointRuleSetPlugin(this.config, {
        httpAuthSchemeParametersProvider: defaultRpcV2CborCorpusTestsHttpAuthSchemeParametersProvider,
        identityProviderConfigProvider: async (config: RpcV2CborCorpusTestsClientResolvedConfig) =>
          new DefaultIdentityProviderConfig({}),
      })
    );
    this.middlewareStack.use(getHttpSigningPlugin(this.config));
  }

  /**
   * Destroy underlying resources, like sockets. It's usually not necessary to do this.
   * However in Node.js, it's best to explicitly shut down the client's agent when it is no longer needed.
   * Otherwise, sockets might stay open for quite a long time before the server terminates them.
   */
  destroy(): void {
    super.destroy();
  }
}
