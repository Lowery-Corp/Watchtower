import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const componentPath = new URL("../src/components/overview/ProjectSystemMap.jsx", import.meta.url);
const stylesheetPath = new URL("../src/signal-room.css", import.meta.url);
const panelStackPath = new URL("../src/components/overview/ProjectPanelStack.jsx", import.meta.url);
const packagePath = new URL("../package.json", import.meta.url);
const vitePath = new URL("../vite.config.js", import.meta.url);

test("Holo core uses Canvas and SVG without a globe renderer", async () => {
  const source = await readFile(componentPath, "utf8");
  const stylesheet = await readFile(stylesheetPath, "utf8");
  const pkg = JSON.parse(await readFile(packagePath, "utf8"));
  const vite = await readFile(vitePath, "utf8");
  for (const marker of ["canvas", "requestAnimationFrame", "svg", "viewBox", "holo-core", "holo-reticle", "holo-particle-field"]) assert.ok(source.includes(marker), `missing ${marker}`);
  for (const marker of [".holo-command", ".holo-core", ".holo-reticle", ".holo-scanlines", ".holo-parallax", "prefers-reduced-motion"]) assert.ok(stylesheet.includes(marker), `missing ${marker}`);
  assert.equal(pkg.dependencies.cesium, undefined);
  assert.equal(pkg.devDependencies?.["vite-plugin-cesium"], undefined);
  assert.equal(vite.includes("vite-plugin-cesium"), false);
});

test("Holo core retains real project controls and panels", async () => {
  const source = await readFile(componentPath, "utf8");
  for (const marker of ["getProjectOrbStatus", "projects", "data-project-id", "project-rail", "ProjectPivotPanel", "onNavigate", "aria-live=\"polite\""]) assert.ok(source.includes(marker), `missing ${marker}`);
});
