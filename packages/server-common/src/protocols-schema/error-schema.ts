import { NormalizedSchema, TypeRegistry } from "@smithy/core/schema";
import { hasOwn, LazyJsonString, NumericValue } from "@smithy/core/serde";
import type { StaticErrorSchema } from "@smithy/types";

/**
 * Resolves the nearest registered error class in the prototype chain.
 *
 * @internal
 */
export const resolveErrorSchema = (error: object): StaticErrorSchema | undefined => TypeRegistry.getErrorSchema(error);

/** @internal */
export const getErrorName = (error: Error): string => {
  const name = error.name;
  return typeof name === "string" ? name : "UnknownError";
};

/**
 * Returns the own string message for an unmodeled error.
 * @internal
 */
export const getErrorMessage = (error: Error): string | undefined => {
  const message = hasOwn(error, "message") ? error.message : undefined;
  return typeof message === "string" ? message : undefined;
};

/**
 * Copies declared members before the protocol codec encodes their values.
 * Document and map schemas permit arbitrary keys. Structure schemas do not.
 *
 * @internal
 */
export const getModeledErrorBody = (schema: StaticErrorSchema, error: object): Record<string, any> =>
  filterValue(NormalizedSchema.of(schema), error);

const filterValue = (schema: NormalizedSchema, value: any): any => {
  if (typeof value === "function" || typeof value === "symbol") {
    return undefined;
  }
  if (
    value != null &&
    (typeof value === "string" || typeof value === "object") &&
    (schema.isBigDecimalSchema() || schema.isBigIntegerSchema())
  ) {
    return filterBigNumber(value, schema.isBigIntegerSchema());
  }
  if (value == null || typeof value !== "object" || schema.isDocumentSchema()) {
    return value;
  }
  if (schema.isStructSchema()) {
    const result: Record<string, any> = Object.create(null);
    const union = schema.isUnionSchema();
    for (const [name, member] of schema.structIterator()) {
      if (!hasOwn(value, name)) {
        continue;
      }
      const item = filterValue(member, value[name]);
      if (item != null) {
        result[name] = item;
        if (union) {
          return result;
        }
      }
    }
    if (union && hasOwn(value, "$unknown")) {
      const tuple = value.$unknown;
      if (Array.isArray(tuple) && tuple.length === 2 && hasOwn(tuple, "0") && hasOwn(tuple, "1")) {
        const key = tuple[0];
        if (typeof key === "string") {
          result.$unknown = [key, tuple[1]];
        }
      }
    }
    return result;
  }
  if (schema.isListSchema() && Array.isArray(value)) {
    const result: any[] = [];
    Object.defineProperty(result, "toJSON", { value: undefined });
    const member = schema.getValueSchema();
    for (let i = 0; i < value.length; ++i) {
      result[i] = hasOwn(value, String(i)) ? filterValue(member, value[i]) : undefined;
    }
    return result;
  }
  if (schema.isMapSchema()) {
    const result: Record<string, any> = Object.create(null);
    const member = schema.getValueSchema();
    for (const [key, item] of Object.entries(value)) {
      const filtered = filterValue(member, item);
      if (filtered !== undefined) {
        result[key] = filtered;
      }
    }
    return result;
  }
  if (schema.isTimestampSchema() && value instanceof Date) {
    const time = Date.prototype.getTime.call(value);
    return Number.isFinite(time) ? new Date(time) : undefined;
  }
  if (schema.isBlobSchema() && value instanceof Uint8Array) {
    return value;
  }
  if (schema.isStringSchema()) {
    const mediaType = schema.getMergedTraits().mediaType;
    if (mediaType === "application/json" || mediaType?.endsWith("+json")) {
      const text = LazyJsonString.from(value).toString();
      return typeof text === "string" ? text : undefined;
    }
  }
  return schema.isUnitSchema() ? Object.create(null) : undefined;
};

/** Big decimals can reach the JSON writer as raw tokens. Validate their text without converting it to a number. */
const filterBigNumber = (value: any, integer: boolean): string | bigint | NumericValue | undefined => {
  let text: unknown;
  if (typeof value === "string") {
    text = value;
  } else if (value.type === "bigDecimal") {
    text = value.string;
  } else if (typeof value.toFixed === "function" && typeof value.toJSON === "function") {
    // big.js uses exponent notation for large decimals. BigInt requires integer digits.
    text = integer ? value.toFixed() : value.toJSON();
  }
  if (typeof text !== "string") {
    return undefined;
  }
  if (integer) {
    return /^-?\d+$/.test(text) ? (typeof value === "string" ? text : BigInt(text)) : undefined;
  }
  const normalized = text.replace(/^(-?)\./, (_, sign) => sign + "0.");
  if (!/^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?$/.test(normalized)) {
    return undefined;
  }
  return typeof value === "string" ? value : new NumericValue(normalized, "bigDecimal");
};
