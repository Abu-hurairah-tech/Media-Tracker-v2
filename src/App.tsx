import { useTheme } from "./components/ui/ThemeContext";
import { useToast } from "./components/ui/ToastContext";

export default function App() {
  const { theme, toggleTheme } = useTheme();
  const { showToast } = useToast();

  return (
    <div>
      <nav className="navbar">
        <div className="nav-logo">
          <h2>MediaVault</h2>
          <span className="nav-logo-v2">v2</span>
        </div>
        <div className="nav-actions">
          <button
            type="button"
            className="export-backup-btn"
            onClick={() => showToast("MediaVault v2 Design System Ready!")}
          >
            <i className="fa-solid fa-sparkles" />
            <span>Foundation Ready</span>
          </button>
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
      <main className="container">
        <section className="panel-card">
          <h3>MediaVault v2 Foundation</h3>
          <p style={{ color: "var(--mv-text-muted)", marginTop: "8px" }}>
            Design tokens, light/dark themes, modals, skeleton loaders, half-star rating widget,
            and glassmorphic toast notifications initialized.
          </p>
        </section>
      </main>
    </div>
  );
}
