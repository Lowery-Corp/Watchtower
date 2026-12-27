import { useState } from "react";
import ProjectsTable from "../components/projects/ProjectsTable";
import ProjectForm from "../components/projects/ProjectForm";
import ProjectEnvironmentsPage from "./ProjectEnvironmentsPage";
import UptimePivot from "../components/uptime/UptimePivot";
import { useProjects } from "../hooks/useProjects";
import { useUptimePivot } from "../hooks/useUptimePivot";

export default function ProjectsPage({ projectId, environmentId, monitorId, onNavigate }) {
  const { projects, loading, saving, error, refresh, create, update, remove } = useProjects();
  const uptime = useUptimePivot();
  const [editing, setEditing] = useState(undefined);

  const submit = async (values) => {
    const success = editing ? await update(editing.project_id, values) : await create(values);
    if (success) {
      setEditing(undefined);
      await uptime.refresh();
    }
  };
  const destroy = async (project) => {
    if (window.confirm(`Delete “${project.project_name}”? This cannot be undone.`)) await remove(project.project_id);
  };

  if (projectId) {
    const project = projects.find((item) => item.project_id === projectId);
    const pivotProjects = uptime.projects.filter((item) => String(item.project_id) === String(projectId));
    if (loading && !project) return <div className="content"><section className="projects-loading" aria-live="polite">Loading project control panel…</section></div>;
    if (!project) return <div className="content resource-not-found"><p className="eyebrow">PROJECT NOT FOUND</p><h1>This project isn’t available.</h1><p className="muted">The resource may have been removed or the URL may be incorrect.</p><button className="primary" onClick={() => onNavigate("overview")}>Return to core</button></div>;
    return <div className="content project-control-page">
      <div className="heading project-control-heading"><div><p className="eyebrow">PROJECT CONTROL / CORE LINK</p><h1>{project.project_name}</h1><p className="muted">Inspect uptime, then edit this project’s environments and monitors without leaving the command deck.</p></div><div className="project-control-actions"><button className="back-button" onClick={() => onNavigate("overview")}>Return to core</button><button className="primary" onClick={() => setEditing(project)}>Edit project</button></div></div>
      <section className="holo-project-pivot holo-hud-panel" aria-labelledby="project-pivot-heading"><div className="holo-project-pivot__heading"><div><p className="eyebrow">LIVE PROJECT PIVOT</p><h2 id="project-pivot-heading">Project signal hierarchy</h2><p className="muted">Expand environments and monitors to reach their controls.</p></div><button className="refresh" onClick={() => uptime.refresh()} disabled={uptime.loading}>↻ {uptime.loading ? "Syncing…" : "Sync pivot"}</button></div>{uptime.error && <div className="holo-error" role="alert"><span>{uptime.error}</span><button onClick={() => uptime.refresh()}>Try again</button></div>}{uptime.loading && pivotProjects.length === 0 ? <div className="projects-loading">Loading project signals…</div> : <UptimePivot projects={pivotProjects} focusedProjectId={projectId} onRefreshMonitor={uptime.refreshMonitor} refreshingMonitors={uptime.refreshingMonitors} />}</section>
      <ProjectEnvironmentsPage project={project} environmentId={environmentId} monitorId={monitorId} onBack={() => onNavigate("overview")} onOpenEnvironment={(environment) => onNavigate(`/projects/${encodeURIComponent(project.project_id)}/environments/${encodeURIComponent(environment.environment_id)}`)} onEnvironmentBack={() => onNavigate(`/projects/${encodeURIComponent(project.project_id)}`)} onOpenMonitor={(environment, monitor) => onNavigate(`/projects/${encodeURIComponent(project.project_id)}/environments/${encodeURIComponent(environment.environment_id)}/monitors/${encodeURIComponent(monitor.monitor_id)}`)} onMonitorBack={(environment) => onNavigate(`/projects/${encodeURIComponent(project.project_id)}/environments/${encodeURIComponent(environment.environment_id)}`)} onProjectChanged={async () => { await refresh(); await uptime.refresh(); }} />
      {editing !== undefined && <ProjectForm project={editing} saving={saving} error={error} onCancel={() => setEditing(undefined)} onSubmit={submit} />}
    </div>;
  }

  return <div className="content projects-page"><div className="heading projects-heading"><div><p className="eyebrow">PROJECT CONTROL</p><h1>Project systems.</h1><p className="muted">Select a project from the core to open its pivot and controls.</p></div><button className="primary new-project-button" onClick={() => setEditing(null)}>＋ New project</button></div>
    {error && <div className="projects-error" role="alert"><div><strong>We couldn’t load your projects.</strong><span>{error}</span></div><button onClick={refresh}>Try again</button></div>}
    <div className="projects-toolbar"><div><strong>{projects.length}</strong><span>{projects.length === 1 ? " project" : " projects"}</span></div><button className="refresh" onClick={refresh} disabled={loading}>↻ {loading ? "Loading…" : "Refresh"}</button></div>
    {loading && projects.length === 0 ? <section className="projects-loading" aria-live="polite">Loading projects…</section> : projects.length === 0 && !error ? <section className="projects-empty"><span className="empty-symbol" aria-hidden="true">◇</span><h2>No projects yet</h2><p>Create your first project to start organizing what Watchtower monitors.</p><button className="primary" onClick={() => setEditing(null)}>Create your first project</button></section> : <ProjectsTable projects={projects} busy={saving} onOpen={(project) => onNavigate(`/projects/${encodeURIComponent(project.project_id)}`)} onEdit={setEditing} onDelete={destroy} />}
    {editing !== undefined && <ProjectForm project={editing} saving={saving} error={error} onCancel={() => setEditing(undefined)} onSubmit={submit} />}
  </div>;
}
