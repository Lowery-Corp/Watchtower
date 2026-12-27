import { useEffect, useState } from "react";
import AuthPage from "./pages/AuthPage";
import OverviewPage from "./pages/OverviewPage";
import ProjectsPage from "./pages/ProjectsPage";
import DashboardLayout from "./layouts/DashboardLayout";
import { getCurrentUser, logout } from "./services/auth";
import { VoiceListener } from "./components/VoiceRecorder";

function parseRoute(pathname) {
  const segments = pathname
    .split("/")
    .filter(Boolean)
    .map((segment) => decodeURIComponent(segment));
  if (segments[0] === "projects")
    return {
      page: "projects",
      projectId: segments[1] || null,
      environmentId: segments[2] === "environments" ? segments[3] || null : null,
      monitorId: segments[4] === "monitors" ? segments[5] || null : null,
    };
  return { page: "overview", projectId: null, environmentId: null, monitorId: null };
}

const pagePaths = { overview: "/", projects: "/projects" };

export default function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [route, setRoute] = useState(() => parseRoute(window.location.pathname));
  const [textResponse, setTextResponse] = useState("");
  const [sessionError, setSessionError] = useState("");

  useEffect(() => {
    const legacyPage = window.location.hash.slice(1);
    if (pagePaths[legacyPage]) {
      window.history.replaceState({}, "", pagePaths[legacyPage]);
      setRoute(parseRoute(pagePaths[legacyPage]));
    }
    const handlePopState = () => setRoute(parseRoute(window.location.pathname));
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  useEffect(() => {
    getCurrentUser()
      .then(setUser)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const navigate = (target) => {
    const path = pagePaths[target] || target;
    window.history.pushState({}, "", path);
    setRoute(parseRoute(path));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const signOut = async () => {
    setSessionError("");
    try {
      await logout();
      setUser(null);
    } catch (error) {
      setSessionError(error.message || "Sign-out failed. Please try again.");
    }
  };

  if (loading) return <main className="loading">Loading Watchtower…</main>;
  if (!user) return <AuthPage onLogin={setUser} />;

  return (
    <DashboardLayout>
      <div className={`holo-app-shell${route.page === "overview" ? "" : " holo-app-shell--panel-open"}`}>
        <OverviewPage user={user} onNavigate={navigate} onLogout={signOut} sessionError={sessionError} textResponse={textResponse} />
        {route.page === "projects" && (
          <section className="holo-route-panel holo-hud-panel" aria-label="Project control panel">
            <button className="holo-route-panel__close" type="button" onClick={() => navigate("overview")}>
              RETURN TO CORE ×
            </button>
            <ProjectsPage projectId={route.projectId} environmentId={route.environmentId} monitorId={route.monitorId} onNavigate={navigate} />
          </section>
        )}
      </div>
      <VoiceListener setTextResponse={setTextResponse} />
    </DashboardLayout>
  );
}
