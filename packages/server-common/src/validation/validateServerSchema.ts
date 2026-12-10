/*
 * Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
 * SPDX-License-Identifier: Apache-2.0
 */

import { NormalizedSchema } from "@smithy/core/schema";
import { NumericValue } from "@smithy/core/serde";
import type { $SchemaRef, StaticStructureSchema } from "@smithy/types";

import type { ValidationExceptionField } from "./errors";
import { generateValidationMessage } from "./generateValidationMessage";
import type { ServerSchemaTraits } from "./serverSchemaTraits";
import { RequiredValidationFailure, type ValidationFailure } from "./types";
import { EnumValidator, IntegerEnumValidator, LengthValidator, PatternValidator, RangeValidator } from "./validators";

/**
 * Validates server input types and constraints.
 *
 * @public
 * @param schema - schema for the input.
 * @param data - input to validate.
 * @param path - JSON pointer to the input.
 * @returns validation messages, or an empty list for valid input.
 */
export function validateServerSchema(schema: $SchemaRef, data: unknown, path = ""): string[] {
  return getServerSchemaValidationFailures(schema, data, path).map((failure) => failure.message);
}

/**
 * Collects validation messages and their JSON pointers for the server pipeline.
 * @internal
 */
export function getServerSchemaValidationFailures(
  schema: $SchemaRef,
  data: unknown,
  path = ""
): ValidationExceptionField[] {
  const errors: ValidationExceptionField[] = [];
  if (data == undefined) {
    return errors;
  }

  const $ = NormalizedSchema.of(schema);
  const traits = $.getMergedTraits() as ServerSchemaTraits;
  const add = (failure: ValidationFailure | null) => {
    if (failure) {
      errors.push({ path: failure.path, message: generateValidationMessage(failure) });
    }
  };
  const typeError = (expected: string) =>
    errors.push({ path, message: `${path}: expected ${expected}, got ${typeof data}.` });
  const length = (actual: number) => {
    if (traits.length) {
      add(new LengthValidator(...traits.length).validate({ length: actual }, path));
    }
  };

  if ($.isStringSchema()) {
    if (typeof data !== "string") {
      typeError("string");
    } else {
      length(data.length);
      if (traits.pattern) {
        add(new PatternValidator(traits.pattern).validate(data, path));
      }
      if (traits.enum) {
        add(new EnumValidator(...traits.enum).validate(data, path));
      }
    }
  } else if ($.isNumericSchema()) {
    if (typeof data !== "number") {
      typeError("number");
    } else if (traits.integer && !Number.isInteger(data)) {
      errors.push({ path, message: `Value at '${path}' failed to satisfy constraint: Member must be an integer` });
    } else {
      if (traits.range) {
        add(new RangeValidator(...traits.range).validate(data, path));
      }
      if (traits.intEnum) {
        add(new IntegerEnumValidator(traits.intEnum).validate(data, path));
      }
    }
  } else if ($.isBigIntegerSchema()) {
    if (typeof data !== "bigint") {
      typeError("bigint");
    }
  } else if ($.isBigDecimalSchema()) {
    if (!(data instanceof NumericValue)) {
      typeError("NumericValue");
    }
  } else if ($.isBooleanSchema()) {
    if (typeof data !== "boolean") {
      typeError("boolean");
    }
  } else if ($.isBlobSchema()) {
    if (!$.isStreaming()) {
      if (!(data instanceof Uint8Array)) {
        typeError("Uint8Array");
      } else {
        length(data.byteLength);
      }
    }
  } else if ($.isTimestampSchema()) {
    if (!(data instanceof Date)) {
      typeError("Date");
    }
  } else if ($.isMapSchema()) {
    if (typeof data !== "object") {
      typeError("map object");
    } else {
      const entries = Object.entries(data as object);
      length(entries.length);
      for (const [key, value] of entries) {
        // The key constraint applies to the map, as in the official malformedEnum tests.
        errors.push(...getServerSchemaValidationFailures($.getKeySchema(), key, path));
        const memberPath = appendPointer(path, key);
        if (value == null) {
          if (!traits.sparse) {
            add(new RequiredValidationFailure(memberPath));
          }
        } else {
          errors.push(...getServerSchemaValidationFailures($.getValueSchema(), value, memberPath));
        }
      }
    }
  } else if ($.isListSchema()) {
    if (!Array.isArray(data)) {
      typeError("array (list)");
    } else {
      length(data.length);
      const seen = new Set<string>();
      for (let i = 0; i < data.length; ++i) {
        const memberPath = appendPointer(path, String(i));
        const value = data[i];
        if (traits.uniqueItems) {
          const serialized = JSON.stringify(value);
          if (seen.has(serialized)) {
            add({ constraintType: "uniqueItems", path: memberPath, failureValue: null });
          }
          seen.add(serialized);
        }
        if (value == null) {
          if (!traits.sparse) {
            add(new RequiredValidationFailure(memberPath));
          }
        } else {
          errors.push(...getServerSchemaValidationFailures($.getValueSchema(), value, memberPath));
        }
      }
    }
  } else if ($.isStructSchema()) {
    if (typeof data !== "object") {
      typeError(`{${$.getName(true)}}`);
    } else {
      let required = ($.getSchema() as StaticStructureSchema)?.[6] ?? 0;
      for (const [member, member$] of $.structIterator()) {
        const value = (data as Record<string, unknown>)[member];
        const memberPath = appendPointer(path, member);
        if (required-- > 0 && value == null) {
          add(new RequiredValidationFailure(memberPath));
        } else {
          errors.push(...getServerSchemaValidationFailures(member$, value, memberPath));
        }
      }
    }
  }
  return errors;
}

function appendPointer(path: string, segment: string): string {
  return `${path}/${segment.replace(/~/g, "~0").replace(/\//g, "~1")}`;
}
