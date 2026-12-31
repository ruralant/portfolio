import { expect, test } from "@playwright/test";

const LINKS = ["Blog", "Career", "About", "Now", "Colophon"];

test.describe("Navigation", () => {
  test("should show every section in the header on wide screens", async ({ page }) => {
    await page.goto("/");
    const nav = page.getByRole("navigation", { name: "Main" });
    for (const name of LINKS) await expect(nav.getByRole("link", { name })).toBeVisible();
    await expect(page.getByRole("button", { name: "Menu" })).toBeHidden();
  });

  test("should mark the current section", async ({ page }) => {
    await page.goto("/blog");
    const nav = page.getByRole("navigation", { name: "Main" });
    await expect(nav.getByRole("link", { name: "Blog" })).toHaveAttribute("aria-current", "page");
    await expect(nav.getByRole("link", { name: "Career" })).not.toHaveAttribute("aria-current");
  });

  test("should link the profiles and date the last update in the footer", async ({ page }) => {
    await page.goto("/");
    const elsewhere = page.getByRole("navigation", { name: "Elsewhere" });
    for (const name of ["GitHub", "Bluesky", "LinkedIn"]) {
      await expect(elsewhere.getByRole("link", { name })).toHaveAttribute("rel", /^me /);
    }
    await expect(page.getByRole("contentinfo").locator("time")).toHaveAttribute(
      "datetime",
      /^\d{4}-\d{2}-\d{2}$/
    );
  });

  test("should skip to the content from the first Tab stop", async ({ page }) => {
    await page.goto("/blog", { waitUntil: "networkidle" });
    const skipLink = page.getByRole("link", { name: "Skip to content" });
    await expect(skipLink).toHaveCSS("width", "1px");

    await page.keyboard.press("Tab");
    await expect(skipLink).toBeFocused();
    await expect(skipLink).toBeInViewport({ ratio: 1 });
    await expect(skipLink).toHaveCSS("padding", "8px 16px");

    await page.keyboard.press("Enter");
    await expect(page.getByRole("main")).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(page.getByRole("main").getByRole("link").first()).toBeFocused();
  });

  test.describe("on a phone", () => {
    test.use({ viewport: { width: 375, height: 812 } });

    test("should open a menu with every section and close it after navigating", async ({
      page
    }) => {
      await page.goto("/");
      await page.getByRole("button", { name: "Menu" }).click();

      const nav = page.getByRole("navigation", { name: "Main" });
      for (const name of LINKS) await expect(nav.getByRole("link", { name })).toBeVisible();

      await nav.getByRole("link", { name: "Colophon" }).click();
      await expect(page).toHaveURL(/\/colophon$/);
      await expect(page.getByRole("heading", { name: "Colophon", level: 1 })).toBeVisible();
      await expect(page.getByRole("button", { name: "Close" })).toBeHidden();
    });

    test("should close the menu with Escape", async ({ page }) => {
      await page.goto("/");
      await page.getByRole("button", { name: "Menu" }).click();
      await expect(page.getByRole("button", { name: "Close" })).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(page.getByRole("button", { name: "Close" })).toBeHidden();
    });
  });
});
