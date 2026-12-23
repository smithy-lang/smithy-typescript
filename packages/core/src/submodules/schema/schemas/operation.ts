import type { OperationSchema, SchemaRef, SchemaTraits, StaticOperationSchema } from "@smithy/types";

/**
 * Converts the static schema array into an object-form to adapt
 * to the signature of ClientProtocol classes.
 * @internal
 */
export const operation = (
  namespace: string,
  name: string,
  traits: SchemaTraits,
  input: SchemaRef,
  output: SchemaRef
): OperationSchema => ({
  name,
  namespace,
  traits,
  input,
  output,
});

/**
 * Caches the object form on the static schema, so caches keyed on the operation object persist across requests.
 *
 * @internal
 */
export const operationFromStatic = (schema: StaticOperationSchema): OperationSchema => {
  const [, ns, n, t, i, o] = schema ?? [];
  if (!schema) {
    return operation(ns, n, t, i, o);
  }
  return ((schema as StaticOperationSchema & { [objectForm]?: OperationSchema })[objectForm] ??= operation(
    ns,
    n,
    t,
    i,
    o
  ));
};

const objectForm = Symbol.for("@smithy/schema-op-obj");
