import { error } from "@sveltejs/kit";
import { blueskyPostUri, documentUri, PUBLICATION_URI } from "#lib/atproto.js";
import { getPosts } from "#lib/blog/posts.js";
import { SITE_URL } from "#lib/utils.js";
import type { RequestHandler } from "./$types";

export const prerender = Boolean(__ATPROTO_SIGNING_KEY__);

// The records scripts/netlify-plugin-atproto writes to the account after a production deploy
export const GET: RequestHandler = async () => {
  if (!__ATPROTO_SIGNING_KEY__) error(404, "Not found");
  const posts = await getPosts();

  return Response.json({
    publication: {
      uri: PUBLICATION_URI,
      icon: "android-chrome-512x512.png",
      value: {
        $type: "site.standard.publication",
        url: SITE_URL,
        name: "Antonio Rossi",
        description: "Blogging about open source, software development and simple rural living",
        preferences: { showInDiscover: true }
      }
    },
    documents: posts.map((post) => ({
      uri: documentUri(post),
      blueskyPost: post.blueskyPost && blueskyPostUri(post.blueskyPost),
      value: {
        $type: "site.standard.document",
        site: PUBLICATION_URI,
        path: `/blog/${post.slug}`,
        title: post.title,
        description: post.subtitle,
        tags: post.tags,
        publishedAt: post.date
      }
    }))
  });
};
