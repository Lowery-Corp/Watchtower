import { useState } from "react";
import { MonitorStatusBadge } from "../monitors/MonitorUptimeSubrow";
import MonitorDetails from "../monitors/MonitorDetails";
import MonitorForm from "../monitors/MonitorForm";
import EnvironmentForm from "../environments/EnvironmentForm";
import { useEnvironments } from "../../hooks/useEnvironments";
import { useMonitors } from "../../hooks/useMonitors";

export const PIVOT_TIMEFRAMES = [6, 12, 24];

export function buildUptimeBuckets(history = [], timeframeHours = 24, now = Date.now()) {
  const bucketCount = 24;
  const end = Number(now);
  const start = end - timeframeHours * 60 * 60 * 1000;
  const bucketSize = (end - start) / bucketCount;
  return Array.from({ length: bucketCount }, (_, index) => {
    const bucketStart = start + index * bucketSize;
    const bucketEnd = bucketStart + bucketSize;
    const samples = history.filter((sample) => {
      const raw = Number(sample.timestamp);
      const timestamp = raw * (raw < 1_000_000_000_000 ? 1000 : 1);
      return timestamp >= bucketStart && timestamp < bucketEnd;
    });
    const uptime = samples.length ? samples.filter((sample) => sample.status).length / samples.length * 100 : null;
    return { start: bucketStart, end: bucketEnd, uptime, sampleCount: samples.length };
  });
}

function timelineTone(uptime) {
  if (uptime == null) return "unknown";
  if (uptime >= 99.99) return "good";
  if (uptime > 0) return "warning";
  return "bad";
}

function formatBucketTime(timestamp) {
  return new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" }).format(new Date(timestamp));
}

function UptimeTimeline({ history = [], timeframeHours, label }) {
  const buckets = buildUptimeBuckets(history, timeframeHours);
  const intervalMinutes = timeframeHours * 60 / buckets.length;
  return <span className="project-pivot__timeline" role="img" aria-label={`${label}, last ${timeframeHours} hours, ${intervalMinutes}-minute buckets`}>{buckets.map((bucket, index) => {
    const value = bucket.uptime == null ? "No data" : `${bucket.uptime.toFixed(1)}%`;
    const title = `${formatBucketTime(bucket.start)}–${formatBucketTime(bucket.end)} · ${value} · ${bucket.sampleCount} checks`;
    return <span className={`project-pivot__tick ${timelineTone(bucket.uptime)}`} data-uptime={bucket.uptime == null ? "unknown" : bucket.uptime.toFixed(1)} title={title} aria-label={title} key={`${bucket.start}-${index}`} />;
  })}</span>;
}

function panelHeader(label, title, onClose, closeLabel) {
  return <div className="project-panel__topline"><button type="button" className="project-panel__header" onClick={onClose}><span className="project-panel__eyebrow">{label}</span><strong>{title}</strong></button><button type="button" className="project-panel__close" onClick={onClose} aria-label={closeLabel}>×</button></div>;
}

function PanelFrame({ className = "", label, title, onClose, closeLabel, children, onPointerEnter, onPointerLeave }) {
  return <aside className={`project-panel holo-hud-panel ${className}`} role="dialog" aria-label={`${title} panel`} onPointerEnter={onPointerEnter} onPointerLeave={onPointerLeave} onFocusCapture={onPointerEnter} onBlurCapture={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) onPointerLeave?.(); }}>{panelHeader(label, title, onClose, closeLabel)}{children}</aside>;
}

function ProjectRow({ environment, onOpen, timeframeHours }) {
  const monitors = environment.monitors || [];
  const environmentHistory = monitors.flatMap((monitor) => monitor.monitor_status_history || []);
  return <div className="project-pivot__environment"><button type="button" className="project-pivot__row project-pivot__row--environment" onClick={() => onOpen(environment)}><span className="project-pivot__glyph">◎</span><span><strong>{environment.environment_name}</strong><small>{monitors.length} {monitors.length === 1 ? "monitor" : "monitors"}</small></span><span className="project-pivot__state"><MonitorStatusBadge status={environment.summary?.status} /></span><UptimeTimeline history={environmentHistory} timeframeHours={timeframeHours} label={`${environment.environment_name} uptime`} /></button>{monitors.map((monitor) => <button type="button" className="project-pivot__row project-pivot__row--monitor" key={monitor.monitor_id} onClick={() => onOpen(environment, monitor)}><span className="project-pivot__glyph">◌</span><span><strong>{monitor.monitor_name}</strong><small>{monitor.monitor_url}</small></span><span className="project-pivot__state"><MonitorStatusBadge status={monitor.monitor_status} /></span><UptimeTimeline history={monitor.monitor_status_history} timeframeHours={timeframeHours} label={`${monitor.monitor_name} uptime`} /></button>)}</div>;
}

export function ProjectPivotPanel({ project, onClose, onOpenEnvironment, onOpenMonitor, onPointerEnter, onPointerLeave }) {
  const [timeframeHours, setTimeframeHours] = useState(24);
  const environments = project.environments || [];
  return <PanelFrame className="project-pivot-panel" label="PROJECT UPTIME PIVOT" title={project.project_name} onClose={onClose} closeLabel="Close project pivot" onPointerEnter={onPointerEnter} onPointerLeave={onPointerLeave}><div className="project-pivot__summary"><span><strong>{environments.length}</strong><small>ENVIRONMENTS</small></span><span><strong>{projectCounts(project)}</strong><small>MONITORS</small></span><span><strong>{project.summary?.uptime == null ? "—" : `${project.summary.uptime.toFixed(1)}%`}</strong><small>UPTIME</small></span></div><div className="project-pivot__controls" aria-label="Uptime timeline timeframe"><span>LAST</span>{PIVOT_TIMEFRAMES.map((hours) => <button type="button" className={timeframeHours === hours ? "active" : ""} aria-pressed={timeframeHours === hours} onClick={() => setTimeframeHours(hours)} key={hours}>{hours}h</button>)}<small>{timeframeHours * 60 / 24}m / TICK</small></div><div className="project-pivot__table" role="table" aria-label={`${project.project_name} uptime pivot`}><div className="project-pivot__heading" role="row"><span>RESOURCE</span><span>STATUS</span><span>LAST {timeframeHours}H · 24 TICKS</span></div>{environments.length === 0 ? <p className="project-pivot__empty">No environments have been configured.</p> : environments.map((environment) => <ProjectRow key={environment.environment_id} environment={environment} timeframeHours={timeframeHours} onOpen={(env, monitor) => monitor ? onOpenMonitor(env, monitor) : onOpenEnvironment(env)} />)}</div></PanelFrame>;
}

function projectCounts(project) {
  return (project.environments || []).reduce((count, environment) => count + (environment.monitors || []).length, 0);
}

export function EnvironmentPanel({ project, environment, onClose, onOpenMonitor, onChanged, onPointerEnter, onPointerLeave }) {
  const { update, saving, error } = useEnvironments(project.project_id);
  const { monitors, loading } = useMonitors(project.project_id, environment.environment_id);
  const [editing, setEditing] = useState(false);
  const [formError, setFormError] = useState("");
  const current = monitors.length ? monitors : environment.monitors || [];
  const submit = async (values) => { setFormError(""); if (await update(environment.environment_id, values)) { setEditing(false); await onChanged?.(); } };
  return <PanelFrame className="project-child-panel project-environment-panel" label="ENVIRONMENT DETAIL" title={environment.environment_name} onClose={onClose} closeLabel="Close environment panel" onPointerEnter={onPointerEnter} onPointerLeave={onPointerLeave}>{editing ? <EnvironmentForm environment={environment} saving={saving} error={error || formError} onCancel={() => setEditing(false)} onSubmit={submit} /> : <><div className="project-object-summary"><span><small>PROJECT</small><strong>{project.project_name}</strong></span><span><small>MONITORS</small><strong>{current.length}</strong></span></div><p className="project-panel__copy">{environment.environment_description || "No description provided."}</p><div className="project-panel__actions"><button type="button" className="primary" onClick={() => setEditing(true)}>EDIT ENVIRONMENT</button><button type="button" className="secondary-button" onClick={() => onClose()}>CLOSE</button></div><div className="project-child-list"><p className="project-panel__eyebrow">ENVIRONMENT MONITORS</p>{loading && !current.length ? <p className="project-pivot__empty">Loading monitors…</p> : current.map((monitor) => <button type="button" className="project-child-list__item" key={monitor.monitor_id} onClick={() => onOpenMonitor(environment, monitor)}><span><strong>{monitor.monitor_name}</strong><small>{monitor.monitor_url}</small></span><MonitorStatusBadge status={monitor.monitor_status} /></button>)}</div></>}</PanelFrame>;
}

export function MonitorPanel({ project, environment, monitor, onClose, onChanged, onPointerEnter, onPointerLeave }) {
  const { monitors, saving, error, update, remove } = useMonitors(project.project_id, environment.environment_id);
  const [editing, setEditing] = useState(false);
  const current = monitors.find((item) => item.monitor_id === monitor.monitor_id) || monitor;
  const submit = async (values) => { if (await update(current.monitor_id, values)) { setEditing(false); await onChanged?.(); } };
  const destroy = async () => { if (!window.confirm(`Delete “${current.monitor_name}”? This cannot be undone.`)) return; if (await remove(current.monitor_id)) { await onChanged?.(); onClose(); } };
  return <PanelFrame className="project-child-panel project-monitor-panel" label="MONITOR DETAIL" title={current.monitor_name} onClose={onClose} closeLabel="Close monitor panel" onPointerEnter={onPointerEnter} onPointerLeave={onPointerLeave}>{editing ? <MonitorForm monitor={current} saving={saving} error={error} onCancel={() => setEditing(false)} onSubmit={submit} /> : <><MonitorDetails monitor={current} busy={saving} onEdit={() => setEditing(true)} onDelete={destroy} /><div className="project-panel__actions"><button type="button" className="primary" onClick={() => setEditing(true)}>EDIT MONITOR</button><button type="button" className="secondary-button" onClick={destroy}>DELETE MONITOR</button></div></>}</PanelFrame>;
}
