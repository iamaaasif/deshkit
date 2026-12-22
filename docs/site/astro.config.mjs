import starlight from '@astrojs/starlight';
import { defineConfig } from 'astro/config';
import { REPOSITORY } from './repository.ts';

export default defineConfig({
  integrations: [
    starlight({
      title: 'Deshkit',
      description: 'Open reference data for Bangladesh',
      social: [{ icon: 'github', label: 'GitHub', href: REPOSITORY }],
      editLink: { baseUrl: `${REPOSITORY}/edit/main/docs/site/` },
      sidebar: [
        { label: 'Start', items: ['index', 'start'] },
        { label: 'The data', items: ['places', 'holidays', 'calendar', 'money', 'checks', 'updates'] },
        { label: 'More ways to use it', items: ['guides/laravel', 'guides/mcp', 'guides/server', 'guides/boundaries'] },
        { label: 'Reference', items: ['reference/functions', 'reference/data', 'reference/api'] },
      ],
    }),
  ],
});
