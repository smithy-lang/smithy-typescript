import { hasOwn } from "@smithy/core/transport";

/**
 * Recursively parses object and populates value is node from
 * "#text" key if it's available
 *
 * @internal
 */
export const getValueFromTextNode = (obj: any) => {
  if (obj === null || typeof obj !== "object") {
    return obj;
  }

  for (const key in obj) {
    if (!hasOwn(obj, key)) {
      continue;
    }
    const child = obj[key];
    if (child === null || typeof child !== "object") {
      continue;
    }
    const text = child["#text"];
    if (text !== undefined) {
      obj[key] = text;
    } else {
      getValueFromTextNode(child);
    }
  }

  return obj;
};
