import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const overviewPath = new URL("../src/pages/OverviewPage.jsx", import.meta.url);
const stylesheetPath = new URL("../src/signal-room.css", import.meta.url);

test("overview exposes the Holo core systems view", async () => {
  const source = await readFile(overviewPath, "utf8");
  for (const marker of ["systems-map-panel", "Systems map", "<ProjectSystemMap", "useUptimePivot"]) assert.ok(source.includes(marker), `missing ${marker}`);
});

test("Holo workspace styling fills the overview and supports mobile panels", async () => {
  const stylesheet = await readFile(stylesheetPath, "utf8");
  for (const marker of [".holo-workspace", ".holo-summary", ".holo-command", "100dvh", "@media (max-width: 700px)"]) assert.ok(stylesheet.includes(marker), `missing ${marker}`);
});
