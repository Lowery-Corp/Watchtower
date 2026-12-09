const STATUS_TOKENS = {
  fault: ["down", "failed", "failure", "error", "critical", "fault"],
  warning: ["warning", "warn", "degraded"],
  nominal: ["up", "healthy", "nominal", "ok", "passing", "passed"],
  pending: ["pending", "loading", "checking"],
};

export function getProjectOrbStatus(status) {
  if (typeof status === "boolean") return status ? "nominal" : "fault";
  if (status === null || status === undefined) return "unknown";
  const value = String(status).toLowerCase();
  for (const [normalized, tokens] of Object.entries(STATUS_TOKENS)) {
    if (tokens.some((token) => value.includes(token))) return normalized;
  }
  return "unknown";
}

export function getProjectOrbPosition(index, total) {
  const fleetSize = Math.max(1, total);
  const ringCount = Math.min(4, Math.max(1, Math.ceil(Math.sqrt(fleetSize / 2))));
  const ring = index % ringCount;
  const slot = Math.floor(index / ringCount);
  const slotsOnRing = Math.ceil(fleetSize / ringCount);
  const angle = (slot / Math.max(1, slotsOnRing)) * Math.PI * 2 + ring * 0.62;
  const radius = 420000 + ring * 125000 + (slot % 3) * 18000;
  return {
    x: Math.cos(angle) * radius,
    y: Math.sin(angle) * radius * 0.78,
    z: Math.sin(angle * 1.7 + ring) * 120000 + (ring - (ringCount - 1) / 2) * 90000,
    ring,
    angle,
  };
}
