export default function HoloGlobalNav({ page, user, onNavigate, onLogout }) {
  const items = [
    ["overview", "CORE", "⌂"],
    ["projects", "PROJECTS", "◈"],
    ["health", "HEALTH", "◌"],
  ];

  return <div className="holo-global-nav holo-hud-panel" role="navigation" aria-label="Watchtower command navigation">
    <button className="holo-global-nav__brand" type="button" onClick={() => onNavigate("overview")} aria-label="Open Watchtower overview">
      <span className="holo-global-nav__brand-mark" aria-hidden="true">◈</span>
      <span><strong>WATCHTOWER</strong><small>COMMAND DECK / ONLINE</small></span>
    </button>
    <div className="holo-global-nav__links">
      {items.map(([key, label, icon]) => <button key={key} className="holo-global-nav__item" type="button" onClick={() => onNavigate(key)} aria-current={page === key ? "page" : undefined}>
        <span aria-hidden="true">{icon}</span>{label}
      </button>)}
    </div>
    <div className="holo-global-nav__account">
      <span className="holo-global-nav__user" title={user?.username}>{user?.username}</span>
      <button className="holo-global-nav__logout" type="button" onClick={onLogout}>DISCONNECT</button>
    </div>
  </div>;
}
