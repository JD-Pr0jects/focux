import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  site: 'https://jd-pr0jects.github.io',
  base: '/focux',
  output: 'static',
  build: { inlineStylesheets: 'never', assets: 'assets' },
  vite: { plugins: [tailwindcss()] },
});
