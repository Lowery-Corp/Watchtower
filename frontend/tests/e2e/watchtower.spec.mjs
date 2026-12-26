import { test, expect } from "@playwright/test";

async function mockApi(page, {
  signedIn = false, projects = [], registerFails = false, loginFails = false, logoutFails = false,
  projectReadFailures = 0, projectCreateFailures = 0,
} = {}) {
  const state = { signedIn, projects: [...projects], writes: [], projectReadFailures, projectCreateFailures };
  await page.route("**/api/v1/**", async (route) => {
    const request = route.request();
    const { pathname } = new URL(request.url());
    const method = request.method();
    const body = request.postDataJSON?.();
    const reply = (status, data) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(data) });
    if (pathname === "/api/v1/auth/me") return reply(state.signedIn ? 200 : 401, state.signedIn ? { username: "operator@example.com" } : { detail: "Not authenticated" });
    if (pathname === "/api/v1/auth/register" && method === "POST") {
      return reply(200, registerFails ? { ok: false, message: "Account already exists" } : { ok: true, message: "User created successfully" });
    }
    if (pathname === "/api/v1/auth/login" && method === "POST") {
      if (loginFails) return reply(401, { ok: false, message: "Invalid username or password" });
      state.signedIn = true;
      return reply(200, { username: "operator@example.com" });
    }
    if (pathname === "/api/v1/auth/logout" && method === "POST") {
      if (logoutFails) return reply(502, { detail: "Authentication service could not revoke the session" });
      state.signedIn = false;
      return reply(200, { ok: true });
    }
    if (pathname === "/api/v1/projects" && method === "GET") {
      if (state.projectReadFailures-- > 0) return reply(503, { detail: "Project service unavailable" });
      return reply(200, state.projects);
    }
    if (pathname === "/api/v1/projects" && method === "POST") {
      if (state.projectCreateFailures-- > 0) return reply(200, { error: "Project could not be saved" });
      state.writes.push(body);
      const project = { id: `project-${state.projects.length + 1}`, name: body.name, description: body.description, environments: {} };
      state.projects.push(project);
      return reply(200, project);
    }
    if (pathname.match(/^\/api\/v1\/projects\/[^/]+$/) && method === "GET") {
      const project = state.projects.find((item) => item.id === pathname.split("/").at(-1));
      return reply(project ? 200 : 404, project || { detail: "Not found" });
    }
    if (pathname.includes("/environments") && method === "GET") {
      const segments = pathname.split("/").filter(Boolean);
      const project = state.projects.find((item) => item.id === segments[3]);
      const environments = project?.environments || {};
      const environment = environments[segments[5]];
      if (segments[6] === "monitors") {
        const monitors = environment?.monitors || {};
        return reply(200, segments[7] ? monitors[segments[7]] || { error: "Monitor not found" } : monitors);
      }
      return reply(200, segments[5] ? environment || { error: "Environment not found" } : environments);
    }
    return reply(404, { detail: `Unhandled test request: ${method} ${pathname}` });
  });
  return state;
}

test.beforeEach(async ({ page }) => {
  page.uiErrors = [];
  page.on("pageerror", (error) => page.uiErrors.push(error.message));
});

test.afterEach(async ({ page }) => {
  expect(page.uiErrors).toEqual([]);
});

test("registration creates a usable session", async ({ page }) => {
  await mockApi(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Create account" }).click();
  await page.getByLabel("Email").fill("operator@example.com");
  await page.getByLabel("Password").fill("Strongpass1!");
  await page.getByRole("button", { name: "Create account →" }).click();
  await expect(page.getByRole("region", { name: "Fleet overview" })).toBeVisible();
});

test("registration and sign-in failures show useful errors", async ({ page }) => {
  await mockApi(page, { registerFails: true, loginFails: true });
  await page.goto("/");
  await page.getByRole("button", { name: "Create account" }).click();
  await page.getByLabel("Email").fill("operator@example.com");
  await page.getByLabel("Password").fill("Strongpass1!");
  await page.getByRole("button", { name: "Create account →" }).click();
  await expect(page.getByText("Account already exists")).toBeVisible();
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.getByRole("button", { name: "Enter Watchtower →" }).click();
  await expect(page.getByText("Invalid username or password")).toBeVisible();
});

test("failed sign-out keeps the session and explains the failure", async ({ page }) => {
  await mockApi(page, { signedIn: true, logoutFails: true });
  await page.goto("/");
  await page.getByRole("button", { name: "DISCONNECT" }).click();
  await expect(page.getByRole("region", { name: "Fleet overview" })).toBeVisible();
  await expect(page.getByRole("alert")).toContainText("could not revoke the session");
});

test("project save failure stays in the form and succeeds on retry", async ({ page }) => {
  await mockApi(page, { signedIn: true, projectCreateFailures: 1 });
  await page.goto("/projects");
  await page.getByRole("button", { name: "＋ New project" }).click();
  const dialog = page.getByRole("dialog", { name: "Create a project" });
  await dialog.getByLabel("Project name").fill("Recovered project");
  await dialog.getByRole("button", { name: "Create project" }).click();
  await expect(dialog.getByRole("alert")).toContainText("Project could not be saved");
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Create project" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.locator(".projects-table").getByRole("link", { name: "Recovered project" })).toBeVisible();
});

test("overview load failure offers a working retry", async ({ page }) => {
  await mockApi(page, { signedIn: true, projectReadFailures: 1 });
  await page.goto("/");
  const error = page.getByRole("alert");
  await expect(error).toContainText("Project service unavailable");
  await error.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByRole("heading", { name: "No uptime data yet" })).toBeVisible();
  await expect(error).toHaveCount(0);
});

test("missing deep routes recover without runtime errors", async ({ page }) => {
  await mockApi(page, { signedIn: true });
  await page.goto("/projects/missing-project");
  await expect(page.getByRole("heading", { name: "This project isn’t available." })).toBeVisible();
  await page.getByRole("button", { name: "Return to core", exact: true }).click();
  await expect(page.getByRole("region", { name: "Fleet overview" })).toBeVisible();
});

test("nested environment and monitor controls fit each viewport", async ({ page }) => {
  await mockApi(page, { signedIn: true, projects: [{
    id: "project-1", name: "Responsive project", environments: {
      "environment-1": { id: "environment-1", name: "Production", monitors: {
        "monitor-1": { id: "monitor-1", name: "Health", tag: "health", url: "https://example.com/health", status: true },
      } },
    },
  }] });
  await page.goto("/projects/project-1");
  await page.locator(".environments-table").getByRole("link", { name: "Production" }).click();
  await expect(page.getByRole("heading", { name: "Production" }).first()).toBeVisible();
  await page.getByRole("button", { name: "＋ New monitor" }).click();
  const dialog = page.getByRole("dialog", { name: "Create a monitor" });
  for (const label of ["Monitor name", "Tag", "URL"]) {
    await expect(dialog.getByLabel(label)).toBeInViewport();
  }
  const createMonitor = dialog.getByRole("button", { name: "Create monitor" });
  await expect(createMonitor).toBeDisabled();
  await dialog.getByLabel("Monitor name").fill("New health check");
  await dialog.getByLabel("Tag").fill("health");
  await dialog.getByLabel("URL").fill("not-a-url");
  expect(await dialog.getByLabel("URL").evaluate((input) => input.validity.valid)).toBe(false);
  await createMonitor.click();
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Cancel" })).toBeInViewport();
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await page.locator(".monitors-table").getByRole("link", { name: "Health", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Health" }).first()).toBeVisible();
  await page.locator(".resource-detail").getByRole("button", { name: "Edit monitor" }).click();
  await expect(page.getByRole("dialog", { name: "Update monitor" }).getByLabel("URL")).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize().width + 1);
});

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
