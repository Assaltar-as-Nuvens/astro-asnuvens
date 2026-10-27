import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';
import expressiveCode from 'astro-expressive-code';

export default defineConfig({
  site: 'https://assaltarasnuvens.net.br',
  integrations: [
    expressiveCode({
      themes: ['dracula', 'github-light'],
      styleOverrides: {
        borderRadius: '2px',
        borderWidth: '1px',
      },
    }),
  ],
  vite: {
    plugins: [tailwindcss()],
  },
});