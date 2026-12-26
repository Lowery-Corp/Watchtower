import { test, expect } from "@playwright/test";

test.skip(process.env.WATCHTOWER_LIVE_BROWSER_TESTS !== "1", "requires a disposable Redis instance");

test("new account can enter the UI through the real API", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "one browser-to-API registration flow is sufficient");
  const pageErrors = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  await page.goto("/");
  await page.getByRole("button", { name: "Create account" }).click();
  await page.getByLabel("Email").fill("integration@example.com");
  await page.getByLabel("Password").fill("Strongpass1!");
  await page.getByRole("button", { name: "Create account →" }).click();
  await expect(page.getByRole("region", { name: "Fleet overview" })).toBeVisible();
  expect(pageErrors).toEqual([]);
});

test("browser completes project, environment, and monitor workflows through the real API", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "one full browser-to-API flow is sufficient");
  test.setTimeout(45_000);
  const pageErrors = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  const projectName = `Browser API integration ${Date.now()}`;
  const renamedProject = `${projectName} updated`;
  const environmentName = "UI Production";
  const renamedEnvironment = "UI Staging";
  const monitorName = "UI Health";
  const renamedMonitor = "UI Health updated";

  await page.goto("/");
  await page.getByLabel("Email").fill("integration@example.com");
  await page.getByLabel("Password").fill("Strongpass1!");
  await page.getByRole("button", { name: "Enter Watchtower →" }).click();
  await expect(page.getByRole("region", { name: "Fleet overview" })).toBeVisible();

  await page.getByRole("button", { name: "Go to projects" }).click();
  await page.getByRole("button", { name: "＋ New project" }).click();
  const dialog = page.getByRole("dialog", { name: "Create a project" });
  await dialog.getByLabel("Project name").fill(projectName);
  await dialog.getByRole("button", { name: "Create project" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("link", { name: projectName }).first()).toBeVisible();

  await page.reload();
  await expect(page.getByRole("link", { name: projectName }).first()).toBeVisible();
  await page.getByRole("link", { name: projectName }).first().click();
  await expect(page.getByRole("heading", { name: projectName }).first()).toBeVisible();

  await page.getByRole("button", { name: "Edit project" }).click();
  const projectDialog = page.getByRole("dialog", { name: "Update project" });
  await projectDialog.getByLabel("Project name").fill(renamedProject);
  await projectDialog.getByRole("button", { name: "Save changes" }).click();
  await expect(projectDialog).toBeHidden();
  await expect(page.getByRole("heading", { name: renamedProject }).first()).toBeVisible();

  await page.getByRole("button", { name: "＋ New environment" }).click();
  const environmentDialog = page.getByRole("dialog", { name: "Create an environment" });
  await environmentDialog.getByLabel("Environment name").fill(environmentName);
  await environmentDialog.getByRole("button", { name: "Create environment" }).click();
  await expect(environmentDialog).toBeHidden();
  const environmentRow = page.locator(".environments-table").getByRole("row", { name: new RegExp(environmentName) });
  await expect(environmentRow).toBeVisible();
  await environmentRow.getByRole("button", { name: "Edit" }).click();
  const editEnvironment = page.getByRole("dialog", { name: "Update environment" });
  await editEnvironment.getByLabel("Environment name").fill(renamedEnvironment);
  await editEnvironment.getByRole("button", { name: "Save changes" }).click();
  await expect(editEnvironment).toBeHidden();
  await page.locator(".environments-table").getByRole("link", { name: renamedEnvironment }).click();
  await expect(page.getByRole("heading", { name: renamedEnvironment }).first()).toBeVisible();

  await page.getByRole("button", { name: "＋ New monitor" }).click();
  const monitorDialog = page.getByRole("dialog", { name: "Create a monitor" });
  await monitorDialog.getByLabel("Monitor name").fill(monitorName);
  await monitorDialog.getByLabel("Tag").fill("ui-health");
  await monitorDialog.getByLabel("URL").fill("https://example.com/health");
  await monitorDialog.getByRole("button", { name: "Create monitor" }).click();
  await expect(monitorDialog).toBeHidden();
  const monitorRow = page.locator(".monitors-table").getByRole("row", { name: new RegExp(monitorName) });
  await expect(monitorRow).toBeVisible();
  await monitorRow.getByRole("button", { name: "History" }).click();
  await expect(monitorRow.getByRole("button", { name: "Hide history" })).toBeVisible();
  await monitorRow.getByRole("button", { name: "Edit" }).click();
  const editMonitor = page.getByRole("dialog", { name: "Update monitor" });
  await expect(editMonitor.getByLabel("Tag")).toHaveValue("ui-health");
  await expect(editMonitor.getByLabel("URL")).toHaveValue("https://example.com/health");
  await editMonitor.getByLabel("Monitor name").fill(renamedMonitor);
  await expect(editMonitor.getByRole("button", { name: "Save changes" })).toBeEnabled();
  await editMonitor.getByRole("button", { name: "Save changes" }).click();
  await expect(editMonitor).toBeHidden();
  await page.locator(".monitors-table").getByRole("link", { name: renamedMonitor }).click();
  await expect(page.getByRole("heading", { name: renamedMonitor }).first()).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: renamedMonitor }).first()).toBeVisible();

  page.once("dialog", (confirmation) => confirmation.accept());
  await page.locator(".resource-detail").getByRole("button", { name: "Delete" }).click();
  await expect(page.getByRole("heading", { name: "No monitors yet" })).toBeVisible();
  await page.goto("/projects");
  const projectRow = page.locator(".projects-table").getByRole("row", { name: new RegExp(renamedProject) });
  await expect(projectRow).toBeVisible();
  page.once("dialog", (confirmation) => confirmation.accept());
  await projectRow.getByRole("button", { name: "Delete" }).click();
  await expect(page.getByRole("link", { name: renamedProject })).toHaveCount(0);
  expect(pageErrors).toEqual([]);
});
