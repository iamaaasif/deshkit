/** The OpenAPI 3.1 document, made from the route table. */
import { named } from '@deshkit/shared';
import { DATA_VERSION } from 'deshkit';
import * as z from 'zod';
import type { Route } from './routes.ts';

type Json = Record<string, unknown>;

export const Problem: z.ZodType = z.strictObject({
  title: z.string(),
  status: z.int(),
  detail: z.string(),
  kind: z
    .enum([
      'invalid_date',
      'invalid_number',
      'out_of_range',
      'not_found',
      'year_not_covered',
      'invalid_argument',
      'method_not_allowed',
      'too_large',
      'too_many_requests',
      'internal',
    ])
    .describe('For programs. The other fields are for people'),
});

// A named type appears once, in `components`, with links to it.
for (const [id, schema] of Object.entries({ ...named, Problem })) {
  z.globalRegistry.add(schema, { ...z.globalRegistry.get(schema), id });
}

const PROBLEMS: Record<string, string> = {
  '400': 'Something in the request is not right',
  '404': 'No such place, postcode or year',
  '413': 'The body is too large',
  '429': 'Too many requests. Retry-After says how many seconds to wait',
};

export function openApi(routes: Route[], options: { static?: boolean; version: string }): Json {
  const schemas: Json = {};
  /** A JSON Schema whose named parts are in `components`. Put in a list first, so that a named type becomes a link. */
  const schema = (type: z.ZodType, io: 'input' | 'output'): Json => {
    const { $defs = {}, items } = JSON.parse(
      JSON.stringify(z.toJSONSchema(z.array(type), { io })).replaceAll('#/$defs/', '#/components/schemas/'),
    ) as { $defs?: Record<string, Json>; items: Json };
    for (const [name, { id, ...body }] of Object.entries($defs)) schemas[name] = body;
    return items;
  };
  const parameters = (type: z.ZodObject, where: 'path' | 'query'): Json[] => {
    const { properties = {}, required = [] } = schema(type, 'input') as {
      properties?: Record<string, Json>;
      required?: string[];
    };
    return Object.entries(properties).map(([name, { description, ...body }]) => ({
      name,
      in: where,
      required: required.includes(name),
      ...(description ? { description } : {}),
      schema: body,
    }));
  };
  const problem = options.static ? {} : { 'application/problem+json': { schema: schema(Problem, 'output') } };

  const paths: Record<string, Json> = {};
  for (const route of routes) {
    const failures = Object.keys(PROBLEMS).filter((status) => status !== '413' || route.body);
    paths[route.every ? `${route.path}.json` : route.path] = {
      [route.method]: {
        operationId: route.id,
        summary: route.summary,
        parameters: [
          ...(route.params ? parameters(route.params, 'path') : []),
          ...(route.query && !options.static ? parameters(route.query, 'query') : []),
        ],
        ...(route.body
          ? {
              requestBody: { required: true, content: { 'application/json': { schema: schema(route.body, 'input') } } },
            }
          : {}),
        responses: {
          '200': {
            description: 'The answer',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: { data_version: { type: 'string' }, data: schema(route.data, 'output') },
                  required: ['data_version', 'data'],
                  additionalProperties: false,
                },
              },
            },
          },
          ...(options.static
            ? { '404': { description: PROBLEMS['404'] } }
            : Object.fromEntries(failures.map((s) => [s, { description: PROBLEMS[s], content: problem }]))),
        },
      },
    };
  }
  return {
    openapi: '3.1.1',
    info: {
      title: options.static ? 'Deshkit static API' : 'Deshkit API',
      version: options.version,
      description:
        `Bangladesh reference data ${DATA_VERSION}: places, postcodes, holidays, the Bangla calendar, taka and number forms. ` +
        'The data is CC BY 4.0; /v1/index.json has the text to show when you pass it on.',
      license: { name: 'MIT', identifier: 'MIT' },
    },
    // Files can be in any folder of a website, so their address is relative to this document.
    servers: [{ url: options.static ? '.' : '/' }],
    security: [],
    paths,
    components: { schemas },
  };
}
