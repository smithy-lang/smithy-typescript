import type { QueryParameterBag } from "@smithy/types";

/**
 * @internal
 */
export function parseQueryString(querystring: string): QueryParameterBag {
  const query: QueryParameterBag = {};
  querystring = querystring.replace(/^\?/, "");

  if (querystring) {
    for (const pair of querystring.split("&")) {
      const separatorIndex = pair.indexOf("=");
      let key = separatorIndex < 0 ? pair : pair.slice(0, separatorIndex);
      let value = separatorIndex < 0 ? null : pair.slice(separatorIndex + 1);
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
