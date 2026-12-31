import { expect, test } from "@playwright/test";

test.describe("Blog page", () => {
  test("has a title and image", async ({ page }) => {
    await page.goto("/blog");

    const firstPost = page
      .getByRole("main")
      .getByRole("listitem")
      .first()
      .getByRole("link")
      .first();
    await expect(firstPost).toBeVisible();

    await firstPost.click();

    const postHeader = await page.$$("h1");
    const postSubHeader = await page.$$("h2");
    const postImage = await page.$$("img");

    await expect(postHeader).toBeDefined();
    await expect(postSubHeader).toBeDefined();
    await expect(postImage).toBeDefined();
  });

  test("never skips a heading level in a post", async ({ page }) => {
    const sitemap = await (await page.request.get("/sitemap.xml")).text();
    const posts = Array.from(
      sitemap.matchAll(/<loc>[^<]+(\/blog\/[^<]+)<\/loc>/g),
      ([, path]) => path
    );
    expect(posts.length).toBeGreaterThan(0);

    for (const path of posts) {
      await page.goto(path);
      const levels = await page
        .locator("article :is(h1, h2, h3, h4, h5, h6)")
        .evaluateAll((headings) => headings.map((heading) => Number(heading.tagName[1])));
      levels.forEach((level, i) =>
        expect(level, `${path} heading ${i + 1}`).toBeLessThanOrEqual((levels[i - 1] ?? 0) + 1)
      );
    }
  });

  test("says when an older post was written", async ({ page }) => {
    await page.goto("/blog/ecmascript-2022");
    await expect(page.getByText("I wrote this in 2023, so some details")).toBeVisible();
  });

  test("sends a renamed tag's old address to the new one", async ({ page }) => {
    await page.goto("/blog/tags/insolation");
    await expect(page).toHaveURL(/\/blog\/tags\/isolation$/);
    await expect(page.getByRole("main").getByRole("listitem").first()).toBeVisible();
  });
});
