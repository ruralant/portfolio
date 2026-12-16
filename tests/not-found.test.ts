import { expect, test } from "@playwright/test";

test.describe("Not found page", () => {
  test("should answer an unknown URL with a 404 and a way back", async ({ page }) => {
    const response = await page.goto("/this-page-does-not-exist");
    expect(response?.status()).toBe(404);
    await expect(page).toHaveTitle("Page not found · Antonio Rossi");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("This page isn’t here");
    await expect(page.getByRole("link", { name: "Read the blog" })).toBeVisible();
    await expect(page.getByRole("link", { name: "tell me" })).toBeVisible();
  });
});
