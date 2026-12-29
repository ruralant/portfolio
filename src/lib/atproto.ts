import type { PostMetadata } from "#lib/types.js";

/**
 * The site's AT Protocol account. Permanent: another host name here means another account. It is the
 * www host because the bare domain redirects, which did:web resolvers reject.
 */
export const ATPROTO_DID = "did:web:www.antoniorossi.net";
export const ATPROTO_HANDLE = "antoniorossi.net";

// Any fixed TID works, but changing it makes a new publication and orphans the old one
export const PUBLICATION_URI = `at://${ATPROTO_DID}/site.standard.publication/3mbbbntqk2222`;

const BASE32 = "234567abcdefghijklmnopqrstuvwxyz";

/**
 * standard.site records are keyed by TID, a timestamp in base32. Deriving it from the post's date
 * and slug lets a page name its record without storing the key; changing either makes a new record.
 */
const recordKey = (slug: string, date: string | Date): string => {
  let hash = 0x811c9dc5;
  for (let i = 0; i < slug.length; i++) {
    hash = Math.imul(hash ^ slug.charCodeAt(i), 0x01000193) >>> 0;
  }
  // The hash stands in for the microseconds, so posts from the same day get different keys
  let id = (BigInt(new Date(date).getTime()) * 1000n + BigInt(hash)) << 10n;
  let key = "";
  for (let i = 0; i < 13; i++) {
    key = BASE32[Number(id & 31n)] + key;
    id >>= 5n;
  }
  return key;
};

export const documentUri = (post: { slug: string; date: string | Date }): string =>
  `at://${ATPROTO_DID}/site.standard.document/${recordKey(post.slug, post.date)}`;

/** Turns a post's `blueskyPost` web address into its AT URI. The Bluesky post must be the site's own. */
export const blueskyPostUri = (url: NonNullable<PostMetadata["blueskyPost"]>): string => {
  const key = url.match(/^https:\/\/bsky\.app\/profile\/[^/]+\/post\/([a-z2-7]{13})$/)?.[1];
  if (!key) throw new Error(`blueskyPost isn't a Bluesky post address: ${url}`);
  return `at://${ATPROTO_DID}/app.bsky.feed.post/${key}`;
};
