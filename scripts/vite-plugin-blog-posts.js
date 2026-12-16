import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const ID = "virtual:blog-posts";
const RESOLVED_ID = `\0${ID}`;
const BLOG = "src/blog";
// The pattern the CMS's slug field enforces; it also makes a slug safe to write into code
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const LINK = /\bblog\/([a-z0-9]+(?:-[a-z0-9]+)*)/g;
const TEXT_FILE = /\.(md|svelte|ts|js|json)$/;

/** @param {string} dir @returns {string[]} */
const filesIn = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? filesIn(join(dir, entry.name)) : [join(dir, entry.name)]
  );

/** @param {string} root */
const readPosts = (root) =>
  readdirSync(join(root, BLOG))
    .filter((file) => file.endsWith(".md"))
    .map((file) => {
      if (!SLUG.test(file.slice(0, -3))) {
        throw new Error(
          `${BLOG}/${file}: name posts with lowercase letters, numbers and hyphens only`
        );
      }
      const source = readFileSync(join(root, BLOG, file), "utf8");
      const frontmatter = source.match(/^---\n([\s\S]*?)\n---/)?.[1] ?? "";
      return {
        slug: file.slice(0, -3),
        source,
        published: /^published:\s*true\s*$/m.test(frontmatter)
      };
    });

/**
 * Published posts, plus every draft that a shipped page links to: the prerender crawl follows
 * those links and builds the draft, so it has to load. Links inside a draft count only once
 * that draft ships itself.
 *
 * @param {string} root
 */
const shippedSlugs = (root) => {
  const posts = readPosts(root);
  const drafts = new Map(posts.filter((post) => !post.published).map((p) => [p.slug, p.source]));
  const shipped = new Set(posts.filter((post) => post.published).map((post) => post.slug));

  const queue = [
    ...posts.filter((post) => post.published).map((post) => post.source),
    ...filesIn(join(root, "src"))
      .filter((file) => TEXT_FILE.test(file) && !file.startsWith(join(root, BLOG)))
      .map((file) => readFileSync(file, "utf8"))
  ];

  for (let text = queue.pop(); text !== undefined; text = queue.pop()) {
    for (const [, slug] of text.matchAll(LINK)) {
      const draft = drafts.get(slug);
      if (draft !== undefined && !shipped.has(slug)) {
        shipped.add(slug);
        queue.push(draft);
      }
    }
  }

  return [...shipped].sort();
};

/**
 * Serves `virtual:blog-posts`, a Map from slug to a lazy import of that post, which
 * blog/[slug]/+page.ts loads posts through. A template literal import there would let Vite
 * bundle every file in src/blog, so any draft could be read in the browser's JavaScript.
 * Builds list only the posts they ship; `vite dev` lists every post so drafts can be previewed.
 *
 * @returns {import("vite").Plugin}
 */
export function blogPosts() {
  let serve = false;
  let root = process.cwd();

  return {
    name: "blog-posts",
    configResolved(config) {
      serve = config.command === "serve";
      root = config.root;
    },
    configureServer(server) {
      // A post added or removed while `vite dev` runs changes the map
      const refresh = (/** @type {string} */ file) => {
        if (!file.endsWith(".md") || !file.includes(`/${BLOG}/`)) return;
        for (const environment of Object.values(server.environments)) {
          const module = environment.moduleGraph.getModuleById(RESOLVED_ID);
          if (module) environment.moduleGraph.invalidateModule(module);
        }
        server.ws.send({ type: "full-reload" });
      };
      server.watcher.on("add", refresh);
      server.watcher.on("unlink", refresh);
    },
    resolveId(id) {
      if (id === ID) return RESOLVED_ID;
    },
    load(id) {
      if (id !== RESOLVED_ID) return;
      const slugs = serve ? readPosts(root).map((post) => post.slug) : shippedSlugs(root);
      const entries = slugs.map((slug) => `  ["${slug}", () => import("/${BLOG}/${slug}.md")]`);
      return `export default new Map([\n${entries.join(",\n")}\n]);\n`;
    }
  };
}
