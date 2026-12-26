import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const componentPath = new URL("../src/components/overview/ProjectSystemMap.jsx", import.meta.url);
const overviewPath = new URL("../src/pages/OverviewPage.jsx", import.meta.url);
const stylesheetPath = new URL("../src/signal-room.css", import.meta.url);
const panelStackPath = new URL("../src/components/overview/ProjectPanelStack.jsx", import.meta.url);

test("project system map exposes 2D Holo navigation contract", async () => {
  const source = await readFile(componentPath, "utf8");
  for (const marker of ["ProjectSystemMap", "projects", "onNavigate", "data-project-id", "data-status", "ProjectPivotPanel", "holo-core", "canvas"]) assert.ok(source.includes(marker), `missing ${marker}`);
});

test("overview mounts the Holo core as the primary systems view", async () => {
  const source = await readFile(overviewPath, "utf8");
  assert.ok(source.includes("<ProjectSystemMap"));
  assert.ok(source.includes("systems-map-panel"));
  assert.ok(source.includes("onNavigate={onNavigate}"));
});

test("Holo styling defines core depth and alert surfaces", async () => {
  const stylesheet = await readFile(stylesheetPath, "utf8") + await readFile(new URL("../src/index.css", import.meta.url), "utf8");
  for (const marker of [".holo-command", ".holo-core", ".holo-reticle", ".holo-scanlines", ".holo-satellite", ".project-panel", "@media (prefers-reduced-motion: reduce)"]) assert.ok(stylesheet.includes(marker), `missing ${marker}`);
});

test("overview preserves operational fallback and navigation states", async () => {
  const source = await readFile(overviewPath, "utf8");
  for (const marker of ["useUptimePivot", "holo-error", "Try again", "holo-empty", "<ProjectSystemMap", "onNavigate={onNavigate}"]) assert.ok(source.includes(marker), `missing ${marker}`);
  const map = await readFile(componentPath, "utf8");
  assert.ok(map.includes("aria-live=\"polite\""));
  assert.ok(map.includes("ProjectPivotPanel"));
});

test("project map handles real boolean status and selectable project rail", async () => {
  const source = await readFile(componentPath, "utf8");
  const layout = await readFile(new URL("../src/components/overview/orbLayout.js", import.meta.url), "utf8");
  assert.ok(source.includes("getProjectOrbStatus"));
  assert.ok(source.includes("getProjectOrbPosition"));
  assert.ok(layout.includes("typeof status === \"boolean\""));
  assert.ok(source.includes("holo-project-field"));
  assert.ok(source.includes("project-rail__item"));
});

test("project panels have hover-safe and explicit close controls", async () => {
  const source = await readFile(componentPath, "utf8");
  for (const marker of ["schedulePanelClose", "panelStack", "ProjectPivotPanel", "Escape"]) assert.ok(source.includes(marker), `missing ${marker}`);
});


test("satellite selection stays in the overview until explicit navigation", async () => {
  const map = await readFile(componentPath, "utf8");
  const overview = await readFile(overviewPath, "utf8");
  assert.ok(!map.includes("onSelectProject"));
  assert.ok(!overview.includes("onSelectProject={"));
  assert.ok(map.includes("ProjectPivotPanel"));
});

test("AI core welcome message is transient and anchored to the core", async () => {
  const source = await readFile(componentPath, "utf8");
  const stylesheet = await readFile(stylesheetPath, "utf8");
  for (const marker of ["holo-core-message", "setShowCoreMessage", "WELCOME BACK"]) assert.ok(source.includes(marker), `missing ${marker}`);
  assert.ok(stylesheet.includes(".holo-core-message"));
});

test("project canvas and rail remain selectable while panels are open", async () => {
  const source = await readFile(componentPath, "utf8");
  const stylesheet = await readFile(stylesheetPath, "utf8") + await readFile(new URL("../src/index.css", import.meta.url), "utf8");
  for (const marker of ["holo-project-field", "handleProjectCanvasClick", "aria-pressed={String(selectedProjectId) === projectId}", "ProjectPivotPanel"]) assert.ok(source.includes(marker), `missing ${marker}`);
  for (const marker of [".holo-project-field", ".project-rail__item", ".project-pivot-panel"]) assert.ok(stylesheet.includes(marker), `missing ${marker}`);
});


test("project canvas uses one stable click handler outside the animation loop", async () => {
  const source = await readFile(componentPath, "utf8");
  const projectOrbBody = source.slice(source.indexOf("function projectOrb"), source.indexOf("export default function ProjectSystemMap"));
  assert.equal(projectOrbBody.includes("addEventListener(\"click\""), false);
  assert.ok(source.includes("handleProjectCanvasClick"));
  assert.ok(source.includes("removeEventListener"));
});

test("project pivot exposes selectable 24-bucket uptime timelines", async () => {
  const source = await readFile(panelStackPath, "utf8");
  for (const marker of ["PIVOT_TIMEFRAMES", "buildUptimeBuckets", "data-uptime", "project-pivot__timeline", "[6, 12, 24]"]) {
    assert.ok(source.includes(marker), `missing ${marker}`);
  }
  assert.ok(source.includes("bucketCount = 24"));
});

test("AI core announces selected service status and initial down-service briefing", async () => {
  const source = await readFile(componentPath, "utf8");
  for (const marker of ["announceService", "initialServiceBriefing", "currently down", "All monitored services are operational", "monitor.monitor_name"]) {
    assert.ok(source.includes(marker), `missing ${marker}`);
  }
  assert.ok(source.includes("onOpenMonitor={(environment, monitor) => openMonitorPanel(environment, monitor)}"));
});
