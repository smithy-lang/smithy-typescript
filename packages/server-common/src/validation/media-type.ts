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

// HTTP media-type grammar from RFC 9110. Match one parameter at a time
// so quoted values may contain delimiters without accepting a media type list.
const TOKEN = /[!#$%&'*+.^_`|~0-9A-Za-z-]+/.source;
const QUOTED_STRING = /"(?:[\t\x20\x21\x23-\x5b\x5d-\x7e\x80-\xff]|\\[\t\x20-\x7e\x80-\xff])*"/.source;
const MEDIA_TYPE = new RegExp("^" + TOKEN + "/" + TOKEN + "$");
const PARAMETER = new RegExp(";[ \\t]*(?:" + TOKEN + "=(?:" + TOKEN + "|" + QUOTED_STRING + "))?[ \\t]*", "y");

/**
 * Normalizes a single valid Content-Type media type.
 *
 * @internal
 */
export const getContentTypeMediaType = (value: string): string | undefined => {
  const mediaType = getMediaType(value);
  if (!MEDIA_TYPE.test(mediaType)) {
    return undefined;
  }

  let index = value.indexOf(";");
  while (index !== -1 && index < value.length) {
    PARAMETER.lastIndex = index;
    if (!PARAMETER.test(value)) {
      return undefined;
    }
    index = PARAMETER.lastIndex;
  }

  return mediaType.toLowerCase();
};
