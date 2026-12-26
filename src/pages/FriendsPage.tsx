import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useToast } from "../components/ui/ToastContext";
import { useAuth } from "../context/AuthContext";
import { makePosterFallbackSvg } from "../data/curatedCatalog";
import { ActivityFeed } from "../features/social/ActivityFeed";
import { backend, subscribeRealtime } from "../services/backend";
import { makeAvatarSvg } from "../services/sandboxSeed";
import type {
  DirectRecommendation,
  Friendship,
  UserProfile,
} from "../types/models";

export function FriendsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialTab =
    searchParams.get("tab") === "inbox"
      ? "inbox"
      : searchParams.get("tab") === "feed"
        ? "feed"
        : "friends";
  const [tab, setTab] = useState<"friends" | "inbox" | "feed">(initialTab);
  const [query, setQuery] = useState("");
  const [profiles, setProfiles] = useState<UserProfile[]>([]);
  const [friendships, setFriendships] = useState<Friendship[]>([]);
  const [recs, setRecs] = useState<DirectRecommendation[]>([]);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  const inviteParam = searchParams.get("invite") || "";

  const load = async () => {
    const allProfs = await backend.listAllProfiles();
    setProfiles(allProfs);
    if (user) {
      const [fships, myRecs] = await Promise.all([
        backend.getFriendshipsForUser(user.id),
        backend.getRecommendationsForUser(user.id),
      ]);
      setFriendships(fships);
      setRecs(myRecs);
    }
  };

  useEffect(() => {
    const t = searchParams.get("tab");
    if (t === "inbox") setTab("inbox");
    else if (t === "feed") setTab("feed");
    else setTab("friends");
  }, [searchParams]);

  useEffect(() => {
    void load();
    return subscribeRealtime(() => {
      void load();
    });
  }, [user]);

  const profileById: Record<string, UserProfile> = {};
  profiles.forEach((p) => {
    profileById[p.id] = p;
  });

  const acceptedFriendIds = new Set<string>();
  const pendingIncoming: Friendship[] = [];
  const pendingOutgoingIds = new Set<string>();

  if (user) {
    friendships.forEach((f) => {
      if (f.status === "accepted") {
        acceptedFriendIds.add(f.requesterId === user.id ? f.addresseeId : f.requesterId);
      } else if (f.status === "pending") {
        if (f.addresseeId === user.id) pendingIncoming.push(f);
        else pendingOutgoingIds.add(f.addresseeId);
      }
    });
  }

  const friendsList = profiles.filter((p) => acceptedFriendIds.has(p.id));
  const discoverUsers = profiles.filter(
    (p) =>
      p.id !== user?.id &&
      !acceptedFriendIds.has(p.id) &&
      (query.trim() === "" ||
        p.username.toLowerCase().includes(query.trim().toLowerCase().replace(/^@/, "")) ||
        p.displayName.toLowerCase().includes(query.trim().toLowerCase())),
  );

  const inboxRecs = recs.filter((r) => r.recipientId === user?.id);
  const pendingInboxCount = inboxRecs.filter((r) => r.status === "pending").length;

  const inviteTarget = inviteParam
    ? profiles.find(
        (p) =>
          p.username.toLowerCase() === inviteParam.toLowerCase() ||
          p.inviteCode.toLowerCase() === inviteParam.toLowerCase(),
      )
    : null;

  const inviteLink = user
    ? `${window.location.origin}/friends?invite=${encodeURIComponent(user.username)}`
    : "";

  return (
    <main className="container">
      {inviteTarget && user && inviteTarget.id !== user.id && !acceptedFriendIds.has(inviteTarget.id) && (
        <div className="migration-banner">
          <div>
            <strong>@{inviteTarget.username} invited you to connect on MediaVault!</strong>
            <div style={{ fontSize: "13px", color: "var(--mv-text-muted)" }}>
              Send a friend request to unlock Taste Match % & shared watchlists.
            </div>
          </div>
          <button
            type="button"
            className="btn-primary"
            onClick={async () => {
              await backend.sendFriendRequest(user.id, inviteTarget.id);
              await load();
              showToast(`Friend request sent to @${inviteTarget.username}!`);
            }}
          >
            Connect with @{inviteTarget.username}
          </button>
        </div>
      )}

      <div className="tab-bar">
        <button
          type="button"
          className={`tab-btn ${tab === "friends" ? "active" : ""}`}
          onClick={() => {
            setTab("friends");
            setSearchParams({});
          }}
        >
          <i className="fa-solid fa-users" /> Friends ({friendsList.length})
        </button>
        <button
          type="button"
          className={`tab-btn ${tab === "inbox" ? "active" : ""}`}
          onClick={() => {
            setTab("inbox");
            setSearchParams({ tab: "inbox" });
          }}
        >
          <i className="fa-solid fa-inbox" /> Recommendations Inbox{" "}
          {pendingInboxCount > 0 ? `(${pendingInboxCount})` : ""}
        </button>
        <button
          type="button"
          className={`tab-btn ${tab === "feed" ? "active" : ""}`}
          onClick={() => {
            setTab("feed");
            setSearchParams({ tab: "feed" });
          }}
        >
          <i className="fa-solid fa-bolt" /> Live Friend Feed
        </button>
      </div>

      {!user && tab !== "feed" ? (
        <section className="panel-card" style={{ textAlign: "center", padding: "32px" }}>
          <h3>Sign in to connect with friends</h3>
          <p style={{ color: "var(--mv-text-muted)", margin: "8px 0 16px" }}>
            Add friends by @username, share invite links, and receive title suggestions.
          </p>
          <button type="button" className="btn-primary" onClick={() => navigate("/auth")}>
            Sign In / Create Account
          </button>
        </section>
      ) : tab === "feed" ? (
        <ActivityFeed />
      ) : tab === "inbox" ? (
        <div style={{ display: "grid", gap: "14px" }}>
          {inboxRecs.length === 0 ? (
            <div className="panel-card">
              <p style={{ color: "var(--mv-text-muted)" }}>
                No title recommendations in your inbox yet.
              </p>
            </div>
          ) : (
            inboxRecs.map((rec) => {
              const sender = profileById[rec.senderId];
              const extId = rec.mediaKey.split(":")[1] || rec.mediaKey;
              return (
                <div
                  key={rec.id}
                  className="panel-card"
                  style={{ marginBottom: 0, display: "flex", gap: "16px", flexWrap: "wrap" }}
                >
                  <img
                    src={rec.posterUrl || makePosterFallbackSvg(rec.mediaTitle, rec.mediaType)}
                    alt={rec.mediaTitle}
                    style={{
                      width: "76px",
                      height: "112px",
                      objectFit: "cover",
                      borderRadius: "6px",
                      cursor: "pointer",
                    }}
                    onClick={() =>
                      navigate(`/media/${encodeURIComponent(rec.mediaType)}/${encodeURIComponent(extId)}`)
                    }
                  />
                  <div style={{ flex: 1, minWidth: "240px", display: "grid", gap: "8px" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "8px" }}>
                      <div>
                        <span style={{ fontSize: "12px", color: "var(--mv-accent)", fontWeight: 700 }}>
                          Suggested by @{sender?.username || "friend"}
                        </span>
                        <h3
                          style={{ cursor: "pointer" }}
                          onClick={() =>
                            navigate(
                              `/media/${encodeURIComponent(rec.mediaType)}/${encodeURIComponent(extId)}`,
                            )
                          }
                        >
                          {rec.mediaTitle} ({rec.mediaType})
                        </h3>
                      </div>
                      <span
                        className={`badge ${
                          rec.status === "watchlisted"
                            ? "badge-green"
                            : rec.status === "already_seen"
                              ? "badge-blue"
                              : "badge-yellow"
                        }`}
                      >
                        {rec.status.replace("_", " ")}
                      </span>
                    </div>

                    {rec.note && (
                      <p style={{ fontSize: "14px", fontStyle: "italic", color: "var(--mv-text-muted)" }}>
                        &ldquo;{rec.note}&rdquo;
                      </p>
                    )}
                    {rec.replyText && (
                      <p style={{ fontSize: "13px", color: "var(--mv-green)" }}>
                        Your reply: {rec.replyText}
                      </p>
                    )}

                    <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center" }}>
                      <button
                        type="button"
                        className="btn-primary"
                        style={{ height: "34px", padding: "0 12px" }}
                        onClick={async () => {
                          if (!user) return;
                          await backend.respondRecommendation(
                            rec.id,
                            "watchlisted",
                            replyDrafts[rec.id] || "",
                            user.id,
                          );
                          await load();
                          showToast(`Added "${rec.mediaTitle}" to Watchlist!`);
                        }}
                      >
                        + Add to Watchlist
                      </button>
                      <button
                        type="button"
                        className="btn-secondary"
                        style={{ height: "34px", padding: "0 12px" }}
                        onClick={async () => {
                          if (!user) return;
                          await backend.respondRecommendation(
                            rec.id,
                            "already_seen",
                            replyDrafts[rec.id] || "",
                            user.id,
                          );
                          await load();
                          showToast("Marked as Already Seen!");
                        }}
                      >
                        Already Seen
                      </button>
                      <input
                        type="text"
                        className="mv-input"
                        style={{ height: "34px", flex: 1, minWidth: "160px" }}
                        placeholder="Write a reply..."
                        value={replyDrafts[rec.id] || ""}
                        onChange={(e) =>
                          setReplyDrafts((prev) => ({ ...prev, [rec.id]: e.target.value }))
                        }
                      />
                      <button
                        type="button"
                        className="btn-ghost"
                        onClick={async () => {
                          if (!user || !(replyDrafts[rec.id] || "").trim()) return;
                          await backend.respondRecommendation(
                            rec.id,
                            "replied",
                            replyDrafts[rec.id],
                            user.id,
                          );
                          setReplyDrafts((prev) => ({ ...prev, [rec.id]: "" }));
                          await load();
                          showToast("Reply sent!");
                        }}
                      >
                        Reply
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      ) : (
        <div style={{ display: "grid", gap: "22px" }}>
          {/* Shareable Invite Link */}
          {user && (
            <section className="panel-card" style={{ marginBottom: 0 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "12px" }}>
                <div>
                  <h3>Your Shareable Friend Invite Link</h3>
                  <p style={{ fontSize: "12px", color: "var(--mv-text-muted)", marginTop: "4px" }}>
                    {inviteLink}
                  </p>
                </div>
                <button
                  type="button"
                  className="export-backup-btn"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(inviteLink);
                      showToast("Invite link copied!");
                    } catch {
                      showToast("Invite link ready to share!", "info");
                    }
                  }}
                >
                  <i className="fa-solid fa-link" /> Copy Invite Link
                </button>
              </div>
            </section>
          )}

          {/* Pending Requests */}
          {pendingIncoming.length > 0 && (
            <section className="panel-card" style={{ marginBottom: 0, borderLeft: "4px solid var(--mv-yellow)" }}>
              <h3 style={{ marginBottom: "12px" }}>Incoming Friend Requests ({pendingIncoming.length})</h3>
              <div style={{ display: "grid", gap: "10px" }}>
                {pendingIncoming.map((req) => {
                  const sender = profileById[req.requesterId];
                  if (!sender) return null;
                  return (
                    <div
                      key={req.id}
                      style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px", flexWrap: "wrap" }}
                    >
                      <Link to={`/u/${sender.username}`} style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                        <img
                          src={sender.avatarUrl || makeAvatarSvg(sender.username.slice(0, 2).toUpperCase(), "#3498db")}
                          alt={sender.displayName}
                          style={{ width: "40px", height: "40px", borderRadius: "50%" }}
                        />
                        <div>
                          <strong>{sender.displayName}</strong>
                          <div style={{ fontSize: "12px", color: "var(--mv-text-muted)" }}>
                            @{sender.username}
                          </div>
                        </div>
                      </Link>
                      <div style={{ display: "flex", gap: "8px" }}>
                        <button
                          type="button"
                          className="btn-primary"
                          style={{ height: "34px", padding: "0 14px" }}
                          onClick={async () => {
                            if (!user) return;
                            await backend.respondFriendRequest(req.id, "accepted", user.id);
                            await load();
                            showToast(`You and @${sender.username} are now friends!`);
                          }}
                        >
                          Accept
                        </button>
                        <button
                          type="button"
                          className="btn-ghost"
                          onClick={async () => {
                            if (!user) return;
                            await backend.respondFriendRequest(req.id, "declined", user.id);
                            await load();
                          }}
                        >
                          Decline
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Friends Roster */}
          <section className="panel-card" style={{ marginBottom: 0 }}>
            <h3 style={{ marginBottom: "14px" }}>Your Friends ({friendsList.length})</h3>
            {friendsList.length === 0 ? (
              <p style={{ color: "var(--mv-text-muted)", fontSize: "13px" }}>
                Add friends below to compare Taste Match % and share collaborative lists.
              </p>
            ) : (
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))", gap: "12px" }}>
                {friendsList.map((f) => (
                  <Link
                    key={f.id}
                    to={`/u/${f.username}`}
                    className="stat-card"
                    style={{ textAlign: "left", display: "flex", alignItems: "center", gap: "12px" }}
                  >
                    <img
                      src={f.avatarUrl || makeAvatarSvg(f.username.slice(0, 2).toUpperCase(), "#ff4757")}
                      alt={f.displayName}
                      style={{ width: "46px", height: "46px", borderRadius: "50%" }}
                    />
                    <div>
                      <div style={{ fontWeight: 700 }}>{f.displayName}</div>
                      <div style={{ fontSize: "12px", color: "var(--mv-text-muted)" }}>
                        @{f.username} • View Taste Match
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </section>

          {/* Search & Add Friends */}
          <section className="panel-card" style={{ marginBottom: 0 }}>
            <h3 style={{ marginBottom: "12px" }}>Find Friends by @username</h3>
            <input
              type="text"
              className="mv-input"
              style={{ width: "100%", marginBottom: "14px" }}
              placeholder="Search @username or name..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <div style={{ display: "grid", gap: "10px" }}>
              {discoverUsers.map((u) => {
                const pending = pendingOutgoingIds.has(u.id);
                return (
                  <div
                    key={u.id}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      padding: "10px 12px",
                      borderRadius: "8px",
                      background: "var(--mv-surface-elevated)",
                      border: "1px solid var(--mv-border)",
                      gap: "10px",
                      flexWrap: "wrap",
                    }}
                  >
                    <Link to={`/u/${u.username}`} style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                      <img
                        src={u.avatarUrl || makeAvatarSvg(u.username.slice(0, 2).toUpperCase(), "#3498db")}
                        alt={u.displayName}
                        style={{ width: "38px", height: "38px", borderRadius: "50%" }}
                      />
                      <div>
                        <strong>{u.displayName}</strong>
                        <div style={{ fontSize: "12px", color: "var(--mv-text-muted)" }}>
                          @{u.username} • {u.privacyLevel === "friends_only" ? "Friends-Only" : "Public"}
                        </div>
                      </div>
                    </Link>

                    {pending ? (
                      <span className="badge badge-yellow">Request Sent</span>
                    ) : (
                      <button
                        type="button"
                        className="btn-secondary"
                        style={{ height: "34px" }}
                        onClick={async () => {
                          if (!user) return;
                          await backend.sendFriendRequest(user.id, u.id);
                          await load();
                          showToast(`Friend request sent to @${u.username}!`);
                        }}
                      >
                        <i className="fa-solid fa-user-plus" /> Add Friend
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}
    </main>
  );
}
