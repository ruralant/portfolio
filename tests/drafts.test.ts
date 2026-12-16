import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const BLOG = join(ROOT, "src/blog");
const BUILD = join(ROOT, "build");

const frontmatter = (source: string) => source.match(/^---\n([\s\S]*?)\n---/)?.[1] ?? "";

const drafts = readdirSync(BLOG)
  .filter((file) => file.endsWith(".md"))
  .map((file) => ({
    slug: file.slice(0, -3),
    meta: frontmatter(readFileSync(join(BLOG, file), "utf8"))
  }))
  .filter(({ meta }) => /^published:\s*false\s*$/m.test(meta))
  .map(({ slug, meta }) => ({ slug, title: meta.match(/^title:\s*"?(.*?)"?\s*$/m)?.[1] ?? "" }));

const filesIn = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? filesIn(join(dir, entry.name)) : [join(dir, entry.name)]
  );

test.describe("Drafts", () => {
  // A draft a built page links to is public anyway, as HTML.
  test("should keep every draft no page links to out of the browser's JavaScript", () => {
    const hidden = drafts.filter(({ slug }) => !existsSync(join(BUILD, "blog", `${slug}.html`)));
    test.skip(hidden.length === 0, "every post is published or linked");

    const scripts = filesIn(join(BUILD, "_app"))
      .filter((file) => file.endsWith(".js"))
      .map((file) => readFileSync(file, "utf8"));

    for (const { slug, title } of hidden) {
      expect(title, `${slug} has no title to look for`).not.toBe("");
      expect(
        scripts.some((script) => script.includes(title)),
        `the unpublished post "${slug}" ships in build/_app`
      ).toBe(false);
    }
  });
});
