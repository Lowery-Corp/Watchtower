import test from "node:test";
import assert from "node:assert/strict";
import { getProjectOrbPosition, getProjectOrbStatus } from "../src/components/overview/orbLayout.js";
import { readFile } from "node:fs/promises";

const componentPath = new URL("../src/components/overview/ProjectSystemMap.jsx", import.meta.url);
const overviewPath = new URL("../src/pages/OverviewPage.jsx", import.meta.url);
const appPath = new URL("../src/App.jsx", import.meta.url);

test("orb placement is deterministic, bounded, and covers every fleet size", () => {
  for (const total of [0, 1, 2, 5, 20]) {
    const positions = Array.from({ length: total }, (_, index) => getProjectOrbPosition(index, total));
    assert.equal(new Set(positions.map((position) => JSON.stringify(position))).size, total);
    for (const position of positions) {
      assert.ok(Math.hypot(position.x, position.y, position.z) <= 900000);
      assert.ok(Number.isInteger(position.ring));
    }
  }
  assert.deepEqual(getProjectOrbPosition(3, 8), getProjectOrbPosition(3, 8));
});

test("orb status normalization handles real project summary values", () => {
  assert.equal(getProjectOrbStatus(true), "nominal");
  assert.equal(getProjectOrbStatus(false), "fault");
  assert.equal(getProjectOrbStatus(null), "unknown");
  assert.equal(getProjectOrbStatus("degraded"), "warning");
});

test("the app is wired for an orb-backed persistent Holo workspace", async () => {
  const component = await readFile(componentPath, "utf8");
  const overview = await readFile(overviewPath, "utf8");
  const app = await readFile(appPath, "utf8");
  for (const marker of ["orb", "satellite", "project-rail", "ProjectPivotPanel"]) assert.ok(component.includes(marker), `missing ${marker}`);
  for (const marker of ["holo-workspace", "holo-summary", "systems-map-panel"]) assert.ok(overview.includes(marker), `missing ${marker}`);
  for (const marker of ["holo-app-shell", "holo-route-panel", "OverviewPage user={user}"]) assert.ok(app.includes(marker), `missing ${marker}`);
  assert.ok(!component.includes("OpenStreetMapImageryProvider"));
});


test("Overview owns the visible Holo identity overlay and session controls", async () => {
  const component = await readFile(componentPath, "utf8");
  const overview = await readFile(overviewPath, "utf8");
  const app = await readFile(appPath, "utf8");
  for (const marker of ["holo-command-identity", "holo-summary__controls", "DISCONNECT", "onLogout"]) assert.ok(overview.includes(marker), `missing ${marker}`);
  assert.equal(component.includes("holo-command__identity"), false);
  assert.match(app, /<OverviewPage\s+user=\{user\}\s+onNavigate=\{navigate\}\s+onLogout=\{signOut\}/);
  assert.equal(app.includes("HoloGlobalNav"), false);
  assert.equal(overview.includes("<header"), false);
});
