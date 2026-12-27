import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "vite";
import { getProjectOrbPosition, getProjectOrbStatus } from "../src/components/overview/orbLayout.js";
import { encodeWav } from "../src/utils/encodeWav.js";

const server = await createServer({ server: { middlewareMode: true }, appType: "custom" });
const load = (path) => server.ssrLoadModule(path);

test.after(async () => server.close());

test("project and environment payloads normalize API maps and reject malformed records", async () => {
  const { normalizeProjects } = await load("/src/services/projects.js");
  const { normalizeEnvironments } = await load("/src/services/environments.js");
  assert.deepEqual(normalizeProjects(null), []);
  assert.deepEqual(normalizeProjects({ projects: { p1: { name: "API" }, p2: null } }).map((p) => [p.project_id, p.project_name]), [["p1", "API"]]);
  assert.deepEqual(normalizeEnvironments({ e1: { name: "Production" }, e2: false }).map((e) => [e.environment_id, e.environment_name]), [["e1", "Production"]]);
  assert.throws(() => normalizeEnvironments({ error: "denied" }), /denied/);
});

test("monitor normalization sorts valid history and preserves unknown status", async () => {
  const { normalizeMonitors } = await load("/src/services/monitors.js");
  const [monitor] = normalizeMonitors({ m1: { name: "Public API", status: "down", status_history: [
    { timestamp: 10, status: "up" }, { timestamp: "bad", status: false }, { timestamp: 20, status: false },
  ] } });
  assert.equal(monitor.monitor_id, "m1");
  assert.equal(monitor.monitor_status, false);
  assert.deepEqual(monitor.monitor_status_history.map((entry) => [entry.timestamp, entry.status]), [[20, false], [10, true]]);
  assert.equal(normalizeMonitors([{ id: "m2", status: "pending" }])[0].monitor_status, null);
});

test("uptime pivot aggregates nested monitor samples and failure state", async () => {
  const { buildUptimePivot } = await load("/src/services/uptime.js");
  const pivot = buildUptimePivot([{ id: "p1", name: "API", environments: { e1: { name: "Production", monitors: {
    m1: { name: "A", status: true, status_history: [{ timestamp: 1, status: true }] },
    m2: { name: "B", status: false, status_history: [{ timestamp: 2, status: false }] },
  } } } }]);
  assert.deepEqual([pivot.summary.projectCount, pivot.summary.environmentCount, pivot.summary.monitorCount], [1, 1, 2]);
  assert.equal(pivot.summary.uptime, 50);
  assert.equal(pivot.summary.status, false);
  assert.equal(pivot.projects[0].environments[0].summary.status, false);
});

test("orb positions remain finite and unique across realistic fleet sizes", () => {
  for (const size of [1, 2, 10, 50, 100]) {
    const points = Array.from({ length: size }, (_, index) => getProjectOrbPosition(index, size));
    assert.equal(new Set(points.map(({ x, y, z }) => `${x},${y},${z}`)).size, size);
    assert.ok(points.every(({ x, y, z }) => [x, y, z].every(Number.isFinite)));
  }
  assert.equal(getProjectOrbStatus("critical outage"), "fault");
  assert.equal(getProjectOrbStatus("degraded"), "warning");
  assert.equal(getProjectOrbStatus("pending"), "pending");
});

test("WAV encoder writes a valid mono PCM header and clips samples", async () => {
  const blob = encodeWav(new Float32Array([-2, -1, 0, 1, 2]), 16000);
  const bytes = new DataView(await blob.arrayBuffer());
  const ascii = (start, length) => String.fromCharCode(...new Uint8Array(bytes.buffer, start, length));
  assert.equal(ascii(0, 4), "RIFF");
  assert.equal(ascii(8, 4), "WAVE");
  assert.equal(ascii(36, 4), "data");
  assert.equal(bytes.getUint32(40, true), 10);
  assert.equal(bytes.getUint16(22, true), 1);
  assert.equal(bytes.getUint32(24, true), 16000);
  assert.deepEqual([0, 1, 2, 3, 4].map((i) => bytes.getInt16(44 + i * 2, true)), [-32768, -32768, 0, 32767, 32767]);
});
