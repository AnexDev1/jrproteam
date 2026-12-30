import { ROOT } from '../data/root.js';
const pages = ['', 'team', 'about', 'partners', 'contact'];
export const GET = ({ site }) => {
  const u = (b, p) => new URL(`${ROOT}${b}/${p}`, site).href;
  const alt = (p) => [['en', ''], ['am', '/am'], ['x-default', '']].map(([l, b]) => `<xhtml:link rel="alternate" hreflang="${l}" href="${u(b, p)}"/>`).join('');
  const urls = ['', '/am'].flatMap((b) => pages.map((p) => `<url><loc>${u(b, p)}</loc>${alt(p)}</url>`)).join('');
  return new Response(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">${urls}</urlset>`, { headers: { 'Content-Type': 'application/xml' } });
};
