import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { StarRating } from "../../components/ui/StarRating";
import { useToast } from "../../components/ui/ToastContext";
import { useAuth } from "../../context/AuthContext";
import { makePosterFallbackSvg } from "../../data/curatedCatalog";
import { backend, subscribeRealtime } from "../../services/backend";
import { makeAvatarSvg } from "../../services/sandboxSeed";
import type {
  ActivityComment,
  ActivityEvent,
  ActivityReaction,
  ReactionEmoji,
  UserProfile,
} from "../../types/models";

const REACTION_EMOJIS: ReactionEmoji[] = ["🔥", "❤️", "🤯", "😂"];

export function ActivityFeed() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [events, setEvents] = useState<ActivityEvent[]>([]);
  const [reactions, setReactions] = useState<ActivityReaction[]>([]);
  const [comments, setComments] = useState<ActivityComment[]>([]);
  const [profiles, setProfiles] = useState<Record<string, UserProfile>>({});

  const [commentText, setCommentText] = useState<Record<string, string>>({});
  const [commentSpoilers, setCommentSpoilers] = useState<Record<string, boolean>>({});
  const [replyingTo, setReplyingTo] = useState<Record<string, string | null>>({});
  const [revealedSpoilers, setRevealedSpoilers] = useState<Record<string, boolean>>({});

  const loadFeed = async () => {
    const [feed, allProfs] = await Promise.all([
      backend.getActivityFeed(user?.id || null),
      backend.listAllProfiles(),
    ]);
    setEvents(feed.events);
    setReactions(feed.reactions);
    setComments(feed.comments);
    const map: Record<string, UserProfile> = {};
    allProfs.forEach((p) => {
      map[p.id] = p;
    });
    setProfiles(map);
  };

  useEffect(() => {
    void loadFeed();
    return subscribeRealtime(() => {
      void loadFeed();
    });
  }, [user]);

  const handleReact = async (eventId: string, emoji: ReactionEmoji) => {
    if (!user) {
      showToast("Sign in to react to friends' activity!", "info");
      navigate("/auth");
      return;
    }
    await backend.toggleReaction(eventId, user.id, emoji);
    await loadFeed();
  };

  const handleCommentSubmit = async (e: React.FormEvent, eventId: string) => {
    e.preventDefault();
    if (!user) {
      showToast("Sign in to comment!", "info");
      navigate("/auth");
      return;
    }
    const text = (commentText[eventId] || "").trim();
    if (!text) return;

    await backend.addActivityComment({
      eventId,
      userId: user.id,
      parentCommentId: replyingTo[eventId] || null,
      body: text,
      hasSpoilers: Boolean(commentSpoilers[eventId]),
    });

    setCommentText((prev) => ({ ...prev, [eventId]: "" }));
    setCommentSpoilers((prev) => ({ ...prev, [eventId]: false }));
    setReplyingTo((prev) => ({ ...prev, [eventId]: null }));
    await loadFeed();
    showToast("Comment posted!");
  };

  return (
    <div style={{ display: "grid", gap: "18px" }}>
      {events.length === 0 ? (
        <div className="panel-card">
          <p style={{ color: "var(--mv-text-muted)" }}>
            No friend activity yet. Add friends or log your first title!
          </p>
        </div>
      ) : (
        events.map((ev) => {
          const author = profiles[ev.userId];
          const evReactions = reactions.filter((r) => r.eventId === ev.id);
          const evComments = comments.filter((c) => c.eventId === ev.id);
          const topComments = evComments.filter((c) => !c.parentCommentId);
          const mediaParts = ev.mediaKey ? ev.mediaKey.split(":") : [];

          return (
            <article key={ev.id} className="panel-card" style={{ marginBottom: 0 }}>
              <div style={{ display: "flex", gap: "16px", flexWrap: "wrap" }}>
                {ev.mediaKey && mediaParts.length === 2 && (
                  <img
                    src={
                      ev.posterUrl ||
                      makePosterFallbackSvg(ev.mediaTitle, ev.mediaType || "Movie")
                    }
                    alt={ev.mediaTitle}
                    style={{
                      width: "76px",
                      height: "112px",
                      objectFit: "cover",
                      borderRadius: "6px",
                      borderBottom: "2px solid var(--mv-accent)",
                      cursor: "pointer",
                      flexShrink: 0,
                    }}
                    onClick={() =>
                      navigate(
                        `/media/${encodeURIComponent(mediaParts[0])}/${encodeURIComponent(mediaParts[1])}`,
                      )
                    }
                  />
                )}

                <div style={{ flex: 1, minWidth: "240px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px", marginBottom: "6px" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                      <img
                        src={
                          author?.avatarUrl ||
                          makeAvatarSvg((author?.username || "U").slice(0, 2).toUpperCase(), "#ff4757")
                        }
                        alt={author?.username || "Friend"}
                        style={{ width: "32px", height: "32px", borderRadius: "50%" }}
                      />
                      <div>
                        <Link
                          to={author ? `/u/${author.username}` : "/"}
                          style={{ fontWeight: 700 }}
                        >
                          {author?.displayName || "Member"}{" "}
                          <span style={{ color: "var(--mv-text-muted)", fontWeight: 400 }}>
                            @{author?.username || "user"}
                          </span>
                        </Link>
                        <div style={{ fontSize: "11px", color: "var(--mv-text-muted)" }}>
                          {new Date(ev.createdAt).toLocaleDateString()} • {ev.mediaType || "Activity"}
                        </div>
                      </div>
                    </div>
                    {ev.rating !== null && <StarRating value={ev.rating} readOnly size={14} />}
                  </div>

                  {ev.mediaKey && mediaParts.length === 2 && (
                    <Link
                      to={`/media/${encodeURIComponent(mediaParts[0])}/${encodeURIComponent(mediaParts[1])}`}
                      style={{ fontWeight: 800, fontSize: "1.05rem", color: "var(--mv-accent)" }}
                    >
                      {ev.mediaTitle}
                    </Link>
                  )}

                  {ev.hasSpoilers && !revealedSpoilers[`event-${ev.id}`] ? (
                    <div
                      className="spoiler-box blurred"
                      style={{ marginTop: "6px" }}
                      onClick={() =>
                        setRevealedSpoilers((prev) => ({ ...prev, [`event-${ev.id}`]: true }))
                      }
                    >
                      <div className="spoiler-label">
                        <i className="fa-solid fa-eye-slash" /> Contains Spoilers — Click to reveal
                      </div>
                      <p className="spoiler-text" style={{ fontSize: "14px", lineHeight: 1.5 }}>
                        {ev.summary}
                      </p>
                    </div>
                  ) : (
                    <p style={{ marginTop: "6px", fontSize: "14px", lineHeight: 1.5 }}>{ev.summary}</p>
                  )}

                  {/* Emoji Reactions Bar */}
                  <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", marginTop: "12px" }}>
                    {REACTION_EMOJIS.map((emoji) => {
                      const count = evReactions.filter((r) => r.emoji === emoji).length;
                      const active = Boolean(
                        user && evReactions.some((r) => r.emoji === emoji && r.userId === user.id),
                      );
                      return (
                        <button
                          key={emoji}
                          type="button"
                          className={`reaction-pill ${active ? "active" : ""}`}
                          onClick={() => void handleReact(ev.id, emoji)}
                        >
                          <span>{emoji}</span>
                          {count > 0 && <span>{count}</span>}
                        </button>
                      );
                    })}
                  </div>

                  {/* Threaded Comments */}
                  <div style={{ marginTop: "14px", paddingTop: "12px", borderTop: "1px solid var(--mv-border)" }}>
                    {topComments.map((c) => {
                      const cAuthor = profiles[c.userId];
                      const replies = evComments.filter((r) => r.parentCommentId === c.id);
                      const revealed = Boolean(revealedSpoilers[c.id]);

                      return (
                        <div key={c.id} style={{ marginBottom: "10px" }}>
                          <div style={{ fontSize: "13px" }}>
                            <Link to={cAuthor ? `/u/${cAuthor.username}` : "/"} style={{ fontWeight: 700 }}>
                              @{cAuthor?.username || "friend"}
                            </Link>{" "}
                            {c.hasSpoilers && !revealed ? (
                              <span
                                className="spoiler-box blurred"
                                style={{ display: "inline-block", padding: "3px 8px", marginLeft: "4px" }}
                                onClick={() =>
                                  setRevealedSpoilers((prev) => ({ ...prev, [c.id]: true }))
                                }
                              >
                                <span className="spoiler-label" style={{ marginBottom: 0 }}>
                                  ⚠️ Spoiler (click to reveal){" "}
                                </span>
                                <span className="spoiler-text">{c.body}</span>
                              </span>
                            ) : (
                              <span>{c.body}</span>
                            )}
                            <button
                              type="button"
                              className="btn-ghost"
                              style={{ padding: "2px 6px", fontSize: "11px", marginLeft: "8px", border: "none" }}
                              onClick={() =>
                                setReplyingTo((prev) => ({
                                  ...prev,
                                  [ev.id]: prev[ev.id] === c.id ? null : c.id,
                                }))
                              }
                            >
                              Reply
                            </button>
                          </div>

                          {replies.map((rep) => {
                            const rAuthor = profiles[rep.userId];
                            const repRevealed = Boolean(revealedSpoilers[rep.id]);
                            return (
                              <div
                                key={rep.id}
                                style={{
                                  marginLeft: "20px",
                                  marginTop: "6px",
                                  paddingLeft: "10px",
                                  borderLeft: "2px solid var(--mv-border-strong)",
                                  fontSize: "12.5px",
                                }}
                              >
                                <Link to={rAuthor ? `/u/${rAuthor.username}` : "/"} style={{ fontWeight: 700 }}>
                                  @{rAuthor?.username || "friend"}
                                </Link>{" "}
                                {rep.hasSpoilers && !repRevealed ? (
                                  <span
                                    className="spoiler-box blurred"
                                    style={{ display: "inline-block", padding: "3px 8px", marginLeft: "4px" }}
                                    onClick={() =>
                                      setRevealedSpoilers((prev) => ({ ...prev, [rep.id]: true }))
                                    }
                                  >
                                    <span className="spoiler-label" style={{ marginBottom: 0 }}>
                                      ⚠️ Spoiler (click to reveal){" "}
                                    </span>
                                    <span className="spoiler-text">{rep.body}</span>
                                  </span>
                                ) : (
                                  <span>{rep.body}</span>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      );
                    })}

                    <form
                      onSubmit={(e) => void handleCommentSubmit(e, ev.id)}
                      style={{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center", marginTop: "8px" }}
                    >
                      <input
                        type="text"
                        className="mv-input"
                        style={{ flex: 1, minWidth: "180px", height: "36px" }}
                        placeholder={
                          replyingTo[ev.id]
                            ? "Write a threaded reply..."
                            : "Add a comment..."
                        }
                        value={commentText[ev.id] || ""}
                        onChange={(e) =>
                          setCommentText((prev) => ({ ...prev, [ev.id]: e.target.value }))
                        }
                      />
                      <label style={{ display: "inline-flex", alignItems: "center", gap: "5px", fontSize: "12px", cursor: "pointer" }}>
                        <input
                          type="checkbox"
                          checked={Boolean(commentSpoilers[ev.id])}
                          onChange={(e) =>
                            setCommentSpoilers((prev) => ({
                              ...prev,
                              [ev.id]: e.target.checked,
                            }))
                          }
                        />
                        Spoiler
                      </label>
                      <button type="submit" className="btn-secondary" style={{ height: "36px" }}>
                        Post
                      </button>
                    </form>
                  </div>
                </div>
              </div>
            </article>
          );
        })
      )}
    </div>
  );
}
