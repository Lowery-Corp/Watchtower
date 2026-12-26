import { defineConfig, devices } from "@playwright/test";
import { fileURLToPath } from "node:url";

const frontendDirectory = fileURLToPath(new URL("../../", import.meta.url));
const backendDirectory = fileURLToPath(new URL("../../../backend/", import.meta.url));
const liveBrowser = process.env.WATCHTOWER_LIVE_BROWSER_TESTS === "1";

export default defineConfig({
  testDir: ".",
  testMatch: "*.spec.mjs",
  timeout: 30_000,
  expect: { timeout: 5_000 },
  fullyParallel: true,
  use: { baseURL: "http://127.0.0.1:14173", trace: "retain-on-failure", screenshot: "only-on-failure", ...devices["Desktop Chrome"] },
  projects: [
    { name: "desktop", use: { viewport: { width: 1440, height: 900 } } },
    { name: "tablet", use: { viewport: { width: 768, height: 1024 } } },
    { name: "mobile", use: { viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true } },
  ],
  webServer: [{
    command: "npm run dev -- --host 127.0.0.1 --port 14173 --strictPort",
    cwd: frontendDirectory,
    env: { VITE_API_URL: liveBrowser ? "http://127.0.0.1:18080" : "http://127.0.0.1:8000" },
    url: "http://127.0.0.1:14173/",
    reuseExistingServer: false,
    timeout: 30_000,
  }, ...(liveBrowser ? [{
    command: "python -u tests/live_server.py",
    cwd: backendDirectory,
    url: "http://127.0.0.1:18080/api/v1/health",
    reuseExistingServer: false,
    timeout: 30_000,
  }] : [])],
});
