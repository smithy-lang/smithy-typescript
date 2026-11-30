import type { QueryParameterBag } from "@smithy/types";

/**
 * @internal
 */
export function parseQueryString(querystring: string): QueryParameterBag {
  const query: QueryParameterBag = {};
  querystring = querystring.replace(/^\?/, "");

  if (querystring) {
    for (const pair of querystring.split("&")) {
      const separator = pair.indexOf("=");
      let key = separator === -1 ? pair : pair.slice(0, separator);
      let value = separator === -1 ? null : pair.slice(separator + 1);
      key = decodeURIComponent(key);
      if (value) {
        value = decodeURIComponent(value);
      }
      if (!(key in query)) {
        query[key] = value;
      } else if (Array.isArray(query[key])) {
        (query[key] as Array<string>).push(value as string);
      } else {
        query[key] = [query[key] as string, value as string];
      }
    }
  }

  return query;
}
