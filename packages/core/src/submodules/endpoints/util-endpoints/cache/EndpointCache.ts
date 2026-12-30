import type { EndpointParams, EndpointV2 } from "@smithy/types";

import { ENDPOINT_KEY_HINT, type EndpointKeyHint } from "./endpointKeyHint";

/**
 * Cache for endpoint ruleSet resolution.
 *
 * @internal
 */
export class EndpointCache {
  private capacity: number;
  private data = new Map<string, EndpointV2>();
  private parameters: string[] = [];
  private selections = new WeakMap<string[], number[]>();
  private areas = new Map<string, Map<string, EndpointV2>>();

  /**
   * @param [size] - desired average maximum capacity. A buffer of 10 additional keys will be allowed
   *                 before keys are dropped.
   * @param [params] - list of params to consider as part of the cache key.
   *
   * If the params list is not populated, no caching will happen.
   * This may be out of order depending on how the object is created and arrives to this class.
   */
  public constructor({ size, params }: { size?: number; params?: string[] }) {
    this.capacity = size ?? 50;
    if (params) {
      this.parameters = params;
    }
  }

  /**
   * @param endpointParams - query for endpoint.
   * @param resolver - provider of the value if not present.
   * @returns endpoint corresponding to the query.
   */
  public get(endpointParams: EndpointParams, resolver: () => EndpointV2): EndpointV2 {
    const hinted = this.getHinted(endpointParams, resolver);
    if (hinted !== undefined) {
      return hinted;
    }
    const key = this.hash(endpointParams);
    if (key === false) {
      return resolver();
    }

    if (!this.data.has(key)) {
      if (this.data.size > this.capacity + 10) {
        const keys = this.data.keys();
        let i = 0;
        while (true) {
          const { value, done } = keys.next();
          this.data.delete(value as string);
          if (done || ++i > 10) {
            break;
          }
        }
      }
      this.data.set(key, resolver());
    }
    return this.data.get(key)!;
  }

  public size() {
    let size = this.data.size;
    for (const area of this.areas.values()) {
      size += area.size;
    }
    return size;
  }

  /**
   * Looks up the endpoint by the hint made by the parameter resolver, instead of hashing each cache parameter.
   * The hint is used only if the values of the parameters are still those it was made from, since a provider
   * may have changed them.
   *
   * @returns the endpoint, or undefined when there is no hint or it does not apply.
   */
  private getHinted(endpointParams: EndpointParams, resolver: () => EndpointV2): EndpointV2 | undefined {
    const hint = (endpointParams as any)[ENDPOINT_KEY_HINT] as EndpointKeyHint | undefined;
    if (hint === undefined || this.parameters.length === 0) {
      return undefined;
    }
    let selected = this.selections.get(hint.names);
    if (!selected) {
      selected = [];
      for (let i = 0; i < hint.names.length; ++i) {
        if (this.parameters.includes(hint.names[i])) {
          selected.push(i);
        }
      }
      this.selections.set(hint.names, selected);
    }
    let key = "";
    for (const i of selected) {
      const raw = hint.values[i];
      if (endpointParams[hint.names[i]] !== raw) {
        return undefined;
      }
      const val = raw == null ? "\0" : String(raw);
      if (val.includes("|;")) {
        return undefined;
      }
      key += val + "|;";
    }

    let area = this.areas.get(hint.prefix);
    if (!area) {
      if (this.areas.size > this.capacity) {
        this.areas.delete(this.areas.keys().next().value as string);
      }
      area = new Map();
      this.areas.set(hint.prefix, area);
    }
    let endpoint = area.get(key);
    if (endpoint === undefined) {
      if (area.size > this.capacity + 10) {
        let i = 0;
        for (const evicted of area.keys()) {
          area.delete(evicted);
          if (++i > 10) {
            break;
          }
        }
      }
      endpoint = resolver();
      area.set(key, endpoint);
    }
    return endpoint;
  }

  /**
   * @returns cache key or false if not cachable.
   */
  private hash(endpointParams: EndpointParams): string | false {
    let buffer = "";
    const { parameters } = this;
    if (parameters.length === 0) {
      return false;
    }
    for (const param of parameters) {
      const raw = endpointParams[param];
      const val = raw == null ? "\0" : String(raw);
      if (val.includes("|;")) {
        return false;
      }
      buffer += val + "|;";
    }
    return buffer;
  }
}
