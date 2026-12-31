import { expect, test } from "@playwright/test";

const SITE = "https://www.antoniorossi.net";

const metas = (html: string, property: string) =>
  Array.from(
    html.matchAll(new RegExp(`<meta property="${property}" content="([^"]*)"`, "g")),
    ([, content]) => content
  );

test.describe("Social previews", () => {
  test("should give every page in the sitemap one absolute og:image and its own og:url", async ({
    request
  }) => {
    const sitemap = await (await request.get("/sitemap.xml")).text();
    const paths = Array.from(
      sitemap.matchAll(/<loc>([^<]+)<\/loc>/g),
      ([, loc]) => new URL(loc).pathname
    );
    expect(paths.length).toBeGreaterThan(0);

    for (const path of paths) {
      const html = await (await request.get(path)).text();
      const images = metas(html, "og:image");
      expect(images, `${path} og:image`).toHaveLength(1);
      expect(images[0], `${path} og:image`).toMatch(/^https:\/\//);
      const image = new URL(images[0]);
      if (image.origin === SITE) {
        const file = await request.get(image.pathname);
        expect(file.ok(), `${path} links a missing ${images[0]}`).toBe(true);
      }
      expect(metas(html, "og:url"), `${path} og:url`).toEqual([SITE + path]);
    }
  });

  test("should preview every post with its own cover and that image's description", async ({
    page
  }) => {
    const sitemap = await (await page.request.get("/sitemap.xml")).text();
    const posts = Array.from(
      sitemap.matchAll(/<loc>[^<]+(\/blog\/[^<]+)<\/loc>/g),
      ([, path]) => path
    );
    expect(posts.length).toBeGreaterThan(0);

    const covers = new Set<string | null>();
    for (const path of posts) {
      await page.goto(path);
      const cover = page.locator("article img").first();
      if ((await cover.count()) === 0) continue;
      const meta = (property: string) =>
        page.locator(`meta[property="${property}"]`).getAttribute("content");

      const image = await meta("og:image");
      expect(image, `${path} needs a mainImage in its frontmatter`).not.toMatch(/og-image\.png$/);
      expect(covers, `${path} shares another post's cover`).not.toContain(image);
      covers.add(image);
      expect(await meta("og:image:alt"), `${path} mainImageAlt`).toBe(
        await cover.getAttribute("alt")
      );
    }
  });
});
