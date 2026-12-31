import { getCover } from "#lib/blog/covers.js";
import { getPosts } from "#lib/blog/posts.js";
import { absoluteUrl, SITE_URL } from "#lib/utils.js";
import type { RequestHandler } from "./$types";
import type { PostMetadata } from "#lib/types.js";

export const prerender = true;

export const GET: RequestHandler = async () => {
  const posts = await getPosts();
  const body = xml(posts);

  // Browsers ignore the stylesheet of a feed served as application/rss+xml and show raw text
  return new Response(body, { headers: { "Content-Type": "application/xml" } });
};

const escapeXml = (str: string) =>
  str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");

/*
  rss.css styles the feed for anyone who opens it in a browser. Chrome dropped XSLT in November
  2026, so the links on that page are XHTML elements (h:), which feed readers skip.
*/

// RSS 2.0 wants RFC 822 dates ("Mon, 15 Dec 2026 00:00:00 GMT"), not ISO timestamps
const rfc822 = (date: string) => new Date(date).toUTCString();

const item = (post: PostMetadata) => {
  const url = `${SITE_URL}/blog/${post.slug}`;
  const cover = getCover(post.mainImage);
  const image = cover ? escapeXml(absoluteUrl(cover)) : undefined;
  return `
    <item>
      <title>${escapeXml(post.title)}</title>
      <link>${url}</link>
      <guid isPermaLink="true">${url}</guid>
      <pubDate>${rfc822(post.date)}</pubDate>
      <description>${escapeXml(post.subtitle)}</description>
      <h:a href="${url}">Read the post<h:span aria-hidden="true"> →</h:span></h:a>${
        image
          ? `
      <content:encoded><![CDATA[<img src="${image}" alt="${escapeXml(post.mainImageAlt ?? post.title)}" style="max-width:100%;height:auto;" /><p>${escapeXml(post.subtitle)}</p>]]></content:encoded>
      <media:content url="${image}" type="image/jpeg" medium="image" />
      <media:thumbnail url="${image}" />`
          : ""
      }
    </item>`;
};

const xml = (posts: PostMetadata[]) => `<?xml version="1.0" encoding="UTF-8"?>
<?xml-stylesheet href="/rss.css" type="text/css"?>
<rss version="2.0" xmlns:h="http://www.w3.org/1999/xhtml" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:content="http://purl.org/rss/1.0/modules/content/" xmlns:webfeeds="http://webfeeds.org/rss/1.0" xmlns:media="http://search.yahoo.com/mrss/">
  <channel>
    <title>Antonio Rossi Website</title>
    <link>${SITE_URL}/</link>
    <atom:link href="${SITE_URL}/rss.xml" rel="self" type="application/rss+xml" />
    <description>Blogging about open source, software development and simple rural living</description>
    <language>en-gb</language>${
      posts[0]
        ? `
    <lastBuildDate>${rfc822(posts[0].date)}</lastBuildDate>`
        : ""
    }
    <h:p>This is a web feed. Copy this page’s address into a feed reader and new posts will come to you. <h:a href="https://aboutfeeds.com/">What is a feed?</h:a></h:p>
    <webfeeds:cover image="${SITE_URL}/android-chrome-192x192.png" />
    <webfeeds:icon>${SITE_URL}/android-chrome-192x192.png</webfeeds:icon>
    <webfeeds:logo>${SITE_URL}/android-chrome-192x192.png</webfeeds:logo>
    <webfeeds:accentColor>34507f</webfeeds:accentColor>
    <webfeeds:related layout="card" target="browser" />${posts.map(item).join("")}
  </channel>
</rss>
`;
