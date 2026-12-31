import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const styles = readFileSync(new URL("../src/styles/monitors.css", import.meta.url), "utf8");
const projects = readFileSync(new URL("../src/styles/projects.css", import.meta.url), "utf8");
const tokens = readFileSync(new URL("../src/index.css", import.meta.url), "utf8");

function declaration(css, selector, property) {
  const start = css.indexOf(`${selector} {`);
  assert.ok(start >= 0, `missing ${selector}`);
  const block = css.slice(start, css.indexOf("}", start));
  const match = block.match(new RegExp(`(?:^|;)\\s*${property}:\\s*([^;\\n]+)`));
  assert.ok(match, `missing ${property} in ${selector}`);
  return match[1].trim();
}
function color(value) {
  const token = value.match(/^var\((--[\w-]+)\)$/);
  if (token) {
    const declaration = tokens.match(new RegExp(`${token[1]}:\\s*(#[0-9a-fA-F]{6})\\s*;`));
    assert.ok(declaration, `missing ${token[1]}`);
    value = declaration[1];
  }
  assert.match(value, /^#[0-9a-fA-F]{6}$/);
  return [1, 3, 5].map((n) => parseInt(value.slice(n, n + 2), 16) / 255)
    .map((v) => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)
    .reduce((sum, v, i) => sum + v * [.2126, .7152, .0722][i], 0);
}

test("expanded monitor history inherits warm neutral surfaces", () => {
  for (const selector of [".monitor-row.expanded td", ".uptime-subrow > td", ".uptime-panel", ".uptime-summary > div"]) {
    const background = declaration(styles, selector, "background");
    assert.match(background, /^var\(--surface(?:-inset|-hover)?\)$/, `${selector}: ${background}`);
  }
});

test("top-level project dialog uses the warm neutral surface", () => {
  assert.equal(declaration(projects, ".project-form-panel", "background"), "var(--surface)");
});

test("optional project field label meets normal text contrast against dialog", () => {
  const foreground = color(declaration(projects, ".project-form-panel label span", "color"));
  const background = color(declaration(projects, ".project-form-panel", "background"));
  const ratio = (Math.max(foreground, background) + .05) / (Math.min(foreground, background) + .05);
  assert.ok(ratio >= 4.5, `optional field contrast ${ratio.toFixed(2)}:1 < 4.5:1`);
});
