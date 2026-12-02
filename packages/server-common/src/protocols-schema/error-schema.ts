import { NormalizedSchema, TypeRegistry } from "@smithy/core/schema";
import { hasOwn, LazyJsonString, NumericValue } from "@smithy/core/serde";
import type { StaticErrorSchema } from "@smithy/types";

/**
 * Resolves a modeled error by its static shape ID in the serving package's registries.
 * Older handlers omit the registry list. For those handlers, use the class's own registration.
 * @internal
 */
export const resolveErrorSchema = (error: object, registries?: readonly TypeRegistry[]): StaticErrorSchema | null => {
  let ctor = Object.getPrototypeOf(error)?.constructor;
  const shapeId = ctor?.shapeId;
  if (typeof shapeId !== "string" || !shapeId.includes("#")) {
    return null;
  }
  if (registries) {
    for (const registry of registries) {
      const schema = lookupErrorSchema(registry, shapeId);
      if (schema) {
        return schema;
      }
    }
    return null;
  }

  // A subclass can inherit its generated error class's shape ID.
  while (ctor && !hasOwn(ctor, "shapeId")) {
    ctor = Object.getPrototypeOf(ctor);
  }
  const local = TypeRegistry.getLocalErrorRegistry?.(ctor);
  const shared = TypeRegistry.registries.get(shapeId.slice(0, shapeId.indexOf("#")));
  for (const registry of [local, shared]) {
    if (registry) {
      const schema = lookupErrorSchema(registry, shapeId);
      if (schema && registry.getErrorCtor(schema)?.prototype?.isPrototypeOf(error)) {
        return schema;
      }
    }
  }
  return null;
};

const lookupErrorSchema = (registry: TypeRegistry, shapeId: string): StaticErrorSchema | null => {
  try {
    const schema = registry.getSchema(shapeId);
    return Array.isArray(schema) && schema.length >= 6 && schema[0] === -3 ? (schema as StaticErrorSchema) : null;
  } catch {
    // getSchema throws when the shape ID is absent.
    return null;
  }
};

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
export const getModeledErrorBody = (schema: StaticErrorSchema, error: object, jsonName = false): Record<string, any> =>
  filterValue(NormalizedSchema.of(schema), error, jsonName);

/** Writes an own data property even when a prototype defines an accessor for this name. @internal */
export function defineErrorProperty(target: object, name: string, value: unknown): void {
  Object.defineProperty(target, name, { value, enumerable: true, writable: true, configurable: true });
}

const filterValue = (schema: NormalizedSchema, value: any, jsonName: boolean): any => {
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
    const result: Record<string, any> = {};
    const union = schema.isUnionSchema();
    for (const [name, member] of schema.structIterator()) {
      if (!hasOwn(value, name)) {
        continue;
      }
      const item = filterValue(member, value[name], jsonName);
      if (item != null) {
        defineErrorProperty(result, name, item);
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
          for (const [name, member] of schema.structIterator()) {
            const wireName = jsonName ? (member.getMergedTraits().jsonName ?? name) : name;
            if (key === wireName) {
              return result;
            }
          }
          return { $unknown: [key, tuple[1]] };
        }
      }
    }
    return result;
  }
  if (schema.isListSchema() && Array.isArray(value)) {
    const result: any[] = [];
    const member = schema.getValueSchema();
    for (let i = 0; i < value.length; ++i) {
      result[i] = hasOwn(value, String(i)) ? filterValue(member, value[i], jsonName) : undefined;
    }
    return result;
  }
  if (schema.isMapSchema()) {
    const result: Record<string, any> = {};
    const member = schema.getValueSchema();
    for (const [key, item] of Object.entries(value)) {
      const filtered = filterValue(member, item, jsonName);
      if (filtered !== undefined) {
        defineErrorProperty(result, key, filtered);
      }
    }
    return result;
  }
  if (schema.isTimestampSchema() && value instanceof Date) {
    const date = new Date(value);
    return Number.isFinite(date.getTime()) ? date : undefined;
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
  return schema.isUnitSchema() ? {} : undefined;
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
