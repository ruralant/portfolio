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
});
