import React, { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { MediaCard } from "../components/MediaCard";
import { HorizontalCarousel } from "../components/ui/HorizontalCarousel";
import { Modal } from "../components/ui/Modal";
import { SkeletonGrid } from "../components/ui/SkeletonCard";
import { StarRating } from "../components/ui/StarRating";
import { useToast } from "../components/ui/ToastContext";
import { useAuth } from "../context/AuthContext";
import { makePosterFallbackSvg } from "../data/curatedCatalog";
import { backend, formatISODateToday } from "../services/backend";
import { mediaApi, normalizeMediaType } from "../services/mediaApi";
import { makeAvatarSvg } from "../services/sandboxSeed";
import type {
  CustomList,
  DiaryReview,
  FriendMediaActivity,
  LibraryEntry,
  MediaItem,
  MediaStatus,
  UserProfile,
} from "../types/models";
import { toLightweightMediaRef } from "../types/models";

export function MediaDetailPage() {
  const { mediaType: rawType, externalId } = useParams();
  const mediaType = normalizeMediaType(decodeURIComponent(rawType || "Movie"));
  const decodedId = decodeURIComponent(externalId || "");
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [item, setItem] = useState<MediaItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [userEntry, setUserEntry] = useState<LibraryEntry | null>(null);
  const [friendsActivity, setFriendsActivity] = useState<FriendMediaActivity[]>([]);
  const [reviews, setReviews] = useState<DiaryReview[]>([]);
  const [profilesById, setProfilesById] = useState<Record<string, UserProfile>>({});
  const [friendIds, setFriendIds] = useState<Set<string>>(new Set());
  const [userLists, setUserLists] = useState<CustomList[]>([]);
  const [showTrailer, setShowTrailer] = useState(false);

  // Modals
  const [reviewModalOpen, setReviewModalOpen] = useState(false);
  const [reviewRating, setReviewRating] = useState(4.5);
  const [reviewDate, setReviewDate] = useState(formatISODateToday());
  const [reviewText, setReviewText] = useState("");
  const [reviewSpoilers, setReviewSpoilers] = useState(false);
  const [rewatchCount, setRewatchCount] = useState(0);
  const [revealedSpoilers, setRevealedSpoilers] = useState<Record<string, boolean>>({});

  const [listModalOpen, setListModalOpen] = useState(false);
  const [suggestModalOpen, setSuggestModalOpen] = useState(false);
  const [suggestRecipients, setSuggestRecipients] = useState<string[]>([]);
  const [suggestNote, setSuggestNote] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setShowTrailer(false);

    async function load() {
      let titleHint: string | undefined;
      if (decodedId.startsWith("legacy-")) {
        const cachedRef = await backend.getCachedMedia(`${mediaType}:${decodedId}`);
        titleHint = cachedRef?.title;
      }

      const detail = await mediaApi.getMediaDetails(mediaType, decodedId, titleHint);
      if (!active) return;
      setItem(detail);

      if (detail) {
        const [revs, allProfiles, fActivity] = await Promise.all([
          backend.getReviewsForMedia(detail.mediaKey),
          backend.listAllProfiles(),
          backend.getFriendsActivityForMedia(detail.mediaKey, user?.id || null),
        ]);
        if (!active) return;
        setReviews(revs);
        setFriendsActivity(fActivity);
        const profMap: Record<string, UserProfile> = {};
        allProfiles.forEach((p) => {
          profMap[p.id] = p;
        });
        setProfilesById(profMap);

        if (user) {
          const [lib, friendships, lists] = await Promise.all([
            backend.getUserLibrary(user.id),
            backend.getFriendshipsForUser(user.id),
            backend.getLists(),
          ]);
          if (!active) return;
          setUserEntry(lib.find((e) => e.mediaKey === detail.mediaKey) || null);
          const fSet = new Set<string>();
          friendships
            .filter((f) => f.status === "accepted")
            .forEach((f) => {
              fSet.add(f.requesterId === user.id ? f.addresseeId : f.requesterId);
            });
          setFriendIds(fSet);
          setUserLists(
            lists.filter(
              (l) =>
                l.ownerId === user.id ||
                (l.isCollaborative && l.collaboratorIds.includes(user.id)),
            ),
          );
        }
      }
      setLoading(false);
    }

    void load();
    return () => {
      active = false;
    };
  }, [mediaType, decodedId, user]);

  if (loading) {
    return (
      <main className="container">
        <SkeletonGrid count={3} />
      </main>
    );
  }

  if (!item) {
    return (
      <main className="container">
        <section className="panel-card">
          <h3>Media title not found</h3>
          <button type="button" className="btn-secondary" style={{ marginTop: "12px" }} onClick={() => navigate("/")}>
            Back to Discover
          </button>
        </section>
      </main>
    );
  }

  const requireUser = (): boolean => {
    if (!user) {
      showToast("Please sign in to log, rate, or share with friends.", "info");
      navigate("/auth");
      return false;
    }
    return true;
  };

  const handleStatusUpdate = async (status: MediaStatus) => {
    if (!requireUser() || !user) return;
    const saved = await backend.upsertLibraryEntry(user.id, {
      mediaKey: item.mediaKey,
      title: item.title,
      mediaType: item.mediaType,
      status,
      imgUrl: item.posterUrl,
      releaseYear: item.releaseYear,
      genres: item.genres,
    });
    setUserEntry(saved);
    showToast(`Marked as ${status}!`);
  };

  const handleToggleLike = async () => {
    if (!requireUser() || !user) return;
    const nextLiked = !(userEntry?.liked ?? false);
    const saved = await backend.upsertLibraryEntry(user.id, {
      mediaKey: item.mediaKey,
      title: item.title,
      mediaType: item.mediaType,
      status: userEntry?.status || "Completed",
      liked: nextLiked,
      imgUrl: item.posterUrl,
      releaseYear: item.releaseYear,
      genres: item.genres,
    });
    setUserEntry(saved);
    showToast(nextLiked ? "Added to Liked Media ❤️" : "Removed from Liked Media");
  };

  const handleRate = async (rating: number) => {
    if (!requireUser() || !user) return;
    const saved = await backend.upsertLibraryEntry(user.id, {
      mediaKey: item.mediaKey,
      title: item.title,
      mediaType: item.mediaType,
      status: userEntry?.status || "Completed",
      rating: rating === 0 ? null : rating,
      imgUrl: item.posterUrl,
      releaseYear: item.releaseYear,
      genres: item.genres,
    });
    setUserEntry(saved);
    showToast(rating > 0 ? `Rated ${rating.toFixed(1)}★!` : "Rating cleared");
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requireUser() || !user) return;
    const created = await backend.addDiaryReview(user.id, {
      mediaKey: item.mediaKey,
      mediaTitle: item.title,
      mediaType: item.mediaType,
      posterUrl: item.posterUrl,
      releaseYear: item.releaseYear,
      rating: reviewRating > 0 ? reviewRating : null,
      reviewText: reviewText.trim(),
      hasSpoilers: reviewSpoilers,
      rewatchCount,
      loggedDate: reviewDate,
      genres: item.genres,
    });
    setReviews((prev) => [created, ...prev]);
    const updatedLib = await backend.getUserLibrary(user.id);
    setUserEntry(updatedLib.find((e2) => e2.mediaKey === item.mediaKey) || null);
    setReviewModalOpen(false);
    setReviewText("");
    showToast("Review logged to your Diary!");
  };

  const handleAddToList = async (listId: string) => {
    if (!user) return;
    await backend.addItemToList(listId, toLightweightMediaRef(item), user.id);
    setListModalOpen(false);
    showToast("Added to playlist!");
  };

  const handleSuggestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || suggestRecipients.length === 0) {
      showToast("Pick at least one friend first.", "error");
      return;
    }
    await backend.sendRecommendation({
      senderId: user.id,
      recipientIds: suggestRecipients,
      media: toLightweightMediaRef(item),
      note: suggestNote,
    });
    setSuggestModalOpen(false);
    setSuggestRecipients([]);
    setSuggestNote("");
    showToast("Suggestion delivered to friends' Inbox!");
  };

  const friendProfiles = Object.values(profilesById).filter(
    (p) => p.id !== user?.id && (friendIds.has(p.id) || p.privacyLevel === "public"),
  );
  const similar = mediaApi.getSimilarMedia(item);

  return (
    <main className="container">
      {/* Cinematic Backdrop + Detail Hero */}
      <section className="detail-hero">
        <div className="detail-backdrop">
          <img
            src={item.backdropUrl || item.posterUrl || makePosterFallbackSvg(item.title, item.mediaType)}
            alt={item.title}
          />
          <div className="detail-backdrop-fade" />
        </div>

        <div className="detail-main-grid">
          <img
            src={item.posterUrl || makePosterFallbackSvg(item.title, item.mediaType)}
            alt={item.title}
            className="detail-poster"
          />

          <div style={{ display: "flex", flexDirection: "column", gap: "14px", paddingTop: "12px" }}>
            <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "10px" }}>
              <span className="badge badge-active">{item.mediaType}</span>
              {item.releaseYear && <span className="badge">{item.releaseYear}</span>}
              {item.runtimeOrMeta && <span className="badge">{item.runtimeOrMeta}</span>}
              {item.communityScore > 0 && (
                <span className="badge badge-yellow">★ {item.communityScore.toFixed(1)} Community</span>
              )}
            </div>

            <h1 style={{ fontSize: "clamp(1.7rem, 3vw, 2.4rem)", fontWeight: 800 }}>
              {item.title}
            </h1>

            <div className="card-badges-row">
              {item.genres.map((g) => (
                <span
                  key={g}
                  className="badge"
                  onClick={() => navigate(`/?genre=${encodeURIComponent(g)}`)}
                >
                  {g}
                </span>
              ))}
              {item.platforms.map((pl) => (
                <span key={pl} className="badge badge-blue">
                  {pl}
                </span>
              ))}
            </div>

            <p style={{ color: "var(--mv-text-muted)", lineHeight: 1.6 }}>{item.overview}</p>

            {/* Letterboxd Action Controls */}
            <div className="panel-card" style={{ marginBottom: 0, padding: "16px" }}>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "10px", alignItems: "center", marginBottom: "14px" }}>
                <button
                  type="button"
                  className={userEntry?.liked ? "btn-primary" : "btn-secondary"}
                  onClick={() => void handleToggleLike()}
                >
                  <i className={userEntry?.liked ? "fa-solid fa-heart" : "fa-regular fa-heart"} />
                  {userEntry?.liked ? "Liked" : "Like"}
                </button>

                {(["Plan to Watch", "Watching", "Completed"] as MediaStatus[]).map((st) => (
                  <button
                    key={st}
                    type="button"
                    className={userEntry?.status === st ? "btn-primary" : "btn-secondary"}
                    onClick={() => void handleStatusUpdate(st)}
                  >
                    {st === "Plan to Watch"
                      ? "Watchlist"
                      : st === "Watching"
                        ? item.mediaType === "Game"
                          ? "Playing"
                          : "Watching"
                        : item.mediaType === "Game"
                          ? "Played"
                          : "Watched"}
                  </button>
                ))}

                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => {
                    if (!requireUser()) return;
                    setReviewRating(userEntry?.rating || 4.5);
                    setReviewModalOpen(true);
                  }}
                >
                  <i className="fa-solid fa-pen-to-square" /> Log / Review
                </button>

                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => {
                    if (!requireUser()) return;
                    setListModalOpen(true);
                  }}
                >
                  <i className="fa-solid fa-list" /> Add to List
                </button>

                <button
                  type="button"
                  className="export-backup-btn"
                  onClick={() => {
                    if (!requireUser()) return;
                    setSuggestModalOpen(true);
                  }}
                >
                  <i className="fa-solid fa-paper-plane" /> Suggest to Friend
                </button>

                {item.youtubeTrailerKey && (
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => setShowTrailer((prev) => !prev)}
                  >
                    <i className="fa-brands fa-youtube" style={{ color: "#ff4757" }} />{" "}
                    {showTrailer ? "Hide Trailer" : "Play Trailer"}
                  </button>
                )}
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
                <span style={{ fontSize: "13px", fontWeight: 700 }}>Your Rating:</span>
                <StarRating
                  value={userEntry?.rating || 0}
                  onChange={(r) => void handleRate(r)}
                />
                {userEntry && (
                  <span style={{ fontSize: "12px", color: "var(--mv-text-muted)", marginLeft: "auto" }}>
                    In your Vault • {userEntry.status} (Added {userEntry.dateAdded})
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Embedded YouTube Trailer */}
      {showTrailer && item.youtubeTrailerKey && (
        <section className="panel-card">
          <div className="shelf-header">
            <h2 className="shelf-title">Official Trailer</h2>
          </div>
          <div className="yt-iframe-wrap">
            <iframe
              src={`https://www.youtube.com/embed/${item.youtubeTrailerKey}`}
              title={`${item.title} Trailer`}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          </div>
        </section>
      )}

      {/* Scrollable Cast & Crew / Developers */}
      {item.castCrew.length > 0 && (
        <div style={{ marginBottom: "28px" }}>
          <HorizontalCarousel title="Cast, Voice Actors & Creators">
            {item.castCrew.map((person) => (
              <div
                key={`${person.personId}-${person.role}`}
                className="cast-card"
                onClick={() =>
                  navigate(`/person/${encodeURIComponent(person.personId)}`)
                }
              >
                <img
                  src={
                    person.photoUrl ||
                    makeAvatarSvg(person.name.slice(0, 2).toUpperCase(), "#3498db")
                  }
                  alt={person.name}
                />
                <div className="cast-card-body">
                  <div className="cast-card-name">{person.name}</div>
                  <div className="cast-card-role">{person.role}</div>
                </div>
              </div>
            ))}
          </HorizontalCarousel>
        </div>
      )}

      {/* Friends' Status & Ratings Overlay on This Title */}
      {friendsActivity.length > 0 && (
        <section className="panel-card">
          <div className="shelf-header" style={{ marginBottom: "14px" }}>
            <h2 className="shelf-title">
              Friends on {item.title} ({friendsActivity.length})
            </h2>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "12px" }}>
            {friendsActivity.map((fa) => (
              <Link
                key={fa.user.id}
                to={`/u/${fa.user.username}`}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "10px",
                  padding: "10px 14px",
                  borderRadius: "10px",
                  background: "var(--mv-surface-elevated)",
                  border: "1px solid var(--mv-border)",
                  minWidth: "210px",
                }}
              >
                <img
                  src={
                    fa.user.avatarUrl ||
                    makeAvatarSvg(fa.user.username.slice(0, 2).toUpperCase(), "#3498db")
                  }
                  alt={fa.user.username}
                  style={{ width: "36px", height: "36px", borderRadius: "50%", objectFit: "cover" }}
                />
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 700, fontSize: "13px" }}>
                    @{fa.user.username}{" "}
                    {fa.liked && <i className="fa-solid fa-heart" style={{ color: "var(--mv-accent)", marginLeft: "4px" }} />}
                  </div>
                  <div style={{ fontSize: "12px", color: "var(--mv-text-muted)", display: "flex", alignItems: "center", gap: "6px" }}>
                    <span>{fa.status}</span>
                    {fa.rating !== null && (
                      <span style={{ color: "#f1c40f", fontWeight: 700 }}>
                        ★ {fa.rating.toFixed(1)}
                      </span>
                    )}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Friends' Activity & Reviews on This Title */}
      <section className="panel-card">
        <div className="shelf-header">
          <h2 className="shelf-title">Friends&apos; Activity & Reviews ({reviews.length})</h2>
        </div>

        {reviews.length === 0 ? (
          <p style={{ color: "var(--mv-text-muted)", fontSize: "14px" }}>
            No reviews logged for this title yet. Be the first to share your thoughts!
          </p>
        ) : (
          <div style={{ display: "grid", gap: "14px" }}>
            {reviews.map((rev) => {
              const author = profilesById[rev.userId];
              const isRevealed = Boolean(revealedSpoilers[rev.id]);
              return (
                <div
                  key={rev.id}
                  style={{
                    padding: "14px",
                    borderRadius: "8px",
                    background: "var(--mv-surface-elevated)",
                    border: "1px solid var(--mv-border)",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      flexWrap: "wrap",
                      gap: "10px",
                      marginBottom: "8px",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                      <img
                        src={
                          author?.avatarUrl ||
                          makeAvatarSvg((author?.username || "U").slice(0, 2).toUpperCase(), "#ff4757")
                        }
                        alt={author?.username || "User"}
                        style={{ width: "32px", height: "32px", borderRadius: "50%" }}
                      />
                      <div>
                        <Link
                          to={author ? `/u/${author.username}` : "/"}
                          style={{ fontWeight: 700, color: "var(--mv-text)" }}
                        >
                          {author?.displayName || "Member"}{" "}
                          <span style={{ color: "var(--mv-text-muted)", fontWeight: 400 }}>
                            @{author?.username || "user"}
                          </span>
                        </Link>
                        <div style={{ fontSize: "11px", color: "var(--mv-text-muted)" }}>
                          Logged on {rev.loggedDate}
                          {rev.rewatchCount > 0 ? ` • Rewatch #${rev.rewatchCount}` : ""}
                        </div>
                      </div>
                    </div>
                    {rev.rating !== null && <StarRating value={rev.rating} readOnly size={15} />}
                  </div>

                  {rev.reviewText &&
                    (rev.hasSpoilers && !isRevealed ? (
                      <div
                        className="spoiler-box blurred"
                        onClick={() =>
                          setRevealedSpoilers((prev) => ({ ...prev, [rev.id]: true }))
                        }
                      >
                        <div className="spoiler-label">
                          <i className="fa-solid fa-eye-slash" /> Contains Spoilers — Click to reveal
                        </div>
                        <p className="spoiler-text" style={{ fontSize: "14px", lineHeight: 1.5 }}>
                          {rev.reviewText}
                        </p>
                      </div>
                    ) : (
                      <p style={{ fontSize: "14px", lineHeight: 1.55 }}>{rev.reviewText}</p>
                    ))}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Similar / Recommended Titles */}
      {similar.length > 0 && (
        <HorizontalCarousel title="Similar & Recommended Titles">
          {similar.map((sim) => (
            <MediaCard
              key={sim.mediaKey}
              mediaType={sim.mediaType}
              externalId={sim.externalId}
              title={sim.title}
              posterUrl={sim.posterUrl}
              releaseYear={sim.releaseYear}
              genres={sim.genres}
              communityScore={sim.communityScore}
            />
          ))}
        </HorizontalCarousel>
      )}

      {/* Log / Write Review Modal */}
      <Modal
        open={reviewModalOpen}
        onClose={() => setReviewModalOpen(false)}
        title={`Log & Review: ${item.title}`}
      >
        <form onSubmit={(e) => void handleReviewSubmit(e)} style={{ display: "grid", gap: "14px" }}>
          <div>
            <div style={{ fontSize: "13px", marginBottom: "6px", fontWeight: 600 }}>Rating</div>
            <StarRating value={reviewRating} onChange={setReviewRating} size={24} />
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
            <label style={{ display: "grid", gap: "5px", fontSize: "13px" }}>
              <span>Date Watched / Played</span>
              <input
                type="date"
                className="mv-input"
                value={reviewDate}
                onChange={(e) => setReviewDate(e.target.value)}
              />
            </label>
            <label style={{ display: "grid", gap: "5px", fontSize: "13px" }}>
              <span>Rewatch / Replay Count</span>
              <input
                type="number"
                min={0}
                max={99}
                className="mv-input"
                value={rewatchCount}
                onChange={(e) => setRewatchCount(Number(e.target.value) || 0)}
              />
            </label>
          </div>

          <textarea
            className="mv-textarea"
            placeholder="Write your thoughts, favorite scene, or boss fight..."
            value={reviewText}
            onChange={(e) => setReviewText(e.target.value)}
          />

          <label style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "13px", cursor: "pointer" }}>
            <input
              type="checkbox"
              checked={reviewSpoilers}
              onChange={(e) => setReviewSpoilers(e.target.checked)}
            />
            <span>Contains Spoilers (blur text for friends until clicked)</span>
          </label>

          <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px" }}>
            <button type="button" className="btn-secondary" onClick={() => setReviewModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn-primary">
              Publish Log
            </button>
          </div>
        </form>
      </Modal>

      {/* Add to List Modal */}
      <Modal
        open={listModalOpen}
        onClose={() => setListModalOpen(false)}
        title={`Add "${item.title}" to Playlist`}
      >
        {userLists.length === 0 ? (
          <div>
            <p style={{ color: "var(--mv-text-muted)", marginBottom: "12px" }}>
              You haven&apos;t created a playlist yet.
            </p>
            <button type="button" className="btn-primary" onClick={() => navigate("/lists")}>
              Go to Lists
            </button>
          </div>
        ) : (
          <div style={{ display: "grid", gap: "10px" }}>
            {userLists.map((lst) => (
              <button
                key={lst.id}
                type="button"
                className="btn-secondary"
                style={{ justifyContent: "space-between", height: "auto", padding: "12px 14px" }}
                onClick={() => void handleAddToList(lst.id)}
              >
                <span>{lst.title}</span>
                <span className="badge">{lst.isCollaborative ? "Collaborative" : "Personal"}</span>
              </button>
            ))}
          </div>
        )}
      </Modal>

      {/* Suggest to Friend Modal */}
      <Modal
        open={suggestModalOpen}
        onClose={() => setSuggestModalOpen(false)}
        title={`Suggest "${item.title}" to Friends`}
      >
        <form onSubmit={(e) => void handleSuggestSubmit(e)} style={{ display: "grid", gap: "14px" }}>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
            {friendProfiles.map((fp) => {
              const selected = suggestRecipients.includes(fp.id);
              return (
                <button
                  key={fp.id}
                  type="button"
                  className={`tab-btn ${selected ? "active" : ""}`}
                  onClick={() =>
                    setSuggestRecipients((prev) =>
                      selected ? prev.filter((id) => id !== fp.id) : [...prev, fp.id],
                    )
                  }
                >
                  @{fp.username}
                </button>
              );
            })}
          </div>
          <textarea
            className="mv-textarea"
            placeholder='Attach a personal note (e.g., "Watch this tonight, insane twist")'
            value={suggestNote}
            onChange={(e) => setSuggestNote(e.target.value)}
            required
          />
          <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px" }}>
            <button type="button" className="btn-secondary" onClick={() => setSuggestModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn-primary">
              <i className="fa-solid fa-paper-plane" /> Send Suggestion
            </button>
          </div>
        </form>
      </Modal>
    </main>
  );
}
