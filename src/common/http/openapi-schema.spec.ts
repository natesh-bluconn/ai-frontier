import { z } from 'zod';
import { toOpenApiSchema } from './openapi-schema.js';

/** Drops `undefined` keys the way Swagger's JSON output does, so assertions match the served document. */
function serialized(value: unknown): unknown {
  return JSON.parse(JSON.stringify(value));
}

describe('toOpenApiSchema', () => {
  it('converts an object schema with required, optional and nullable fields', () => {
    const inputSchema = z.strictObject({
      name: z.string().min(1).max(200),
      website: z.url().nullable(),
      note: z.string().optional(),
    });

    const actualSchema = serialized(toOpenApiSchema(inputSchema));

    expect(actualSchema).toMatchObject({
      type: 'object',
      required: ['name', 'website'],
      additionalProperties: false,
      properties: {
        name: { type: 'string', minLength: 1, maxLength: 200 },
        note: { type: 'string' },
      },
    });
  });

  it('writes exclusive bounds in the OpenAPI 3.0 form', () => {
    const inputSchema = z.object({ score: z.number().gt(0).lt(10) });

    const actualSchema = serialized(toOpenApiSchema(inputSchema));

    expect(actualSchema).toMatchObject({
      properties: {
        score: { type: 'number', minimum: 0, exclusiveMinimum: true, maximum: 10, exclusiveMaximum: true },
      },
    });
  });

  it('converts records and unions into OpenAPI subschemas', () => {
    const inputSchema = z.object({
      params: z.record(z.string(), z.union([z.string(), z.number()])),
      kind: z.enum(['RSS', 'API']),
    });

    const actualSchema = serialized(toOpenApiSchema(inputSchema));

    expect(actualSchema).toMatchObject({
      properties: {
        params: {
          type: 'object',
          additionalProperties: { anyOf: [{ type: 'string' }, { type: 'number' }] },
        },
        kind: { type: 'string', enum: ['RSS', 'API'] },
      },
    });
  });

  it('turns a "never" subschema into an OpenAPI "not anything" schema', () => {
    const inputSchema = z.object({ blocked: z.never().optional() });

    const actualSchema = serialized(toOpenApiSchema(inputSchema));

    expect(actualSchema).toMatchObject({ properties: { blocked: { not: {} } } });
  });

  it('rejects recursive schemas, which an inline body cannot reference', () => {
    interface InputNode {
      children: InputNode[];
    }
    const inputSchema: z.ZodType<InputNode> = z.object({
      get children() {
        return z.array(inputSchema);
      },
    });

    expect(() => toOpenApiSchema(inputSchema)).toThrow(/recursive schemas/);
  });
});
