/** The folder the site lives in: empty on its own domain, /jrproteam on GitHub Pages. Put it in front of every path that starts with a slash. */
export const ROOT = import.meta.env.BASE_URL.replace(/\/$/, '');
