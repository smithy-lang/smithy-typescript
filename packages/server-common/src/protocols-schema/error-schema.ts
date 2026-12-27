import { TypeRegistry } from "@smithy/core/schema";
import type { StaticErrorSchema } from "@smithy/types";

/**
 * Resolves a modeled error by its static shape ID in the serving package's registries.
 * Older handlers omit the registry list. For those handlers, use the shared registry for the shape's namespace.
 * @internal
 */
export const resolveErrorSchema = (error: object, registries?: readonly TypeRegistry[]): StaticErrorSchema | null => {
  const shapeId = Object.getPrototypeOf(error)?.constructor?.shapeId;
  if (typeof shapeId !== "string" || !shapeId.includes("#")) {
    return null;
  }
  if (!registries) {
    const shared = TypeRegistry.registries.get(shapeId.slice(0, shapeId.indexOf("#")));
    return shared ? lookupErrorSchema(shared, shapeId) : null;
  }
  for (const registry of registries) {
    const schema = lookupErrorSchema(registry, shapeId);
    if (schema) {
      return schema;
    }
  }
  return null;
};

const lookupErrorSchema = (registry: TypeRegistry, shapeId: string): StaticErrorSchema | null => {
  try {
    const schema = registry.getSchema(shapeId);
    return Array.isArray(schema) && schema[0] === -3 ? (schema as StaticErrorSchema) : null;
  } catch {
    // getSchema throws when the shape ID is absent.
    return null;
  }
};
