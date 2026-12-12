import type { ApiBody } from '@nestjs/swagger';
import { z } from 'zod';
import type { JSONSchema } from 'zod/v4/core';

export type OpenApiSchema = Extract<Parameters<typeof ApiBody>[0], { schema: unknown }>['schema'];
type OpenApiSchemaObject = Exclude<OpenApiSchema, { $ref: string }>;

/** Swagger runs OpenAPI 3.0, so ask Zod for that dialect (boolean exclusive bounds, `nullable`). */
const OPENAPI_TARGET = 'openapi-3.0';

/**
 * OpenAPI schema for a request body, generated from the same Zod schema that validates it.
 * Throws at startup for recursive schemas (`$ref`/`$defs`), which an inline Swagger body can't resolve.
 */
export function toOpenApiSchema(schema: z.ZodType): OpenApiSchema {
  return convertSchema(z.toJSONSchema(schema, { io: 'input', target: OPENAPI_TARGET }));
}

function convertSchema(schema: JSONSchema.JSONSchema): OpenApiSchema {
  // Zod only emits $ref/$defs to point inside its own output ("#", "#/$defs/..."); inside an
  // inline Swagger body those would resolve against the whole API document, so refuse them.
  if (schema.$defs !== undefined || schema.$ref !== undefined) {
    throw new Error('toOpenApiSchema: recursive schemas ($ref/$defs) are not supported');
  }

  const converted: OpenApiSchemaObject = {
    type: schema.type,
    format: schema.format,
    title: schema.title,
    description: schema.description,
    default: schema.default,
    deprecated: schema.deprecated,
    readOnly: schema.readOnly,
    writeOnly: schema.writeOnly,
    nullable: schema.nullable,
    enum: schema.enum,
    const: schema.const,
    examples: schema.examples,
    multipleOf: schema.multipleOf,
    maxLength: schema.maxLength,
    minLength: schema.minLength,
    pattern: schema.pattern,
    maxItems: schema.maxItems,
    minItems: schema.minItems,
    uniqueItems: schema.uniqueItems,
    maxProperties: schema.maxProperties,
    minProperties: schema.minProperties,
    required: schema.required,
    contentEncoding: schema.contentEncoding,
    contentMediaType: schema.contentMediaType,
    ...convertBounds(schema),
    items: convertItems(schema.items),
    properties: convertRecord(schema.properties),
    patternProperties: convertRecord(schema.patternProperties),
    additionalProperties: convertAdditionalProperties(schema.additionalProperties),
    allOf: schema.allOf?.map(convertSchema),
    anyOf: schema.anyOf?.map(convertSchema),
    oneOf: schema.oneOf?.map(convertSchema),
    not: schema.not === undefined ? undefined : convertSubschema(schema.not),
  };
  return converted;
}

/** JSON Schema allows `true` (anything) and `false` (nothing) as schemas; OpenAPI 3.0 does not. */
function convertSubschema(schema: JSONSchema._JSONSchema): OpenApiSchema {
  if (schema === true) {
    return {};
  }
  if (schema === false) {
    return { not: {} };
  }
  return convertSchema(schema);
}

function convertRecord(
  record: Record<string, JSONSchema._JSONSchema> | undefined,
): Record<string, OpenApiSchema> | undefined {
  if (record === undefined) {
    return undefined;
  }
  return Object.fromEntries(Object.entries(record).map(([key, value]) => [key, convertSubschema(value)]));
}

/** OpenAPI 3.0 has no tuples, so a tuple's positional schemas become one `anyOf`. */
function convertItems(items: JSONSchema._JSONSchema | JSONSchema._JSONSchema[] | undefined): OpenApiSchema | undefined {
  if (items === undefined) {
    return undefined;
  }
  if (Array.isArray(items)) {
    return { anyOf: items.map(convertSubschema) };
  }
  return convertSubschema(items);
}

function convertAdditionalProperties(value: JSONSchema._JSONSchema | undefined): OpenApiSchema | boolean | undefined {
  if (value === undefined || typeof value === 'boolean') {
    return value;
  }
  return convertSchema(value);
}

interface OpenApiBounds {
  maximum?: number;
  minimum?: number;
  exclusiveMaximum?: boolean;
  exclusiveMinimum?: boolean;
}

/** Newer JSON Schema writes exclusive bounds as numbers; OpenAPI 3.0 wants the bound plus a boolean flag. */
function convertBounds(schema: JSONSchema.JSONSchema): OpenApiBounds {
  const bounds: OpenApiBounds = { maximum: schema.maximum, minimum: schema.minimum };
  if (typeof schema.exclusiveMaximum === 'number') {
    bounds.maximum = schema.exclusiveMaximum;
    bounds.exclusiveMaximum = true;
  } else {
    bounds.exclusiveMaximum = schema.exclusiveMaximum;
  }
  if (typeof schema.exclusiveMinimum === 'number') {
    bounds.minimum = schema.exclusiveMinimum;
    bounds.exclusiveMinimum = true;
  } else {
    bounds.exclusiveMinimum = schema.exclusiveMinimum;
  }
  return bounds;
}
