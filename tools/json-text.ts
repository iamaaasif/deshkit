import { readFileSync } from 'node:fs';

/**
 * A data file becomes a function that parses its text on first use, so importing the package stays quick.
 * `open` in packages/js/src/table.ts calls it.
 */
export const jsonText = {
  name: 'json-text',
  load(id: string): { code: string; moduleType: 'js' } | null {
    if (!id.endsWith('.json')) return null;
    if (id.endsWith('package.json')) return null;
    const text = JSON.stringify(JSON.stringify(JSON.parse(readFileSync(id, 'utf8'))));
    return { code: `let value;\nexport default () => (value ??= JSON.parse(${text}));`, moduleType: 'js' };
  },
};
