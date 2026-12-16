// No top-level import or export: in a module file, `declare module` augments instead of declaring.

/** Slug → lazy import of that post; see scripts/vite-plugin-blog-posts.js */
declare module "virtual:blog-posts" {
  import type { Component } from "svelte";
  import type { PostMetadata } from "#lib/types.js";

  const posts: Map<string, () => Promise<{ default: Component; metadata: PostMetadata }>>;
  export default posts;
}
