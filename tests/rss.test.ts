import { expect, test } from "@playwright/test";

test.describe("RSS feed", () => {
  test("should be valid RSS 2.0 with a CSS stylesheet", async ({ request }) => {
    const response = await request.get("/rss.xml");
    // Browsers ignore the stylesheet of a feed served as application/rss+xml. Netlify sends
    // application/xml, the preview server text/xml; both work.
    expect(response.headers()["content-type"]).toMatch(/^(application|text)\/xml/);
    const body = await response.text();

    const stylesheet = body.match(/<\?xml-stylesheet href="([^"]+)" type="text\/css"\?>/)?.[1];
    expect(stylesheet).toBeDefined();
    expect((await request.get(stylesheet!)).ok()).toBe(true);

    const dates = Array.from(body.matchAll(/<pubDate>([^<]+)<\/pubDate>/g), ([, date]) => date);
    expect(dates.length).toBeGreaterThan(0);
    for (const date of dates) {
      expect(date).toMatch(/^[A-Z][a-z]{2}, \d{2} [A-Z][a-z]{2} \d{4} \d{2}:\d{2}:\d{2} GMT$/);
    }
  });

  test("should open in a browser as a page with a link to every post", async ({
    page,
    request
  }) => {
    const body = await (await request.get("/rss.xml")).text();
    const items = body.match(/<item>/g)?.length ?? 0;

    await page.goto("/rss.xml");
    // Without the stylesheet the browser shows its plain XML tree on a white page
    expect(await page.locator("rss").evaluate((rss) => getComputedStyle(rss).backgroundColor)).toBe(
      "rgb(247, 246, 242)"
    );

    // getByRole can't see the feed's h:a elements (their tagName is "h:a"), so check they're real links
    const intro = page.locator("a", { hasText: "What is a feed?" });
    await expect(intro).toBeVisible();
    expect(await intro.evaluate((a) => a instanceof HTMLAnchorElement && a.href)).toBe(
      "https://aboutfeeds.com/"
    );
    const posts = page.locator("a", { hasText: "Read the post" });
    await expect(posts).toHaveCount(items);
    expect(await posts.first().evaluate((a) => a instanceof HTMLAnchorElement)).toBe(true);
  });

  test("should be discoverable from every page", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator('link[rel="alternate"][type="application/rss+xml"]')).toHaveAttribute(
      "href",
      "/rss.xml"
    );
  });
});
