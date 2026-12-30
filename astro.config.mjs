import { defineConfig } from 'astro/config';

// On Vercel the address is the project's own one, and becomes the team's domain once that is added there.
const host = process.env.VERCEL_PROJECT_PRODUCTION_URL || 'jrprocyclingteam.com';

export default defineConfig({
  site: `https://${host}`,
  build: { format: 'preserve' },
  trailingSlash: 'ignore', // the host serves /team and /am/, and so must the local preview
  devToolbar: { enabled: false },
});
