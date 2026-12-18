import React from "react";
import { Link, NavLink } from "react-router-dom";
import { useTheme } from "./ui/ThemeContext";
import { useAuth } from "../context/AuthContext";
import { NavbarSearch } from "./NavbarSearch";

interface NavbarProps {
  onOpenMigration: () => void;
  onOpenSettings: () => void;
  notificationSlot?: React.ReactNode;
}

export function Navbar({
  onOpenMigration,
  onOpenSettings,
  notificationSlot,
}: NavbarProps) {
  const { theme, toggleTheme } = useTheme();
  const { user, signOut } = useAuth();

  return (
    <nav className="navbar">
      <Link to="/" className="nav-logo">
        <h2>MediaVault</h2>
        <span className="nav-logo-v2">v2</span>
      </Link>

      <ul className="nav-links">
        <li>
          <NavLink to="/" end className={({ isActive }) => (isActive ? "active" : "")}>
            Discover
          </NavLink>
        </li>
        <li>
          <NavLink to="/vault" className={({ isActive }) => (isActive ? "active" : "")}>
            My Vault
          </NavLink>
        </li>
        <li>
          <NavLink to="/friends" className={({ isActive }) => (isActive ? "active" : "")}>
            Friends
          </NavLink>
        </li>
        <li>
          <NavLink to="/lists" className={({ isActive }) => (isActive ? "active" : "")}>
            Lists
          </NavLink>
        </li>
        <li>
          <NavLink to="/picker" className={({ isActive }) => (isActive ? "active" : "")}>
            Watch Picker
          </NavLink>
        </li>
      </ul>

      <div className="nav-actions">
        <NavbarSearch />

        <button
          type="button"
          id="open-migration-btn"
          className="export-backup-btn"
          onClick={onOpenMigration}
          title="Import v1 localStorage or media-backup.json"
        >
          <i className="fa-solid fa-file-import" />
          <span>Import Backup</span>
        </button>

        {notificationSlot}

        <button
          type="button"
          id="theme-toggle"
          className="theme-btn"
          title="Toggle Theme"
          onClick={toggleTheme}
        >
          <i className={theme === "light" ? "fa-solid fa-moon" : "fa-solid fa-sun"} />
        </button>

        {user ? (
          <>
            <button
              type="button"
              className="btn-secondary"
              style={{ height: "34px", padding: "0 12px" }}
              onClick={onOpenSettings}
              title="Profile & Privacy Settings"
            >
              @{user.username}
            </button>
            <button
              type="button"
              className="btn-ghost"
              style={{ padding: "6px 10px" }}
              onClick={() => void signOut()}
            >
              Sign Out
            </button>
          </>
        ) : (
          <Link to="/auth" className="btn-primary" style={{ height: "34px", padding: "0 14px" }}>
            Sign In
          </Link>
        )}
      </div>
    </nav>
  );
}
