import type { PostMetadata } from "#lib/types.js";

export async function getPosts(): Promise<PostMetadata[]> {
  const modules = import.meta.glob<{ metadata: PostMetadata }>("../../blog/*.md", {
    eager: true
  });
  const posts = Object.values(modules)
    .map((post) => post.metadata)
    .filter((post) => post?.published)
    // mdsvex keeps frontmatter dates as written; the JSON API and RSS have always served timestamps
    .map((post) => ({ ...post, date: new Date(post.date).toISOString() }))
    .sort((post, next) => Date.parse(next.date) - Date.parse(post.date));

  return posts;
}

export async function getTags(): Promise<string[]> {
  const posts = await getPosts();
  return [...new Set(posts.flatMap((post) => post.tags))].sort((a, b) => a.localeCompare(b));
}
