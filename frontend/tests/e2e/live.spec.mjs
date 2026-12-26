import { test, expect } from "@playwright/test";

test.skip(process.env.WATCHTOWER_LIVE_BROWSER_TESTS !== "1", "requires a disposable Redis instance");

test("browser signs in and creates a project through the real API", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "one full browser-to-API flow is sufficient");

  await page.goto("/");
  await page.getByLabel("Email").fill("integration@example.com");
  await page.getByLabel("Password").fill("Strongpass1!");
  await page.getByRole("button", { name: "Enter Watchtower →" }).click();
  await expect(page.getByRole("region", { name: "Fleet overview" })).toBeVisible();

  await page.getByRole("button", { name: "Go to projects" }).click();
  await page.getByRole("button", { name: "＋ New project" }).click();
  const dialog = page.getByRole("dialog", { name: "Create a project" });
  await dialog.getByLabel("Project name").fill("Browser API integration");
  await dialog.getByRole("button", { name: "Create project" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("link", { name: "Browser API integration" })).toBeVisible();

  await page.reload();
  await expect(page.getByRole("link", { name: "Browser API integration" })).toBeVisible();
});
