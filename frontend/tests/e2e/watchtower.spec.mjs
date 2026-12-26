import { test, expect } from "@playwright/test";

async function mockApi(page, { signedIn = false, projects = [] } = {}) {
  const state = { signedIn, projects: [...projects], writes: [] };
  await page.route("**/api/v1/**", async (route) => {
    const request = route.request();
    const { pathname } = new URL(request.url());
    const method = request.method();
    const body = request.postDataJSON?.();
    const reply = (status, data) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(data) });
    if (pathname === "/api/v1/auth/me") return reply(state.signedIn ? 200 : 401, state.signedIn ? { username: "operator@example.com" } : { detail: "Not authenticated" });
    if (pathname === "/api/v1/auth/login" && method === "POST") {
      state.signedIn = true;
      return reply(200, { username: "operator@example.com" });
    }
    if (pathname === "/api/v1/auth/logout" && method === "POST") {
      state.signedIn = false;
      return reply(200, { ok: true });
    }
    if (pathname === "/api/v1/projects" && method === "GET") return reply(200, state.projects);
    if (pathname === "/api/v1/projects" && method === "POST") {
      state.writes.push(body);
      const project = { id: `project-${state.projects.length + 1}`, name: body.name, description: body.description, environments: {} };
      state.projects.push(project);
      return reply(200, project);
    }
    if (pathname.match(/^\/api\/v1\/projects\/[^/]+$/) && method === "GET") {
      const project = state.projects.find((item) => item.id === pathname.split("/").at(-1));
      return reply(project ? 200 : 404, project || { detail: "Not found" });
    }
    if (pathname.includes("/environments") && method === "GET") return reply(200, {});
    return reply(404, { detail: `Unhandled test request: ${method} ${pathname}` });
  });
  return state;
}

test("anonymous form validates input and sign-in opens the command room", async ({ page }) => {
  await mockApi(page);
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Welcome back." })).toBeVisible();
  const submit = page.getByRole("button", { name: "Enter Watchtower →" });
  await submit.click();
  await expect(page.getByLabel("Email")).toBeFocused();
  await page.getByLabel("Email").fill("operator@example.com");
  await page.getByLabel("Password").fill("password123");
  await submit.click();
  await expect(page.getByRole("region", { name: "Fleet overview" })).toBeVisible();
  await expect(page.getByText("operator@example.com")).toBeVisible();
  await page.getByRole("button", { name: "DISCONNECT" }).click();
  await expect(page.getByRole("heading", { name: "Welcome back." })).toBeVisible();
});

test("project creation validates the form and updates the project list", async ({ page }) => {
  const state = await mockApi(page, { signedIn: true });
  await page.goto("/");
  await page.getByRole("button", { name: "Go to projects" }).click();
  await expect(page).toHaveURL(/\/projects$/);
  await page.getByRole("button", { name: "＋ New project" }).click();
  const dialog = page.getByRole("dialog", { name: "Create a project" });
  await expect(dialog.getByRole("button", { name: "Create project" })).toBeDisabled();
  await dialog.getByLabel("Project name").fill("  Production API  ");
  await dialog.getByRole("button", { name: "Create project" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("link", { name: "Production API" })).toBeVisible();
  expect(state.writes).toEqual([{ name: "Production API", description: null }]);
  await page.getByRole("button", { name: /RETURN TO CORE/ }).click();
  await expect(page).toHaveURL(/\/$/);
});

test("deep project route is recoverable after refresh", async ({ page }) => {
  await mockApi(page, { signedIn: true, projects: [{ id: "project-1", name: "Production API", environments: {} }] });
  await page.goto("/projects/project-1");
  await expect(page.getByRole("heading", { name: "Production API" }).first()).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Production API" }).first()).toBeVisible();
  await page.getByRole("button", { name: /RETURN TO CORE/ }).click();
  await expect(page.getByRole("region", { name: "Fleet overview" })).toBeVisible();
});

test("project rail opens a pivot with selectable uptime ranges", async ({ page }) => {
  await mockApi(page, { signedIn: true, projects: [{
    id: "project-1", name: "Production API", environments: {
      "environment-1": { name: "Production", monitors: { "monitor-1": { name: "Health", url: "https://example.com/health", status: true } } },
    },
  }] });
  await page.goto("/");
  await page.getByRole("button", { name: /PROJECT SATELLITES/ }).click();
  await page.locator('.project-rail__item[data-project-id="project-1"]').click();
  const pivot = page.getByRole("dialog", { name: "Production API panel" });
  await expect(pivot).toBeVisible();
  await pivot.hover();
  await pivot.getByRole("button", { name: "6h" }).click();
  await expect(pivot.getByRole("button", { name: "6h" })).toHaveAttribute("aria-pressed", "true");
  await expect(pivot.getByRole("table", { name: "Production API uptime pivot" })).toBeVisible();
});

test("primary controls fit and remain usable at each viewport", async ({ page }) => {
  await mockApi(page, { signedIn: true });
  await page.goto("/");
  const overview = page.getByRole("region", { name: "Fleet overview" });
  await expect(overview).toBeVisible();
  await expect(page.getByRole("button", { name: "DISCONNECT" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Go to projects" })).toBeVisible();
  await page.getByRole("button", { name: "Go to projects" }).click();
  await expect(page.getByRole("button", { name: "＋ New project" })).toBeVisible();
  await page.getByRole("button", { name: "＋ New project" }).click();
  const dialog = page.getByRole("dialog", { name: "Create a project" });
  await expect(dialog).toBeInViewport();
  await expect(dialog.getByLabel("Project name")).toBeInViewport();
  await expect(dialog.getByRole("button", { name: "Cancel" })).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize().width + 1);
});
