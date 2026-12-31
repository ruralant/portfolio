import { redirect } from "@sveltejs/kit";
import { getTags } from "#lib/blog/posts.js";
import type { PostMetadata } from "#lib/types.js";
import type { EntryGenerator, PageServerLoad } from "./$types";

// Tags that were once misspelt, so links to their old pages still work
const RENAMED: Record<string, string> = {
  insolation: "isolation",
  memorisation: "memoisation"
};

export const entries: EntryGenerator = async () =>
  [...(await getTags()), ...Object.keys(RENAMED)].map((tag) => ({ tag }));

export const load: PageServerLoad = async ({ fetch, params }) => {
  if (params.tag in RENAMED) redirect(308, `/blog/tags/${RENAMED[params.tag]}`);

  const response = await fetch(`/api/tags/${encodeURIComponent(params.tag)}.json`);
  const posts: PostMetadata[] = await response.json();
  return { tag: params.tag, posts };
};
