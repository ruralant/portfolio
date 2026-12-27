import { expect, test, type Page } from "@playwright/test";
import { navigation } from "../src/lib/navigation.js";

// Links only preload once the page has hydrated, so wait for that before recording requests.
const recordRequests = async (page: Page, path: string) => {
  await page.goto(path, { waitUntil: "networkidle" });
  const paths: string[] = [];
  page.on("request", (request) => paths.push(new URL(request.url()).pathname));
  return {
    data: () => paths.filter((path) => path.endsWith("/__data.json")),
    code: () => paths.filter((path) => path.startsWith("/_app/immutable/nodes/"))
  };
};

test.describe("Link preloading", () => {
  test("should fetch a header link's page on hover", async ({ page }) => {
    const requests = await recordRequests(page, "/");
    await page.getByRole("banner").getByRole("link", { name: "Blog" }).hover();
    await expect.poll(requests.data).toEqual(["/blog/__data.json"]);
    await expect.poll(requests.code).toHaveLength(1);
    await expect(page).toHaveURL("/");
  });

  test("should fetch a post on press, not on hover", async ({ page }) => {
    const requests = await recordRequests(page, "/blog");
    await page.getByRole("main").getByRole("listitem").getByRole("link").first().hover();
    await page.waitForTimeout(300);
    expect([...requests.data(), ...requests.code()]).toEqual([]);

    await page.mouse.down();
    await expect.poll(requests.code).toHaveLength(1);
    await expect(page).toHaveURL("/blog");
  });

  test("should load the menu pages' code when the mobile menu opens", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    const requests = await recordRequests(page, "/terms");
    expect(requests.code()).toEqual([]);

    await page.getByRole("button", { name: "Menu" }).click();
    await expect.poll(requests.code).toHaveLength(navigation.length);
    expect(requests.data()).toEqual([]);
  });
});
