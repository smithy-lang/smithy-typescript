/**
 * Extracts the media type without parameters or surrounding HTTP optional whitespace.
 *
 * @internal
 */
export const getMediaType = (value: string): string => {
  const type = value.split(";", 1)[0];
  let start = 0;
  let end = type.length;
  while (type[start] === " " || type[start] === "\t") {
    start++;
  }
  while (end > start && (type[end - 1] === " " || type[end - 1] === "\t")) {
    end--;
  }
  return type.slice(start, end);
};
