import type {
  Endpoint,
  EndpointParameterInstructions,
  EndpointParameters,
  EndpointV2,
  HandlerExecutionContext,
} from "@smithy/types";

import { ENDPOINT_KEY_HINT, type EndpointKeyHint } from "../../util-endpoints/cache/endpointKeyHint";
import type { EndpointResolvedConfig } from "../resolveEndpointConfig";
import { resolveParamsForS3 } from "../service-customizations";
import { createConfigValueProvider } from "./createConfigValueProvider";
import { toEndpointV1 } from "./toEndpointV1";

/**
 * @internal
 */
export type EndpointParameterInstructionsSupplier = Partial<{
  getEndpointParameterInstructions(): EndpointParameterInstructions;
}>;

/**
 * @internal
 */
export type GetEndpointFromConfig = (serviceId?: string) => Promise<string | undefined>;

/**
 * @internal
 */
export function bindGetEndpointFromInstructions(getEndpointFromConfig: GetEndpointFromConfig) {
  /**
   * This step in the endpoint resolution process is exposed as a function
   * to allow packages such as signers, lib-upload, etc. to get
   * the V2 Endpoint associated to an instance of some api operation command
   * without needing to send it or resolve its middleware stack.
   *
   * @internal
   * @param commandInput         - the input of the Command in question.
   * @param instructionsSupplier - this is typically a Command constructor. A static function supplying the
   *                               endpoint parameter instructions will exist for commands in services
   *                               having an endpoints ruleset trait.
   * @param clientConfig         - config of the service client.
   * @param context              - optional context.
   */
  return async <T extends EndpointParameters, CommandInput extends object, Config extends object>(
    commandInput: CommandInput,
    instructionsSupplier: EndpointParameterInstructionsSupplier,
    clientConfig: Partial<EndpointResolvedConfig<T>> & Config,
    context?: HandlerExecutionContext
  ): Promise<EndpointV2> => {
    if (!clientConfig.isCustomEndpoint && !clientConfig.ignoreConfiguredEndpointUrls) {
      let endpointFromConfig: string | undefined;

      // This field is guaranteed by the type indicated by the config resolver, but is new
      // and some existing standalone calls to this function may not provide the function, so
      // this check should remain here.
      if (clientConfig.serviceConfiguredEndpoint) {
        endpointFromConfig = await clientConfig.serviceConfiguredEndpoint();
      } else {
        endpointFromConfig = await getEndpointFromConfig(clientConfig.serviceId);
      }

      if (endpointFromConfig) {
        // The input config is not mutated. Other keys are read through the prototype, so changes to the live config,
        // such as the S3 region redirect, are seen. The object is kept per client so that its stored operation state is reused.
        let configured = configuredEndpointConfigs.get(clientConfig);
        if (!configured) {
          const derived = Object.create(clientConfig) as Record<string, unknown>;
          derived.endpoint = () => Promise.resolve(toEndpointV1(endpointFromConfig!));
          derived.isCustomEndpoint = true;
          derivedConfigs.add(derived);
          configured = derived;
          if (clientConfig.serviceConfiguredEndpoint) {
            configuredEndpointConfigs.set(clientConfig, configured);
          }
        }
        clientConfig = configured as typeof clientConfig;
        context?.logger?.debug?.(`@smithy/core/endpoints - resolved endpoint from config: ${endpointFromConfig}`);
      }
    }

    const endpointParams = await resolveParams(commandInput, instructionsSupplier, clientConfig, context);

    if (typeof clientConfig.endpointProvider !== "function") {
      throw new Error("config.endpointProvider is not set.");
    }
    const endpoint: EndpointV2 = clientConfig.endpointProvider!(endpointParams as T, context);

    // Merge headers from custom endpoint if present
    if (clientConfig.isCustomEndpoint && clientConfig.endpoint) {
      const headers = await getCustomEndpointHeaders(clientConfig as { endpoint: () => Promise<Endpoint> });
      if (headers) {
        endpoint.headers ??= {};
        for (const [name, value] of Object.entries(headers)) {
          endpoint.headers[name] = Array.isArray(value) ? value : [value];
        }
      }
    }

    return endpoint;
  };
}

/**
 * @param context - when it names the command, the client-level and static parameters of the
 *                  operation are resolved once per client and kept.
 *
 * @internal
 */
export const resolveParams = async <T extends EndpointParameters, CommandInput, Config>(
  commandInput: CommandInput,
  instructionsSupplier: EndpointParameterInstructionsSupplier,
  clientConfig: Partial<EndpointResolvedConfig<T>> & Config,
  context?: { commandName?: string }
) => {
  const instructions: EndpointParameterInstructions = instructionsSupplier?.getEndpointParameterInstructions?.() || {};
  const commandName = clientConfig.cacheEndpoints === true ? context?.commandName : undefined;
  let endpointParams: EndpointParameters;
  let store: OperationStore | undefined;

  const stored = commandName ? operationStores.get(clientConfig)?.get(commandName) : undefined;
  if (
    stored?.operationEndpointParamsResolved &&
    stored.instructions === instructions &&
    stored.endpoint === clientConfig.endpoint &&
    stored.isCustomEndpoint === clientConfig.isCustomEndpoint
  ) {
    store = stored;
    endpointParams = { ...stored.resolved };
    for (const [name, instruction] of stored.refreshed) {
      endpointParams[name] = await readConfigValue(name, instruction, clientConfig);
    }
    for (const [name, instruction] of stored.contextParams) {
      endpointParams[name] = (commandInput as any)[instruction.name] as string | boolean;
    }
    for (const [name, instruction] of stored.operationContextParams) {
      endpointParams[name] = instruction.get(commandInput);
    }
  } else {
    store = await resolveAll(commandInput, instructions, clientConfig, commandName);
    endpointParams = store.firstParams!;
    store.firstParams = undefined;
  }

  if (store.operationEndpointParamsResolved) {
    const { hintNames } = store;
    const values = new Array(hintNames.length);
    for (let i = 0; i < hintNames.length; ++i) {
      values[i] = endpointParams[hintNames[i]];
    }
    const hint: EndpointKeyHint = { prefix: store.hintPrefix, names: hintNames, values };
    (endpointParams as any)[ENDPOINT_KEY_HINT] = hint;
  }

  if (String(clientConfig.serviceId).toLowerCase() === "s3") {
    await resolveParamsForS3(endpointParams);
  }

  return endpointParams;
};

/**
 * The endpoint parameters of one operation of one client, grouped by where their values come from.
 */
interface OperationStore {
  /**
   * Set once every static, client context and built-in parameter has been filled in.
   */
  operationEndpointParamsResolved: boolean;
  instructions: EndpointParameterInstructions;
  /**
   * Values that stay the same for later requests of the operation.
   * CAUTION: a client config value changed after the first request is not seen, other than the refreshed ones
   * and a replaced endpoint.
   */
  resolved: EndpointParameters;
  /**
   * Client values read again on each request, because they can change between requests.
   */
  refreshed: [string, ConfigInstruction][];
  contextParams: [string, ContextInstruction][];
  operationContextParams: [string, OperationContextInstruction][];
  endpoint: unknown;
  isCustomEndpoint: unknown;
  /**
   * Names of the values that can differ between requests, as listed in the cache key hint.
   */
  hintNames: string[];
  /**
   * Identifies the fixed values and hint names. The same string is used for each request of the operation.
   */
  hintPrefix: string;
  /**
   * The parameters of the request that resolved the store.
   */
  firstParams?: EndpointParameters;
}

type ConfigInstruction = Extract<
  EndpointParameterInstructions[string],
  { type: "clientContextParams" | "builtInParams" }
>;
type ContextInstruction = Extract<EndpointParameterInstructions[string], { type: "contextParams" }>;
type OperationContextInstruction = Extract<EndpointParameterInstructions[string], { type: "operationContextParams" }>;

const operationStores = new WeakMap<object, Map<string, OperationStore>>();
const configuredEndpointConfigs = new WeakMap<object, object>();
/**
 * Configs made with the live client config as their prototype.
 */
const derivedConfigs = new WeakSet<object>();
const customEndpointHeaders = new WeakMap<object, { source: unknown; headers: Endpoint["headers"] | undefined }>();

/**
 * Names whose values are read again on each request. The region is replaced by the S3 region redirect
 * for one request, and credentials rotate.
 */
const REFRESHED_PARAMS = new Set(["Region", "AccountId", "CredentialScope"]);
const REFRESHED_CONFIG_KEYS = new Set(["region", "accountId", "credentialScope"]);

async function resolveAll<Config extends object>(
  commandInput: unknown,
  instructions: EndpointParameterInstructions,
  clientConfig: Config,
  commandName: string | undefined
): Promise<OperationStore> {
  const endpointParams: EndpointParameters = {};
  const resolved: EndpointParameters = {};
  const refreshed: OperationStore["refreshed"] = [];
  const contextParams: OperationStore["contextParams"] = [];
  const operationContextParams: OperationStore["operationContextParams"] = [];

  for (const [name, instruction] of Object.entries(instructions)) {
    switch (instruction.type) {
      case "staticContextParams":
        endpointParams[name] = resolved[name] = instruction.value;
        break;
      case "contextParams":
        endpointParams[name] = (commandInput as any)[instruction.name] as string | boolean;
        contextParams.push([name, instruction]);
        break;
      case "clientContextParams":
      case "builtInParams": {
        const value = await readConfigValue(name, instruction, clientConfig);
        endpointParams[name] = value;
        if (REFRESHED_PARAMS.has(name) || REFRESHED_CONFIG_KEYS.has(instruction.name)) {
          refreshed.push([name, instruction]);
        } else {
          resolved[name] = value;
        }
        break;
      }
      case "operationContextParams":
        endpointParams[name] = instruction.get(commandInput);
        operationContextParams.push([name, instruction]);
        break;
      default:
        throw new Error("Unrecognized endpoint parameter instruction: " + JSON.stringify(instruction));
    }
  }

  const hintNames = [
    ...refreshed.map(([name]) => name),
    ...contextParams.map(([name]) => name),
    ...operationContextParams.map(([name]) => name),
  ];
  const store: OperationStore = {
    operationEndpointParamsResolved: false,
    instructions,
    resolved,
    refreshed,
    contextParams,
    operationContextParams,
    endpoint: (clientConfig as any).endpoint,
    isCustomEndpoint: (clientConfig as any).isCustomEndpoint,
    hintNames,
    hintPrefix: commandName ? JSON.stringify([Object.entries(resolved), hintNames]) : "",
    firstParams: endpointParams,
  };

  if (Object.keys(instructions).length === 0) {
    if (derivedConfigs.has(clientConfig)) {
      Object.assign(endpointParams, Object.getPrototypeOf(clientConfig));
    }
    Object.assign(endpointParams, clientConfig);
  } else if (commandName) {
    store.operationEndpointParamsResolved = true;
    let byCommand = operationStores.get(clientConfig);
    if (!byCommand) {
      byCommand = new Map();
      operationStores.set(clientConfig, byCommand);
    }
    byCommand.set(commandName, store);
  }

  return store;
}

function readConfigValue<Config extends object>(
  name: string,
  instruction: ConfigInstruction,
  clientConfig: Config
): Promise<any> {
  return createConfigValueProvider<Config & Record<string, unknown>>(
    instruction.name,
    name,
    clientConfig as Config & Record<string, unknown>,
    instruction.type !== "builtInParams"
  )();
}

/**
 * The headers of the client's custom endpoint. With cacheEndpoints, the endpoint is read once per client,
 * so its URL is not parsed on each request.
 */
async function getCustomEndpointHeaders(config: {
  endpoint: () => Promise<Endpoint>;
  cacheEndpoints?: boolean;
}): Promise<Endpoint["headers"] | undefined> {
  const cache = config.cacheEndpoints === true;
  const known = cache ? customEndpointHeaders.get(config) : undefined;
  if (known && known.source === config.endpoint) {
    return known.headers;
  }
  const headers = (await config.endpoint())?.headers;
  if (cache) {
    customEndpointHeaders.set(config, { source: config.endpoint, headers });
  }
  return headers;
}
