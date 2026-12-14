import { getPosts } from "#lib/blog/posts.js";
import { getNowUpdates } from "#lib/now/updates.js";
import type { RequestHandler } from "./$types";

export const prerender = true;

const SITE = "https://www.antoniorossi.net";

// Tag pages are left out: they only list posts, and Google already chooses not to index most of them.
const PAGES = ["/", "/about", "/blog", "/career", "/colophon", "/contact", "/terms"];

interface Entry {
  path: string;
  lastmod?: string;
}

export const GET: RequestHandler = async () => {
  const [posts, [latest, ...archive]] = await Promise.all([getPosts(), getNowUpdates()]);

  const entries: Entry[] = [
    ...PAGES.map((path) => ({ path })),
    { path: "/now", lastmod: latest?.date },
    // The newest update's own URL redirects to /now, so only older ones are pages.
    ...archive.map(({ slug, date }) => ({ path: `/now/${slug}`, lastmod: date })),
    ...posts.map(({ slug, date }) => ({ path: `/blog/${slug}`, lastmod: date.slice(0, 10) }))
  ];

  return new Response(xml(entries), { headers: { "Content-Type": "application/xml" } });
};

const xml = (entries: Entry[]) => `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries
  .map(
    ({ path, lastmod }) =>
      `  <url><loc>${SITE}${path}</loc>${lastmod ? `<lastmod>${lastmod}</lastmod>` : ""}</url>`
  )
  .join("\n")}
</urlset>
`;
