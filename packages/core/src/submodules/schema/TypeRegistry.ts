import type { Schema as ISchema, StaticErrorSchema } from "@smithy/types";

import type { ErrorSchema } from "./schemas/ErrorSchema";

/**
 * A way to look up schema by their ShapeId values.
 *
 * @public
 */
export class TypeRegistry {
  public static readonly registries = new Map<string, TypeRegistry>();

  // Count explicit registrations. An error class can outlive a registry that copied its schema.
  private static readonly errorSchemas = new WeakMap<object, Map<StaticErrorSchema, number>>();
  private static readonly indexedExceptions = new WeakSet<Map<StaticErrorSchema, any>>();

  public constructor(
    public readonly namespace: string,
    private schemas: Map<string, ISchema> = new Map(),
    private exceptions: Map<StaticErrorSchema, any> = new Map()
  ) {
    if (!TypeRegistry.registries.has(namespace)) {
      /**
       * Still setting a publicly created registry into the
       * global map, in case code relies on it being accessible
       * via TypeRegistry::for().
       */
      TypeRegistry.registries.set(namespace, this);
    }
    if (!TypeRegistry.indexedExceptions.has(exceptions)) {
      TypeRegistry.indexedExceptions.add(exceptions);
      for (const [schema, ctor] of exceptions) {
        TypeRegistry.addErrorSchema(schema, ctor);
      }
    }
  }

  /**
   * Returns the schema of the nearest registered error prototype.
   * Each generated package can register its own class for the same shape ID.
   *
   * @internal
   */
  public static getErrorSchema(error: object): StaticErrorSchema | undefined {
    for (
      let proto = Object.getPrototypeOf(error);
      proto && proto !== Error.prototype && proto !== Object.prototype;
      proto = Object.getPrototypeOf(proto)
    ) {
      const schemas = TypeRegistry.errorSchemas.get(proto);
      if (schemas?.size) {
        return schemas.keys().next().value;
      }
    }
    return undefined;
  }

  /**
   * @param namespace - specifier.
   * @returns the TypeRegistry for that namespace, creating it if necessary.
   */
  public static for(namespace: string): TypeRegistry {
    return TypeRegistry.registries.get(namespace) ?? new TypeRegistry(namespace);
  }

  /**
   * Copies entries from another instance without changing the namespace of self.
   * The composition is additive but non-destructive and will not overwrite existing entries.
   *
   * @param other - another TypeRegistry.
   */
  public copyFrom(other: TypeRegistry) {
    const { schemas, exceptions } = this;
    for (const [k, v] of other.schemas) {
      if (!schemas.has(k)) {
        schemas.set(k, v);
      }
    }
    for (const [k, v] of other.exceptions) {
      if (!exceptions.has(k)) {
        exceptions.set(k, v);
        TypeRegistry.addErrorSchema(k, v);
      }
    }
  }

  /**
   * Adds the given schema to a type registry with the same namespace, and this registry.
   *
   * @param shapeId - to be registered.
   * @param schema - to be registered.
   */
  public register(shapeId: string, schema: ISchema) {
    const qualifiedName = this.normalizeShapeId(shapeId);
    for (const r of [this, TypeRegistry.for(qualifiedName.split("#")[0])]) {
      if (!r.schemas.has(qualifiedName)) {
        r.schemas.set(qualifiedName, schema);
      }
    }
  }

  /**
   * @param shapeId - query.
   * @returns the schema.
   */
  public getSchema(shapeId: string): ISchema {
    const id = this.normalizeShapeId(shapeId);
    if (!this.schemas.has(id)) {
      if (!shapeId.includes("#")) {
        const suffix = "#" + shapeId;
        const candidates: ISchema[] = [];
        for (const [shapeId, schema] of this.schemas.entries()) {
          if (shapeId.endsWith(suffix)) {
            candidates.push(schema);
          }
        }
        if (candidates.length === 1) {
          return candidates[0];
        }
      }
      throw new Error(`@smithy/core/schema - schema not found for ${id}`);
    }
    return this.schemas.get(id)!;
  }

  /**
   * Associates an error schema with its constructor.
   */
  public registerError(es: ErrorSchema | StaticErrorSchema, ctor: any) {
    const $error = es as StaticErrorSchema;
    const ns = $error[1];
    const qualifiedName = ns + "#" + $error[2];
    if (!ctor.hasOwnProperty?.("shapeId")) {
      // Backfill for older generated clients.
      ctor.shapeId = qualifiedName;
    }
    for (const r of [this, TypeRegistry.for(ns)]) {
      if (!r.schemas.has(qualifiedName) && !r.exceptions.has($error)) {
        r.schemas.set(qualifiedName, $error);
        r.exceptions.set($error, ctor);
        TypeRegistry.addErrorSchema($error, ctor);
      }
    }
  }

  /**
   * @param es - query.
   * @returns Error constructor that extends the service's base exception.
   */
  public getErrorCtor(es: ErrorSchema | StaticErrorSchema): any {
    const $error = es as StaticErrorSchema;
    if (this.exceptions.has($error)) {
      return this.exceptions.get($error);
    }
    const registry = TypeRegistry.for($error[1]);
    return registry.exceptions.get($error);
  }

  /**
   * The smithy-typescript code generator generates a synthetic (i.e. unmodeled) base exception,
   * because generated SDKs before the introduction of schemas have the notion of a ServiceBaseException, which
   * is unique per service/model.
   *
   * This is generated under a unique prefix that is combined with the service namespace, and this
   * method is used to retrieve it.
   *
   * The base exception synthetic schema is used when an error is returned by a service, but we cannot
   * determine what existing schema to use to deserialize it.
   *
   * @returns the synthetic base exception of the service namespace associated with this registry instance.
   */
  public getBaseException(): StaticErrorSchema | undefined {
    for (const exceptionKey of this.exceptions.keys()) {
      if (Array.isArray(exceptionKey)) {
        const [, ns, name] = exceptionKey;
        const id = ns + "#" + name;
        if (id.startsWith("smithy.ts.sdk.synthetic.") && id.endsWith("ServiceException")) {
          return exceptionKey;
        }
      }
    }
    return undefined;
  }

  /**
   * @param predicate - criterion.
   * @returns a schema in this registry matching the predicate.
   */
  public find(predicate: (schema: ISchema) => boolean) {
    for (const schema of this.schemas.values()) {
      if (predicate(schema)) {
        return schema;
      }
    }
    return undefined;
  }

  /**
   * Unloads the current TypeRegistry.
   */
  public clear() {
    for (const [schema, ctor] of this.exceptions) {
      const schemas = TypeRegistry.errorSchemas.get(ctor?.prototype);
      if (schemas) {
        const count = schemas.get(schema) ?? 0;
        if (count > 1) {
          schemas.set(schema, count - 1);
        } else {
          schemas.delete(schema);
        }
      }
    }
    this.schemas.clear();
    this.exceptions.clear();
  }

  private static addErrorSchema(schema: StaticErrorSchema, ctor: any) {
    if (!Array.isArray(schema) || schema[0] !== -3) {
      return;
    }
    const proto = ctor?.prototype;
    if (!proto || typeof proto !== "object" || proto === Error.prototype || proto === Object.prototype) {
      return;
    }
    let schemas = TypeRegistry.errorSchemas.get(proto);
    if (!schemas) {
      schemas = new Map();
      TypeRegistry.errorSchemas.set(proto, schemas);
    }
    schemas.set(schema, (schemas.get(schema) ?? 0) + 1);
  }

  private normalizeShapeId(shapeId: string) {
    if (shapeId.includes("#")) {
      return shapeId;
    }
    return this.namespace + "#" + shapeId;
  }
}
