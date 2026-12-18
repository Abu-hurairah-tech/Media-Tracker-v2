import { useState } from "react";
import { Link, Route, Routes } from "react-router-dom";
import { useTheme } from "./components/ui/ThemeContext";
import { useAuth } from "./context/AuthContext";
import { AuthPage } from "./pages/AuthPage";
import { ProfileSettingsModal } from "./components/ProfileSettingsModal";

export default function App() {
  const { theme, toggleTheme } = useTheme();
  const { user, signOut } = useAuth();
  const [settingsOpen, setSettingsOpen] = useState(false);

  return (
    <div>
      <nav className="navbar">
        <Link to="/" className="nav-logo">
          <h2>MediaVault</h2>
          <span className="nav-logo-v2">v2</span>
        </Link>
        <div className="nav-actions">
          {user ? (
            <>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setSettingsOpen(true)}
              >
                @{user.username}
              </button>
              <button type="button" className="btn-ghost" onClick={() => void signOut()}>
                Sign Out
              </button>
            </>
          ) : (
            <Link to="/auth" className="btn-primary">
              Sign In
            </Link>
          )}
          <button
            type="button"
            id="theme-toggle"
            className="theme-btn"
            title="Toggle Theme"
            onClick={toggleTheme}
          >
            <i className={theme === "light" ? "fa-solid fa-moon" : "fa-solid fa-sun"} />
          </button>
        </div>
      </nav>

      <Routes>
        <Route path="/auth" element={<AuthPage />} />
        <Route
          path="*"
          element={
            <main className="container">
              <section className="panel-card">
                <h3>Supabase Auth, RLS Schema & User Profiles Ready</h3>
                <p style={{ color: "var(--mv-text-muted)", marginTop: "8px" }}>
                  {user
                    ? `Signed in as ${user.displayName} (@${user.username}) • Privacy: ${user.privacyLevel}`
                    : "Sign in or create an account to test sessions, profiles, and privacy settings."}
                </p>
              </section>
            </main>
          }
        />
      </Routes>

      <ProfileSettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </div>
  );
}
