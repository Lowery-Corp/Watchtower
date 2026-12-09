import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const componentPath = new URL("../src/components/overview/ProjectSystemMap.jsx", import.meta.url);
const overviewPath = new URL("../src/pages/OverviewPage.jsx", import.meta.url);
const stylesheetPath = new URL("../src/signal-room.css", import.meta.url);

test("project system map exposes 2D Holo navigation contract", async () => {
  const source = await readFile(componentPath, "utf8");
  for (const marker of ["ProjectSystemMap", "projects", "onNavigate", "data-project-id", "data-status", "OPEN PROJECT SYSTEMS", "holo-core", "canvas"]) assert.ok(source.includes(marker), `missing ${marker}`);
});

test("overview mounts the Holo core before the detailed uptime pivot", async () => {
  const source = await readFile(overviewPath, "utf8");
  assert.ok(source.includes("<ProjectSystemMap"));
  assert.ok(source.includes("<UptimePivot"));
  assert.ok(source.indexOf("<ProjectSystemMap") < source.indexOf("<UptimePivot"));
  assert.ok(source.includes("onNavigate={onNavigate}"));
});

test("Holo styling defines core depth and alert surfaces", async () => {
  const stylesheet = await readFile(stylesheetPath, "utf8");
  for (const marker of [".holo-command", ".holo-core", ".holo-reticle", ".holo-scanlines", ".holo-satellite", ".project-panel", "@media (prefers-reduced-motion: reduce)"]) assert.ok(stylesheet.includes(marker), `missing ${marker}`);
});

test("overview preserves operational fallback and navigation states", async () => {
  const source = await readFile(overviewPath, "utf8");
  for (const marker of ["useUptimePivot", "holo-error", "Try again", "holo-empty", "<ProjectSystemMap", "<UptimePivot", "onNavigate={onNavigate}"]) assert.ok(source.includes(marker), `missing ${marker}`);
  const map = await readFile(componentPath, "utf8");
  assert.ok(map.includes("aria-live=\"polite\""));
  assert.ok(map.includes("OPEN PROJECT SYSTEMS"));
});

test("project map handles real boolean status and visual satellites", async () => {
  const source = await readFile(componentPath, "utf8");
  const layout = await readFile(new URL("../src/components/overview/orbLayout.js", import.meta.url), "utf8");
  assert.ok(source.includes("getProjectOrbStatus"));
  assert.ok(source.includes("getProjectOrbPosition"));
  assert.ok(layout.includes("typeof status === \"boolean\""));
  assert.ok(source.includes("holo-satellite"));
});
