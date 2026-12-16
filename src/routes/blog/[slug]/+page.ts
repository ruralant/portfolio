import { error } from "@sveltejs/kit";
import posts from "virtual:blog-posts";
import type { PageLoad } from "./$types";

// Universal on purpose: server loads can't return components. The map holds only the posts a
// build ships, so drafts no page links to stay out of the browser's JavaScript.
export const load: PageLoad = async ({ params }) => {
  const importPost = posts.get(params.slug);
  // A 404, not a redirect, so a page linking to a draft the map leaves out fails the build
  if (!importPost) error(404, "Not found");

  const Post = await importPost();
  return { Post: Post.default };
};
