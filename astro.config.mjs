import { defineConfig } from 'astro/config';

// The address used in share links and the sitemap. On Cloudflare Pages it is the project's own .pages.dev one,
// until SITE_HOST is set to the team's domain there.
const { SITE_HOST, CF_PAGES_URL } = process.env;
const host = SITE_HOST || (CF_PAGES_URL ? new URL(CF_PAGES_URL).hostname.split('.').slice(-3).join('.') : 'jrprocyclingteam.com');

export default defineConfig({
  site: `https://${host}`,
  build: { format: 'preserve' },
  trailingSlash: 'ignore', // the host serves /team and /am/, and so must the local preview
  devToolbar: { enabled: false },
});
