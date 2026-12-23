import * as s from '@deshkit/shared';
import {
  McpServer,
  ProtocolError,
  ProtocolErrorCode,
  type ReadResourceResult,
  ResourceNotFoundError,
  ResourceTemplate,
  type Variables,
} from '@modelcontextprotocol/server';
import * as d from 'deshkit';
import * as z from 'zod';
import manifest from '../package.json' with { type: 'json' };
import { page, tools } from './tools.ts';

export const VERSION: string = (manifest as { version: string }).version;

const SOURCES = `Deshkit ${d.DATA_VERSION}, ${d.DATA_LICENSE}. Full list: list_datasets`;
const INSTRUCTIONS =
  'Reference data for Bangladesh. Use search_places to turn a name into an id, then the other tools. When a tool finds ' +
  'nothing, say so and do not guess. Say when a holiday depends on the moon, when a date is not verified, and that ' +
  'checking a phone number or an ID only checks its form.';

/** What to try next, for an assistant that got an error. */
const HINTS: Partial<Record<d.ErrorKind, string>> = {
  not_found: 'Use search_places or search_post_offices to find it by name.',
  year_not_covered: 'Say that there is no data for that year, and do not guess.',
};

/** Tell the client that what it sent is wrong, instead of that the server broke. */
function wrongParams<T>(run: () => T): T {
  try {
    return run();
  } catch (error) {
    throw error instanceof d.DeshkitError ? new ProtocolError(ProtocolErrorCode.InvalidParams, error.message) : error;
  }
}

/** A new server with all tools, resources and prompts. It keeps nothing between calls. */
export function createServer(): McpServer {
  // The data only changes with a new version of the package, so clients may keep lists and resources for a day.
  const day = { ttlMs: 86_400_000, cacheScope: 'public' as const };
  const server = new McpServer(
    { name: 'deshkit', title: 'Deshkit: Bangladesh reference data', version: VERSION },
    {
      instructions: INSTRUCTIONS,
      maxToolInputElements: 50,
      cacheHints: {
        'server/discover': day,
        'tools/list': day,
        'prompts/list': day,
        'resources/list': day,
        'resources/templates/list': day,
        'resources/read': day,
      },
    },
  );
  for (const tool of tools) {
    const outputSchema = tool.output.extend({
      data_version: z.string(),
      sources: z.string().describe('Mention this when you show the data to other people'),
    });
    server.registerTool(
      tool.name,
      {
        title: tool.title,
        description: tool.description,
        inputSchema: tool.input,
        outputSchema,
        annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
      },
      (input) => {
        try {
          const { data, text } = tool.run(input as never);
          return {
            content: [{ type: 'text', text }],
            structuredContent: { ...(data as object), data_version: d.DATA_VERSION, sources: SOURCES },
          };
        } catch (error) {
          if (!(error instanceof d.DeshkitError)) throw error;
          const hint = HINTS[error.kind];
          return { isError: true, content: [{ type: 'text', text: `${error.message}.${hint ? ` ${hint}` : ''}` }] };
        }
      },
    );
  }

  const names = Object.keys(s.datasets);
  const complete = { name: (start: string): string[] => names.filter((n) => n.startsWith(start)) };
  const read = (uri: URL, { name, cursor }: Variables): ReadResourceResult => {
    const dataset = Object.hasOwn(s.datasets, String(name)) ? s.datasets[String(name)] : undefined;
    if (!dataset) throw new ResourceNotFoundError(uri.href);
    const all = dataset.rows();
    const { rows, next } = wrongParams(() => page(all, cursor === undefined ? undefined : String(cursor)));
    const body = { data_version: d.DATA_VERSION, sources: SOURCES, total: all.length, next_cursor: next };
    return {
      contents: [
        { uri: uri.href, mimeType: 'application/json', text: JSON.stringify({ ...body, rows: rows.map(d.toPlain) }) },
      ],
    };
  };
  // Two templates, because one with `{?cursor}` does not match an address without it.
  server.registerResource(
    'dataset_page',
    new ResourceTemplate('deshkit://datasets/{name}{?cursor}', { list: undefined, complete }),
    {
      title: 'The next page of a dataset',
      description: 'The next 100 rows. The cursor is the next_cursor of the page before',
      mimeType: 'application/json',
    },
    read,
  );
  server.registerResource(
    'dataset',
    new ResourceTemplate('deshkit://datasets/{name}', {
      list: () => ({
        resources: names.map((name) => ({
          name,
          uri: `deshkit://datasets/${name}`,
          description: s.datasets[name]?.summary,
          mimeType: 'application/json',
        })),
      }),
      complete,
    }),
    { title: 'A dataset', description: 'The first 100 rows as JSON, and next_cursor', mimeType: 'application/json' },
    read,
  );
  const text = (name: string, title: string, mimeType: string, body: string): void => {
    server.registerResource(name, `deshkit://${name}`, { title, mimeType }, (uri) => ({
      contents: [{ uri: uri.href, mimeType, text: body }],
    }));
  };
  text('attribution', 'The text to show when you pass the data on', 'text/plain', d.attribution());
  text('changelog', 'What changed in the data', 'text/markdown', s.changes);

  const prompt = (
    name: string,
    title: string,
    description: string,
    args: z.ZodObject,
    body: (a: never) => string,
  ): void => {
    server.registerPrompt(name, { title, description, argsSchema: args }, (given) => ({
      description,
      messages: [{ role: 'user', content: { type: 'text', text: body(given as never) } }],
    }));
  };
  prompt(
    'bd_address_form',
    'Bangladeshi address form',
    'Build an address form with the right fields and choices',
    z.object({ technology: z.string().max(100).optional().describe('Such as React, Laravel or plain HTML') }),
    ({ technology }: { technology?: string }) =>
      `Build a form for an address in Bangladesh${technology ? ` with ${technology}` : ''}.

Fields, in this order: name, phone, division, district, upazila or city corporation, union or area (optional), postcode, and house and road.
- Division, district and the next level are lists that depend on the choice before. Get them from list_children: start with search_places at the level division, then use the id of each choice. Store the Deshkit id with the name, because names change.
- A district has upazilas and can also have city corporations. Show both in one list.
- Suggest postcodes with search_post_offices and the district's id. A person may type another one, because the postal thana is not always the upazila.
- Check the phone with validate_identifier, kind phone. Accept Bangla digits, spaces and +880.
- Show both the English and the Bangla name, and let a person search in either.
- Do not ask for an NID unless the law requires it.

Use the data from the tools and not names from memory.`,
  );
  prompt(
    'holiday_planner',
    'Plan around holidays',
    'Plan work, travel or deliveries around the holidays of a year',
    z.object({
      year: z.string().max(4).describe('Such as 2027'),
      plan: z.string().max(500).optional().describe('What you are planning'),
      kind: z.enum(['government', 'bank']).optional().describe('Whose holidays matter'),
    }),
    ({ year, plan, kind = 'government' }: { year: string; plan?: string; kind?: string }) =>
      `Help me plan around the holidays of ${year} in Bangladesh.${plan ? ` I am planning: ${plan}` : ''}

1. Get the holidays with get_holidays. What matters here is when ${kind === 'bank' ? 'banks' : 'government offices'} are closed.
2. Show the long breaks: holidays that join the weekend, which is Friday and Saturday. Check the days around them with check_working_day, kind ${kind}.
3. Say clearly which dates depend on the moon and can move by a day, and which are known only from news reports.
4. Suggest dates that do not depend on those.

If there is no data for ${year}, say so and do not guess the dates.`,
  );
  return server;
}
