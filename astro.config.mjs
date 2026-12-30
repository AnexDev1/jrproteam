import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://jrprocyclingteam.com',
  build: { format: 'preserve' },
  trailingSlash: 'ignore', // the host serves /team and /am/, and so must the local preview
  devToolbar: { enabled: false },
});
