import { useEffect, useMemo, useRef, useState } from "react";
import { getProjectOrbPosition, getProjectOrbStatus } from "./orbLayout";
import { EnvironmentPanel, MonitorPanel, ProjectPivotPanel } from "./ProjectPanelStack";

const STATUS_COLORS = { nominal: "#00f3ff", warning: "#ffaa00", fault: "#ff5574", pending: "#a4b7c9", unknown: "#a4b7c9" };

function statusLabel(status) {
  return { nominal: "NOMINAL", warning: "WARNING", fault: "FAULT", pending: "CHECKING", unknown: "UNKNOWN" }[status];
}

function projectCounts(project) {
  const environments = project.environments || [];
  return { environments: environments.length, monitors: environments.reduce((count, environment) => count + (environment.monitors || []).length, 0) };
}

function allMonitors(projects) {
  return projects.flatMap((project) => (project.environments || []).flatMap((environment) => environment.monitors || []));
}

function serviceStatusMessage(monitor) {
  const name = monitor.monitor_name || "Selected service";
  if (monitor.monitor_status === true) return { eyebrow: "SERVICE STATUS", text: `All systems running — ${name}.` };
  if (monitor.monitor_status === false) return { eyebrow: "SERVICE ALERT", text: `${name} is currently down.` };
  return { eyebrow: "SERVICE STATUS", text: `${name} has no confirmed status yet.` };
}

function initialServiceBriefing(projects) {
  const monitors = allMonitors(projects);
  const down = monitors.filter((monitor) => monitor.monitor_status === false);
  if (!down.length) return { eyebrow: "SYSTEM STATUS", text: "All monitored services are operational." };
  const names = down
    .slice(0, 3)
    .map((monitor) => monitor.monitor_name)
    .join(", ");
  const suffix = down.length > 3 ? ` and ${down.length - 3} more` : "";
  return { eyebrow: "SERVICE ALERT", text: `${down.length} ${down.length === 1 ? "service is" : "services are"} currently down: ${names}${suffix}.` };
}

function drawCore(canvas, reducedMotion, phaseRef) {
  const context = canvas.getContext("2d");
  if (!context) return () => {};
  const particles = Array.from({ length: 180 }, (_, index) => ({
    angle: (index * 2.39996) % (Math.PI * 2),
    radius: 0.2 + ((index * 37) % 100) / 150,
    speed: 0.00012 + (index % 7) * 0.000025,
    size: 0.7 + (index % 4) * 0.35,
  }));
  let frameId;
  const render = (time) => {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.max(1, Math.round(rect.width * dpr));
    const height = Math.max(1, Math.round(rect.height * dpr));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    const scale = Math.min(width, height);
    context.clearRect(0, 0, width, height);
    context.save();
    context.translate(width / 2, height / 2);
    const pulse = 1 + Math.sin(time * 0.0018) * 0.035;
    const glow = context.createRadialGradient(0, 0, scale * 0.03, 0, 0, scale * 0.34);
    glow.addColorStop(0, "rgba(163,245,255,.34)");
    glow.addColorStop(0.32, "rgba(0,243,255,.16)");
    glow.addColorStop(1, "rgba(0,80,145,0)");
    context.fillStyle = glow;
    context.beginPath();
    context.arc(0, 0, scale * 0.36 * pulse, 0, Math.PI * 2);
    context.fill();
    for (const particle of particles) {
      const angle = particle.angle + (reducedMotion ? 0 : time * particle.speed);
      const radius = scale * particle.radius * 0.3;
      const x = Math.cos(angle) * radius;
      const y = Math.sin(angle) * radius * 0.55;
      context.fillStyle = `rgba(130,230,255,${0.16 + particle.radius * 0.55})`;
      context.beginPath();
      context.arc(x, y, particle.size * dpr, 0, Math.PI * 2);
      context.fill();
    }
    context.restore();
    phaseRef.current = time;
    frameId = requestAnimationFrame(render);
  };
  frameId = requestAnimationFrame(render);
  return () => cancelAnimationFrame(frameId);
}

function projectOrb(canvas, projects, selectedProjectId, reducedMotion, phaseRef) {
  const context = canvas.getContext("2d");
  if (!context) return () => {};

  const orbs = projects.map((project, index) => ({
    id: project.project_id,
    angle: (index * 2.39996) % (Math.PI * 2), // Spread orbs evenly around the core
    radius: 0.5 + index * 0.1, // Distance from the core
    size: 10, // Base size of the orb
    status: getProjectOrbStatus(project.summary?.status), // Status of the project
  }));

  let frameId;

  const render = (time) => {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.max(1, Math.round(rect.width * dpr));
    const height = Math.max(1, Math.round(rect.height * dpr));

    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }

    context.clearRect(0, 0, width, height);
    context.save();
    context.translate(width / 2, height / 2); // Center the drawing at the core

    const scale = Math.min(width, height) * 0.4; // Scale for the orbit radius
    const pulse = 1 + Math.sin(time * 0.0018) * 0.035; // Pulsing effect for selected orb

    orbs.forEach((orb) => {
      const isSelected = String(orb.id) === String(selectedProjectId);
      const angle = orb.angle + (reducedMotion ? 0 : time * 0.0005); // Animate orbit
      const distance = scale * orb.radius;
      const x = Math.cos(angle) * distance;
      const y = Math.sin(angle) * distance;

      // Draw the orb
      context.beginPath();
      context.arc(
        x,
        y,
        isSelected ? orb.size * 1.5 * pulse : orb.size, // Expand size if selected
        0,
        Math.PI * 2
      );
      context.fillStyle = STATUS_COLORS[orb.status] || STATUS_COLORS.unknown;
      context.fill();

      // Draw a glow effect for the selected orb
      if (isSelected) {
        const glow = context.createRadialGradient(x, y, 0, x, y, orb.size * 3);
        glow.addColorStop(0, "rgba(255,255,255,0.6)");
        glow.addColorStop(1, "rgba(255,255,255,0)");
        context.fillStyle = glow;
        context.beginPath();
        context.arc(x, y, orb.size * 3, 0, Math.PI * 2);
        context.fill();
      }

      // Draw the project name near the orb
      context.fillStyle = "#ffffff";
      context.font = "12px sans-serif";
      context.textAlign = "center";
      context.fillText(projects.find((p) => p.project_id === orb.id)?.project_name || "Unknown", x, y - orb.size - 10);
    });

    context.restore();
    phaseRef.current = time;
    frameId = requestAnimationFrame(render);
  };

  frameId = requestAnimationFrame(render);
  return () => cancelAnimationFrame(frameId);
}

export default function ProjectSystemMap({ projects, onNavigate, welcomeName, onDataChanged }) {
  const agent = { name: "WATCHTOWER AI CORE" };
  const canvasRef = useRef(null);
  const projectCanvasRef = useRef(null);
  const phaseRef = useRef(0);
  const commandRef = useRef(null);
  const panelCloseTimerRef = useRef(null);
  const [selectedProjectId, setSelectedProjectId] = useState(null);
  const [showCoreMessage, setShowCoreMessage] = useState(true);
  const [streamedMessage, setStreamedMessage] = useState("");
  const [coreMessageEyebrow, setCoreMessageEyebrow] = useState("WELCOME BACK");
  const [welcomeComplete, setWelcomeComplete] = useState(false);
  const messageStreamRef = useRef(null);
  const messageExpiryRef = useRef(null);
  const initialBriefingShownRef = useRef(false);
  const [showProjectRail, setShowProjectRail] = useState(false);
  const [panelStack, setPanelStack] = useState([]);
  const [zoom, setZoom] = useState(1);
  const selectedProject = projects.find((project) => String(project.project_id) === String(selectedProjectId));
  const reducedMotion = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const projectRecords = useMemo(
    () =>
      projects.map((project, index) => ({
        project,
        projectId: String(project.project_id),
        status: getProjectOrbStatus(project.summary?.status),
        counts: projectCounts(project),
        layout: getProjectOrbPosition(index, projects.length),
      })),
    [projects]
  );

  const announceCoreMessage = (message, eyebrow) => {
    if (messageStreamRef.current) window.clearInterval(messageStreamRef.current);
    if (messageExpiryRef.current) window.clearTimeout(messageExpiryRef.current);
    setCoreMessageEyebrow(eyebrow);
    setShowCoreMessage(true);
    setStreamedMessage("");
    let characterIndex = 0;
    messageStreamRef.current = window.setInterval(() => {
      characterIndex += 1;
      setStreamedMessage(message.slice(0, characterIndex));
      if (characterIndex >= message.length) {
        window.clearInterval(messageStreamRef.current);
        messageStreamRef.current = null;
      }
    }, 28);
    messageExpiryRef.current = window.setTimeout(() => setShowCoreMessage(false), 5200);
  };

  const announceService = (monitor) => {
    const { eyebrow, text } = serviceStatusMessage(monitor);
    announceCoreMessage(text, eyebrow);
  };

  const openMonitorPanel = (environment, monitor) => {
    announceService(monitor);
    openChildPanel({ type: "monitor", environment, monitor });
  };

  // Render the AI Core
  useEffect(() => {
    if (!canvasRef.current) return undefined;
    return drawCore(canvasRef.current, reducedMotion, phaseRef);
  }, [reducedMotion]);

  const setParallax = (event) => {
    if (reducedMotion || !commandRef.current) return;
    const rect = commandRef.current.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width - 0.5) * 2;
    const y = ((event.clientY - rect.top) / rect.height - 0.5) * 2;
    commandRef.current.style.setProperty("--parallax-x", `${x.toFixed(3)}`);
    commandRef.current.style.setProperty("--parallax-y", `${y.toFixed(3)}`);
  };

  const clearPanelTimer = () => {
    if (panelCloseTimerRef.current) window.clearTimeout(panelCloseTimerRef.current);
    panelCloseTimerRef.current = null;
  };
  const closePanel = () => {
    clearPanelTimer();
    if (panelStack.length) {
      setPanelStack((current) => current.slice(0, -1));
      return;
    }
    setSelectedProjectId(null);
  };
  const schedulePanelClose = () => {
    if (panelCloseTimerRef.current) window.clearTimeout(panelCloseTimerRef.current);
    panelCloseTimerRef.current = window.setTimeout(closePanel, 1800);
  };
  const toggleProjectPanel = (projectId) => {
    if (String(selectedProjectId) === String(projectId)) closePanel();
    else {
      clearPanelTimer();
      setPanelStack([]);
      setSelectedProjectId(projectId);
    }
  };
  const openChildPanel = (entry) => {
    clearPanelTimer();
    setPanelStack((current) => {
      const top = current[current.length - 1];
      if (
        top?.type === entry.type &&
        top.environment?.environment_id === entry.environment?.environment_id &&
        top.monitor?.monitor_id === entry.monitor?.monitor_id
      )
        return current.slice(0, -1);
      return [...current, entry];
    });
  };

  // Render the Project Orbs
  useEffect(() => {
    if (!projectCanvasRef.current) return undefined;
    return projectOrb(projectCanvasRef.current, projects, selectedProjectId, reducedMotion, phaseRef);
  }, [projects, selectedProjectId, reducedMotion, toggleProjectPanel]);

  useEffect(() => {
    const canvas = projectCanvasRef.current;
    if (!canvas) return undefined;
    const handleProjectCanvasClick = (event) => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = Math.max(1, Math.round(rect.width * dpr));
      const height = Math.max(1, Math.round(rect.height * dpr));
      const clickX = (event.clientX - rect.left) * dpr;
      const clickY = (event.clientY - rect.top) * dpr;
      const scale = Math.min(width, height) * 0.4;
      const time = phaseRef.current;
      const hit = projects
        .map((project, index) => {
          const angle = ((index * 2.39996) % (Math.PI * 2)) + (reducedMotion ? 0 : time * 0.0005);
          const distance = scale * (0.5 + index * 0.1);
          return { id: project.project_id, x: width / 2 + Math.cos(angle) * distance, y: height / 2 + Math.sin(angle) * distance };
        })
        .find((orb) => Math.hypot(clickX - orb.x, clickY - orb.y) <= 22 * dpr);
      if (hit) toggleProjectPanel(hit.id);
    };
    canvas.addEventListener("click", handleProjectCanvasClick);
    return () => canvas.removeEventListener("click", handleProjectCanvasClick);
  }, [projects, reducedMotion, selectedProjectId]);

  useEffect(
    () => () => {
      if (panelCloseTimerRef.current) window.clearTimeout(panelCloseTimerRef.current);
      if (messageStreamRef.current) window.clearInterval(messageStreamRef.current);
      if (messageExpiryRef.current) window.clearTimeout(messageExpiryRef.current);
    },
    []
  );

  useEffect(() => {
    const message = welcomeName ? `Good to see you, ${welcomeName}.` : "Watchtower is online.";
    setWelcomeComplete(false);
    initialBriefingShownRef.current = false;
    if (messageStreamRef.current) window.clearInterval(messageStreamRef.current);
    if (messageExpiryRef.current) window.clearTimeout(messageExpiryRef.current);
    setCoreMessageEyebrow("WELCOME BACK");
    setShowCoreMessage(true);
    setStreamedMessage("");
    let characterIndex = 0;
    messageStreamRef.current = window.setInterval(() => {
      characterIndex += 1;
      setStreamedMessage(message.slice(0, characterIndex));
      if (characterIndex >= message.length) {
        window.clearInterval(messageStreamRef.current);
        messageStreamRef.current = null;
        setWelcomeComplete(true);
      }
    }, 34);
    messageExpiryRef.current = window.setTimeout(() => setShowCoreMessage(false), 5200);
    return () => {
      if (messageStreamRef.current) window.clearInterval(messageStreamRef.current);
      if (messageExpiryRef.current) window.clearTimeout(messageExpiryRef.current);
    };
  }, [welcomeName]);

  useEffect(() => {
    if (!welcomeComplete || !projects.length || initialBriefingShownRef.current) return undefined;
    initialBriefingShownRef.current = true;
    const timer = window.setTimeout(() => {
      const { eyebrow, text } = initialServiceBriefing(projects);
      announceCoreMessage(text, eyebrow);
    }, 420);
    return () => window.clearTimeout(timer);
  }, [welcomeComplete, projects]);

  useEffect(() => {
    if (selectedProjectId !== null) schedulePanelClose();
    return () => {
      if (panelCloseTimerRef.current) window.clearTimeout(panelCloseTimerRef.current);
    };
  }, [selectedProjectId, panelStack.length]);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === "Escape" && selectedProjectId !== null) closePanel();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [selectedProjectId]);

  const resetView = () => {
    closePanel();
    setZoom(1);
    if (commandRef.current) {
      commandRef.current.style.setProperty("--parallax-x", "0");
      commandRef.current.style.setProperty("--parallax-y", "0");
    }
  };

  const openProject = (projectId) => onNavigate(`/projects/${encodeURIComponent(projectId)}`);
  const renderSatellite = ({ project, projectId, status, counts, layout }, stationary = false) => {
    const focused = projectId === String(selectedProjectId);
    const x = 50 + (layout.x / 900000) * 42;
    const y = 50 + (layout.y / 900000) * 35;
    return (
      <article
        key={projectId}
        className={`holo-satellite${stationary ? " holo-satellite--stationary" : ""}`}
        data-project-id={projectId}
        data-status={status}
        data-focused={focused}
        data-expanded={focused}
        style={{ "--sat-x": `${x}%`, "--sat-y": `${y}%`, "--sat-z": `${layout.z / 100000}`, "--sat-color": STATUS_COLORS[status] }}
      >
        <button
          type="button"
          className="holo-satellite__button"
          onClick={() => toggleProjectPanel(projectId)}
          aria-label={`${focused ? "Collapse" : "Expand"} ${project.project_name} project controls`}
          aria-expanded={focused}
        >
          <span className="holo-satellite__signal" aria-hidden="true" />
          <strong>{project.project_name}</strong>
          <small>
            {statusLabel(status)} · {counts.environments} ENV · {counts.monitors} MON
          </small>
          {focused && (
            <span className="holo-satellite__detail">
              {counts.environments} environments · {counts.monitors} monitors
            </span>
          )}
        </button>
      </article>
    );
  };

  return (
    <section
      ref={commandRef}
      className="holo-command"
      onPointerMove={setParallax}
      aria-labelledby="systems-map-heading"
      style={{ "--holo-zoom": zoom }}
    >
      <div className="holo-command__space" aria-hidden="true">
        <div className="holo-scanlines" />
        <div className="holo-grid" />
      </div>
      <div className="holo-command__title"></div>
      <div className="holo-core" aria-label="Reactive Watchtower AI core">
        {/* Canvas for the AI Core */}
        <canvas ref={canvasRef} className="holo-particle-field" aria-hidden="true" />

        {/* Canvas for the Project Orbs */}
        <canvas ref={projectCanvasRef} className="holo-project-field" aria-hidden="true" />

        <svg className="holo-reticle" viewBox="0 0 600 600" role="img" aria-label="Animated holographic AI core">
          <defs>
            <filter id="holo-glow">
              <feGaussianBlur stdDeviation="3" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>
          <circle className="holo-reticle__ring holo-reticle__ring--outer" cx="300" cy="300" r="230" />
          <circle className="holo-reticle__ring holo-reticle__ring--mid" cx="300" cy="300" r="185" />
          <circle className="holo-reticle__ring holo-reticle__ring--inner" cx="300" cy="300" r="128" />
          <path className="holo-reticle__cross" d="M300 24v60M300 516v60M24 300h60M516 300h60" />
          <path className="holo-reticle__brackets" d="M126 190v-42h42M474 190v-42h-42M126 410v42h42M474 410v42h-42" />
        </svg>
        <div className="holo-core__label">
          <span>◈</span>
          <small>ONLINE</small>
        </div>
        {showCoreMessage && (
          <aside className="holo-core-message holo-hud-panel" role="status" aria-live="polite">
            <span className="holo-core-message__eyebrow">{coreMessageEyebrow}</span>
            <strong>
              {streamedMessage}
              <span className="holo-core-message__cursor" aria-hidden="true">
                ▌
              </span>
            </strong>
          </aside>
        )}
      </div>
      {/* Depricating this block in favor of the projectOrb on canvas rendering. */}
      {/* <div id="project-satellites" className="holo-satellites" aria-label="Project satellites">
        <div className="holo-satellites__orbit">
          {projectRecords.filter(({ projectId }) => projectId !== String(selectedProjectId)).map((record) => renderSatellite(record))}
        </div>
        {projectRecords.filter(({ projectId }) => projectId === String(selectedProjectId)).map((record) => renderSatellite(record, true))}
      </div> */}
      <div className="holo-command__controls" aria-label="Holographic view controls">
        <button type="button" onClick={() => setZoom((value) => Math.min(1.3, value + 0.1))} aria-label="Zoom in">
          ＋
        </button>
        <button type="button" onClick={() => setZoom((value) => Math.max(0.8, value - 0.1))} aria-label="Zoom out">
          −
        </button>
        <button type="button" onClick={resetView} aria-label="Reset holographic view">
          ◎
        </button>
      </div>
      <aside className="project-rail holo-hud-panel" data-expanded={showProjectRail} aria-label="Project systems">
        <button type="button" className="project-rail__header" onClick={() => setShowProjectRail((value) => !value)} aria-expanded={showProjectRail}>
          <span>PROJECT SATELLITES</span>
          <span>{showProjectRail ? "HIDE" : `${projects.length.toString().padStart(2, "0")} · SHOW`}</span>
        </button>
        {showProjectRail && (
          <div className="project-rail__list">
            {projectRecords.map(({ project, projectId, status, counts }) => (
              <button
                type="button"
                key={projectId}
                className="project-rail__item"
                data-project-id={projectId}
                data-status={status}
                aria-pressed={String(selectedProjectId) === projectId}
                onClick={() => toggleProjectPanel(projectId)}
              >
                <span className="project-rail__dot" aria-hidden="true" />
                <span>
                  <strong>{project.project_name}</strong>
                  <small>
                    {statusLabel(status)} · {counts.environments} ENV · {counts.monitors} MON
                  </small>
                </span>
              </button>
            ))}
          </div>
        )}{" "}
      </aside>
      {selectedProject && (
        <>
          <ProjectPivotPanel
            project={selectedProject}
            onClose={closePanel}
            onOpenEnvironment={(environment) => openChildPanel({ type: "environment", environment })}
            onOpenMonitor={(environment, monitor) => openMonitorPanel(environment, monitor)}
            onPointerEnter={clearPanelTimer}
            onPointerLeave={panelStack.length ? undefined : schedulePanelClose}
          />
          {panelStack.at(-1)?.type === "environment" && (
            <EnvironmentPanel
              project={selectedProject}
              environment={panelStack.at(-1).environment}
              onClose={closePanel}
              onOpenMonitor={(environment, monitor) => openMonitorPanel(environment, monitor)}
              onChanged={onDataChanged}
              onPointerEnter={clearPanelTimer}
              onPointerLeave={schedulePanelClose}
            />
          )}
          {panelStack.at(-1)?.type === "monitor" && (
            <MonitorPanel
              project={selectedProject}
              environment={panelStack.at(-1).environment}
              monitor={panelStack.at(-1).monitor}
              onClose={closePanel}
              onChanged={onDataChanged}
              onPointerEnter={clearPanelTimer}
              onPointerLeave={schedulePanelClose}
            />
          )}
        </>
      )}
      <p className="holo-command__hint">Move pointer for parallax · Select a satellite · Use controls to scale the core</p>
    </section>
  );
}
