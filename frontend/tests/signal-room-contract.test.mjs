import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const css = (await readFile(new URL("../src/index.css", import.meta.url), "utf8")) + (await readFile(new URL("../src/signal-room.css", import.meta.url), "utf8"));

test("Signal Room tokens define the visual system", () => {
  for (const token of ["--canvas", "--surface", "--surface-inset", "--ink", "--ink-muted", "--accent", "--status-good", "--status-warning", "--status-bad", "--status-pending", "--ease-out"]) {
    assert.ok(css.includes(token), `missing ${token}`);
  }
  assert.ok(css.includes("prefers-reduced-motion"));
  assert.doesNotMatch(css, /purple|violet/i);
});

test("Signal Room auth and chrome states are wired", () => {
  for (const selector of [".auth-card::before", ".auth-card input:focus", ".dashboard nav a.active::after", ".dashboard nav a:hover", ":focus-visible", "button:active"]) {
    assert.ok(css.includes(selector), `missing ${selector}`);
  }
});

test("Signal Room operational states are wired", () => {
  for (const selector of [".banner.bad", ".banner.pending", ".uptime-pivot-table tbody tr:hover", ".pivot-uptime-track .good", ".pivot-uptime-track .warning", ".pivot-uptime-track .bad", ".pivot-uptime-track .unknown", ".projects-empty", ".projects-loading", ".table-actions button.danger:hover", "@media (max-width: 700px)"]) {
    assert.ok(css.includes(selector), `missing ${selector}`);
  }
});
