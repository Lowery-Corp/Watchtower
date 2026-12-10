import { useState } from "react";
import ProjectSystemMap from "../components/overview/ProjectSystemMap";
import UptimePivot from "../components/uptime/UptimePivot";
import { useUptimePivot } from "../hooks/useUptimePivot";

export default function OverviewPage({ user, onNavigate }) {
  const [activeOverviewTab, setActiveOverviewTab] = useState("systems-map");
  const { projects, summary, loading, error, refreshingMonitors, refresh, refreshMonitor } = useUptimePivot();
  const username = user?.username?.split("@")[0];

  return (
    // This element must fill the entire viewport, so that the backdrop covers the whole page and the tab panels can be positioned absolutely within it.
    <div className="content overview-page holo-workspace holo-hud-panel" role="region" aria-label="Fleet overview">
      <div className="holo-workspace__backdrop" aria-hidden="true" />
      <div className="holo-summary holo-hud-panel" aria-label="Fleet summary">
        <span>
          <strong>{summary.projectCount}</strong>
          <small>PROJECTS</small>
        </span>
        <span>
          <strong>{summary.environmentCount}</strong>
          <small>ENVIRONMENTS</small>
        </span>
        <span>
          <strong>{summary.monitorCount}</strong>
          <small>MONITORS</small>
        </span>
        <span>
          <strong>{summary.uptime === null ? "—" : `${summary.uptime.toFixed(2)}%`}</strong>
          <small>RECORDED UPTIME</small>
        </span>
        <button className="refresh" onClick={refresh} disabled={loading}>
          ↻ {loading ? "Loading…" : "Refresh"}
        </button>
      </div>
      <nav className="holo-tabs holo-hud-panel" role="tablist" aria-label="Holo workspace panels">
        <button
          id="systems-map-tab"
          type="button"
          role="tab"
          aria-selected={activeOverviewTab === "systems-map"}
          aria-controls="systems-map-panel"
          onClick={() => setActiveOverviewTab("systems-map")}
        >
          GLOBE VIEW <span>◉</span>
        </button>
        <button
          id="uptime-pivot-tab"
          type="button"
          role="tab"
          aria-selected={activeOverviewTab === "uptime-pivot"}
          aria-controls="uptime-pivot-panel"
          onClick={() => setActiveOverviewTab("uptime-pivot")}
        >
          UPTIME PIVOT <span>▦</span>
        </button>
      </nav>
      {error && (
        <div className="holo-error holo-hud-panel" role="alert">
          <strong>We couldn’t load the uptime pivot.</strong>
          <span>{error}</span>
          <button onClick={refresh}>Try again</button>
        </div>
      )}
      {loading && projects.length === 0 ? (
        <section className="holo-empty holo-hud-panel" aria-live="polite">
          Loading uptime hierarchy…
        </section>
      ) : projects.length === 0 && !error ? (
        <section className="holo-empty holo-hud-panel">
          <h2>No uptime data yet</h2>
          <p>Create a project, environment, and monitor to populate this view.</p>
          <button className="primary" onClick={() => onNavigate("projects")}>
            Go to projects
          </button>
        </section>
      ) : (
        <>
          <section
            id="systems-map-panel"
            className="holo-panel-layer"
            role="tabpanel"
            aria-labelledby="systems-map-tab"
            hidden={activeOverviewTab !== "systems-map"}
          >
            <ProjectSystemMap projects={projects} onNavigate={onNavigate} welcomeName={username} onDataChanged={refresh} />
          </section>
          <section
            id="uptime-pivot-panel"
            className="holo-pivot-layer holo-hud-panel"
            role="tabpanel"
            aria-labelledby="uptime-pivot-tab"
            hidden={activeOverviewTab !== "uptime-pivot"}
          >
            <div className="uptime-overview-heading">
              <div>
                <p className="eyebrow">UPTIME PIVOT / ANALYST PANEL</p>
                <h2>Projects, environments, and monitors</h2>
                <p>Monitor health rolls up through every level of your Watchtower hierarchy.</p>
              </div>
            </div>
            <UptimePivot projects={projects} onRefreshMonitor={refreshMonitor} refreshingMonitors={refreshingMonitors} />
          </section>
        </>
      )}
    </div>
  );
}
