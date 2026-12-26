import ProjectSystemMap from "../components/overview/ProjectSystemMap";
import { useUptimePivot } from "../hooks/useUptimePivot";

export default function OverviewPage({ user, onNavigate, onLogout, sessionError, textResponse }) {
  const { projects, summary, loading, error, refresh } = useUptimePivot();
  const username = user?.username?.split("@")[0];

  return (
    // The workspace owns the persistent Holo command surface and its overlay panels.
    <div className="content overview-page holo-workspace holo-hud-panel" role="region" aria-label="Fleet overview">
      <div className="holo-command-identity" aria-label="Watchtower command identity">
        <button className="holo-command-identity__brand" type="button" onClick={() => onNavigate("overview")} aria-label="Open Watchtower overview">
          <span className="holo-command-identity__mark" aria-hidden="true">
            ◈
          </span>
          <span className="holo-command-identity__wordmark">
            <strong>WATCHTOWER</strong>
            <small>SIGNAL ROOM / ONLINE</small>
          </span>
        </button>
      </div>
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
        <div className="holo-summary__controls">
          <span className="holo-summary__user" title={user?.username}>
            {user?.username}
          </span>
          <button className="refresh" type="button" onClick={() => onNavigate("projects")}>Go to projects</button>
          <button className="refresh" onClick={refresh} disabled={loading}>
            ↻ {loading ? "Loading…" : "Refresh"}
          </button>
          <button className="holo-summary__logout" type="button" onClick={onLogout}>
            DISCONNECT
          </button>
        </div>
      </div>
      {sessionError && <div className="holo-error holo-hud-panel" role="alert">{sessionError}</div>}
      {error && (
        <div className="holo-error holo-hud-panel" role="alert">
          <strong>We couldn’t load the overview data.</strong>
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
        </section>
      ) : (
        <>
          <section id="systems-map-panel" className="holo-panel-layer" role="region" aria-label="Systems map">
            <ProjectSystemMap
              projects={projects}
              onNavigate={onNavigate}
              welcomeName={username}
              onDataChanged={refresh}
              textResponse={textResponse}
            />
          </section>
        </>
      )}
    </div>
  );
}
