import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { backend, subscribeRealtime } from "../services/backend";
import type { AppNotification } from "../types/models";

export function NotificationBell() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const wrapRef = useRef<HTMLDivElement>(null);

  const [open, setOpen] = useState(false);
  const [notifs, setNotifs] = useState<AppNotification[]>([]);

  const load = async () => {
    if (!user) {
      setNotifs([]);
      return;
    }
    const items = await backend.getNotifications(user.id);
    setNotifs(items);
  };

  useEffect(() => {
    void load();
    return subscribeRealtime(() => {
      void load();
    });
  }, [user]);

  useEffect(() => {
    const outside = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", outside);
    return () => document.removeEventListener("mousedown", outside);
  }, []);

  if (!user) return null;

  const unreadCount = notifs.filter((n) => !n.isRead).length;

  return (
    <div ref={wrapRef} style={{ position: "relative" }}>
      <button
        type="button"
        id="notification-bell-btn"
        className="icon-pill-btn"
        aria-label="Notifications"
        title="Notifications"
        onClick={() => setOpen((prev) => !prev)}
      >
        <i className="fa-solid fa-bell" />
        {unreadCount > 0 && <span className="notif-badge">{unreadCount}</span>}
      </button>

      {open && (
        <div className="notif-dropdown">
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              paddingBottom: "8px",
              marginBottom: "8px",
              borderBottom: "1px solid var(--mv-border)",
            }}
          >
            <strong style={{ fontSize: "14px" }}>Notifications</strong>
            {unreadCount > 0 && (
              <button
                type="button"
                className="btn-ghost"
                style={{ fontSize: "11px", padding: "3px 8px" }}
                onClick={async () => {
                  await backend.markAllNotificationsRead(user.id);
                  await load();
                }}
              >
                Mark all read
              </button>
            )}
          </div>

          {notifs.length === 0 ? (
            <p style={{ fontSize: "13px", color: "var(--mv-text-muted)", padding: "10px 0" }}>
              You&apos;re all caught up!
            </p>
          ) : (
            <div style={{ display: "grid", gap: "8px" }}>
              {notifs.map((n) => (
                <div
                  key={n.id}
                  onClick={async () => {
                    await backend.markNotificationRead(n.id);
                    setOpen(false);
                    await load();
                    navigate(n.link || "/");
                  }}
                  style={{
                    padding: "9px 10px",
                    borderRadius: "8px",
                    cursor: "pointer",
                    background: n.isRead
                      ? "transparent"
                      : "rgba(255, 71, 87, 0.1)",
                    border: "1px solid var(--mv-border)",
                  }}
                >
                  <div style={{ fontSize: "13px", fontWeight: n.isRead ? 500 : 700 }}>
                    {n.title}
                  </div>
                  {n.body && (
                    <div style={{ fontSize: "12px", color: "var(--mv-text-muted)", marginTop: "2px" }}>
                      {n.body}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
