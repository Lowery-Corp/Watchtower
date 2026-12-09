import { useEffect, useMemo, useRef, useState } from "react";
import { getProjectOrbPosition, getProjectOrbStatus } from "./orbLayout";

const STATUS_COLORS = { nominal: "#00f3ff", warning: "#ffaa00", fault: "#ff5574", pending: "#a4b7c9", unknown: "#a4b7c9" };

function statusLabel(status) {
  return { nominal: "NOMINAL", warning: "WARNING", fault: "FAULT", pending: "CHECKING", unknown: "UNKNOWN" }[status];
}

function projectCounts(project) {
  const environments = project.environments || [];
  return { environments: environments.length, monitors: environments.reduce((count, environment) => count + (environment.monitors || []).length, 0) };
}

function drawCore(canvas, reducedMotion, phaseRef) {
  const context = canvas.getContext("2d");
  if (!context) return () => {};
  const particles = Array.from({ length: 180 }, (_, index) => ({ angle: (index * 2.39996) % (Math.PI * 2), radius: 0.2 + ((index * 37) % 100) / 150, speed: 0.00012 + (index % 7) * 0.000025, size: 0.7 + (index % 4) * 0.35 }));
  let frameId;
  const render = (time) => {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.max(1, Math.round(rect.width * dpr));
    const height = Math.max(1, Math.round(rect.height * dpr));
    if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
    const scale = Math.min(width, height);
    context.clearRect(0, 0, width, height);
    context.save();
    context.translate(width / 2, height / 2);
    const pulse = 1 + Math.sin(time * 0.0018) * 0.035;
    const glow = context.createRadialGradient(0, 0, scale * 0.03, 0, 0, scale * 0.34);
    glow.addColorStop(0, "rgba(163,245,255,.34)"); glow.addColorStop(.32, "rgba(0,243,255,.16)"); glow.addColorStop(1, "rgba(0,80,145,0)");
    context.fillStyle = glow; context.beginPath(); context.arc(0, 0, scale * 0.36 * pulse, 0, Math.PI * 2); context.fill();
    for (const particle of particles) {
      const angle = particle.angle + (reducedMotion ? 0 : time * particle.speed);
      const radius = scale * particle.radius * 0.3;
      const x = Math.cos(angle) * radius;
      const y = Math.sin(angle) * radius * 0.55;
      context.fillStyle = `rgba(130,230,255,${0.16 + particle.radius * 0.55})`;
      context.beginPath(); context.arc(x, y, particle.size * dpr, 0, Math.PI * 2); context.fill();
    }
    context.strokeStyle = "rgba(137,236,255,.62)"; context.lineWidth = 1.2 * dpr; context.beginPath();
    for (let index = 0; index <= 96; index += 1) { const angle = (index / 96) * Math.PI * 2; const wave = 1 + Math.sin(angle * 7 + (reducedMotion ? 0 : time * 0.002)) * 0.07 + Math.sin(angle * 13) * 0.025; const radius = scale * 0.17 * wave * pulse; const x = Math.cos(angle) * radius; const y = Math.sin(angle) * radius * 0.74; if (index === 0) context.moveTo(x, y); else context.lineTo(x, y); } context.stroke();
    context.restore();
    phaseRef.current = time;
    frameId = requestAnimationFrame(render);
  };
  frameId = requestAnimationFrame(render);
  return () => cancelAnimationFrame(frameId);
}

export default function ProjectSystemMap({ projects, onNavigate }) {
  const canvasRef = useRef(null);
  const phaseRef = useRef(0);
  const commandRef = useRef(null);
  const [selectedProjectId, setSelectedProjectId] = useState(null);
  const [zoom, setZoom] = useState(1);
  const selectedProject = projects.find((project) => String(project.project_id) === String(selectedProjectId));
  const reducedMotion = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const projectRecords = useMemo(() => projects.map((project, index) => ({ project, projectId: String(project.project_id), status: getProjectOrbStatus(project.summary?.status), counts: projectCounts(project), layout: getProjectOrbPosition(index, projects.length) })), [projects]);

  useEffect(() => {
    if (!canvasRef.current) return undefined;
    return drawCore(canvasRef.current, reducedMotion, phaseRef);
  }, [reducedMotion, projects.length]);

  const setParallax = (event) => {
    if (reducedMotion || !commandRef.current) return;
    const rect = commandRef.current.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width - 0.5) * 2;
    const y = ((event.clientY - rect.top) / rect.height - 0.5) * 2;
    commandRef.current.style.setProperty("--parallax-x", `${x.toFixed(3)}`);
    commandRef.current.style.setProperty("--parallax-y", `${y.toFixed(3)}`);
  };
  const resetView = () => { setSelectedProjectId(null); setZoom(1); if (commandRef.current) { commandRef.current.style.setProperty("--parallax-x", "0"); commandRef.current.style.setProperty("--parallax-y", "0"); } };
  const openProject = (projectId) => onNavigate(`/projects/${encodeURIComponent(projectId)}`);

  return <section ref={commandRef} className="holo-command" onPointerMove={setParallax} aria-labelledby="systems-map-heading" style={{ "--holo-zoom": zoom }}>
    <div className="holo-command__space" aria-hidden="true"><div className="holo-scanlines" /><div className="holo-grid" /></div>
    <div className="holo-command__title"><p className="eyebrow">WATCHTOWER INTELLIGENCE CORE</p><h2 id="systems-map-heading">Reactive AI command nexus</h2><p>Project systems orbit a live holographic core. Select a satellite to open its panel.</p></div>
    <div className="holo-core" aria-label="Reactive Watchtower AI core"><canvas ref={canvasRef} className="holo-particle-field" aria-hidden="true" /><svg className="holo-reticle" viewBox="0 0 600 600" role="img" aria-label="Animated holographic AI core"><defs><filter id="holo-glow"><feGaussianBlur stdDeviation="3" result="blur" /><feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge></filter></defs><circle className="holo-reticle__ring holo-reticle__ring--outer" cx="300" cy="300" r="230" /><circle className="holo-reticle__ring holo-reticle__ring--mid" cx="300" cy="300" r="185" /><circle className="holo-reticle__ring holo-reticle__ring--inner" cx="300" cy="300" r="128" /><path className="holo-reticle__cross" d="M300 24v60M300 516v60M24 300h60M516 300h60" /><path className="holo-reticle__brackets" d="M126 190v-42h42M474 190v-42h-42M126 410v42h42M474 410v42h-42" /></svg><div className="holo-core__label"><span>◈</span><strong>WATCHTOWER</strong><small>AI CORE / ONLINE</small></div></div>
    <div className="holo-satellites" aria-label="Project satellites">{projectRecords.map(({ project, projectId, status, counts, layout }) => { const focused = projectId === String(selectedProjectId); const x = 50 + (layout.x / 900000) * 42; const y = 50 + (layout.y / 900000) * 35; return <article key={projectId} className="holo-satellite" data-project-id={projectId} data-status={status} data-focused={focused} style={{ "--sat-x": `${x}%`, "--sat-y": `${y}%`, "--sat-z": `${layout.z / 100000}`, "--sat-color": STATUS_COLORS[status] }}><button type="button" className="holo-satellite__button" onClick={() => setSelectedProjectId(projectId)} aria-label={`Focus ${project.project_name} system, ${statusLabel(status)}`}><span className="holo-satellite__signal" aria-hidden="true" /><strong>{project.project_name}</strong><small>{statusLabel(status)} · {counts.environments} ENV · {counts.monitors} MON</small></button></article>; })}</div>
    <div className="holo-command__controls" aria-label="Holographic view controls"><button type="button" onClick={() => setZoom((value) => Math.min(1.3, value + 0.1))} aria-label="Zoom in">＋</button><button type="button" onClick={() => setZoom((value) => Math.max(.8, value - 0.1))} aria-label="Zoom out">−</button><button type="button" onClick={resetView} aria-label="Reset holographic view">◎</button></div>
    <aside className="project-rail holo-hud-panel" aria-label="Project systems"><div className="project-rail__header"><span>PROJECT SATELLITES</span><span>{projects.length.toString().padStart(2, "0")}</span></div><div className="project-rail__list">{projectRecords.map(({ project, projectId, status, counts }) => <button type="button" key={projectId} className="project-rail__item" data-project-id={projectId} data-status={status} aria-pressed={String(selectedProjectId) === projectId} onClick={() => setSelectedProjectId(projectId)}><span className="project-rail__dot" aria-hidden="true" /><span><strong>{project.project_name}</strong><small>{statusLabel(status)} · {counts.environments} ENV · {counts.monitors} MON</small></span></button>)}</div></aside>
    {selectedProject && <aside className="project-panel holo-hud-panel" aria-live="polite"><div className="project-panel__eyebrow">SATELLITE SYSTEM FOCUSED</div><h3>{selectedProject.project_name}</h3><p>{statusLabel(getProjectOrbStatus(selectedProject.summary?.status))} · {projectCounts(selectedProject).environments} environments · {projectCounts(selectedProject).monitors} monitors</p>{["warning", "fault"].includes(getProjectOrbStatus(selectedProject.summary?.status)) && <div className="project-panel__alert" role="status">⚠ ATTENTION REQUIRED</div>}<div className="project-panel__actions"><button type="button" onClick={() => openProject(String(selectedProject.project_id))}>OPEN PROJECT SYSTEMS <span aria-hidden="true">→</span></button><button type="button" onClick={() => setSelectedProjectId(null)}>CLOSE PANEL</button></div></aside>}
    <p className="holo-command__hint">Move pointer for parallax · Select a satellite · Use controls to scale the core</p>
  </section>;
}
