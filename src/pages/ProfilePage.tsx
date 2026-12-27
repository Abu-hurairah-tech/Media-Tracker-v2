import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { MediaCard } from "../components/MediaCard";
import { Modal } from "../components/ui/Modal";
import { SkeletonGrid } from "../components/ui/SkeletonCard";
import { StarRating } from "../components/ui/StarRating";
import { useTheme } from "../components/ui/ThemeContext";
import { useToast } from "../components/ui/ToastContext";
import { useAuth } from "../context/AuthContext";
import { makePosterFallbackSvg } from "../data/curatedCatalog";
import { StatsDashboard } from "../features/analytics/StatsDashboard";
import {
  detectLegacyLocalStorage,
  exportLibraryBackupJson,
} from "../features/migration/migrationEngine";
import { backend, formatTodayDDMMYYYY, subscribeRealtime } from "../services/backend";
import { mediaApi } from "../services/mediaApi";
import { makeAvatarSvg } from "../services/sandboxSeed";
import type {
  CustomList,
  DiaryReview,
  FavoriteSlot,
  Friendship,
  LibraryEntry,
  MediaItem,
  MediaStatus,
  MediaType,
  UserProfile,
} from "../types/models";

type ProfileTab =
  | "vault"
  | "liked"
  | "watched"
  | "watchlist"
  | "diary"
  | "lists"
  | "stats";

interface ProfilePageProps {
  onOpenSettings: () => void;
  onOpenMigration?: () => void;
  tasteMatchSlot?: (args: {
    viewer: UserProfile;
    target: UserProfile;
    viewerLibrary: LibraryEntry[];
    targetLibrary: LibraryEntry[];
  }) => React.ReactNode;
}

export function ProfilePage({
  onOpenSettings,
  onOpenMigration,
  tasteMatchSlot,
}: ProfilePageProps) {
  const { username } = useParams();
  const [searchParams] = useSearchParams();
  const { user, refreshUser } = useAuth();
  const { theme } = useTheme();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [target, setTarget] = useState<UserProfile | null>(null);
  const [library, setLibrary] = useState<LibraryEntry[]>([]);
  const [viewerLibrary, setViewerLibrary] = useState<LibraryEntry[]>([]);
  const [reviews, setReviews] = useState<DiaryReview[]>([]);
  const [lists, setLists] = useState<CustomList[]>([]);
  const [friendships, setFriendships] = useState<Friendship[]>([]);
  const [loading, setLoading] = useState(true);

  const [activeTab, setActiveTab] = useState<ProfileTab>("vault");
  const [vaultFilter, setVaultFilter] = useState<string>("All");
  const [omniSearch, setOmniSearch] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<LibraryEntry | null>(null);
  const [favPickerOpen, setFavPickerOpen] = useState(false);
  const [favDraft, setFavDraft] = useState<FavoriteSlot[]>([]);
  const [favSearch, setFavSearch] = useState("");
  const [favGlobalMatches, setFavGlobalMatches] = useState<FavoriteSlot[]>([]);
  const [revealedSpoilers, setRevealedSpoilers] = useState<Record<string, boolean>>({});

  // Personal Quick-Add modal state (strictly inside Profile / My Vault)
  const [quickAddOpen, setQuickAddOpen] = useState(
    () => searchParams.get("quickadd") === "1",
  );
  const [quickTitle, setQuickTitle] = useState("");
  const [quickType, setQuickType] = useState<MediaType>("Anime");
  const [quickStatus, setQuickStatus] = useState<MediaStatus>("Watching");
  const [quickDate, setQuickDate] = useState("");
  const [quickImg, setQuickImg] = useState("");
  const [quickMatch, setQuickMatch] = useState<MediaItem | null>(null);
  const [quickSuggestions, setQuickSuggestions] = useState<MediaItem[]>([]);

  const legacyDetected = useMemo(() => detectLegacyLocalStorage(), []);

  useEffect(() => {
    if (searchParams.get("quickadd") === "1") setQuickAddOpen(true);
  }, [searchParams]);

  // Live global search inside Quick-Add modal
  useEffect(() => {
    if (!quickAddOpen || quickTitle.trim().length < 2) {
      setQuickSuggestions([]);
      return;
    }
    const t = window.setTimeout(async () => {
      const res = await mediaApi.searchMedia(quickTitle.trim(), quickType);
      setQuickSuggestions(res.slice(0, 6));
    }, 300);
    return () => window.clearTimeout(t);
  }, [quickAddOpen, quickTitle, quickType]);

  // Live global search inside Favorite 4 Picker modal
  useEffect(() => {
    if (!favPickerOpen || favSearch.trim().length < 2) {
      setFavGlobalMatches([]);
      return;
    }
    const t = window.setTimeout(async () => {
      const res = await mediaApi.searchMedia(favSearch.trim(), "All");
      setFavGlobalMatches(
        res.slice(0, 12).map((m) => ({
          mediaKey: m.mediaKey,
          mediaType: m.mediaType,
          title: m.title,
          posterUrl: m.posterUrl,
        })),
      );
    }, 320);
    return () => window.clearTimeout(t);
  }, [favPickerOpen, favSearch]);

  const loadProfileData = useCallback(async (showLoader = false) => {
    if (showLoader) setLoading(true);
    let prof: UserProfile | null = null;
    if (username) {
      prof = await backend.getProfileByUsername(username);
    } else {
      prof = user;
    }

    setTarget(prof);

    if (prof) {
      const [lib, revs, allLists, fships, myLib] = await Promise.all([
        backend.getUserLibrary(prof.id),
        backend.getReviewsForUser(prof.id),
        backend.getLists(),
        user ? backend.getFriendshipsForUser(user.id) : Promise.resolve([]),
        user ? backend.getUserLibrary(user.id) : Promise.resolve([]),
      ]);
      setLibrary(lib);
      setReviews(revs);
      setLists(allLists.filter((l) => l.ownerId === prof.id && (l.isPublic || prof.id === user?.id)));
      setFriendships(fships);
      setViewerLibrary(myLib);
      setFavDraft(prof.favoriteFour || []);
    }
    setLoading(false);
  }, [username, user]);

  useEffect(() => {
    void loadProfileData(true);
    return subscribeRealtime(() => {
      void loadProfileData(false);
    });
  }, [loadProfileData]);

  const isOwn = Boolean(user && target && user.id === target.id);
  const friendRelation = useMemo(() => {
    if (!user || !target || isOwn) return null;
    return (
      friendships.find(
        (f) =>
          (f.requesterId === user.id && f.addresseeId === target.id) ||
          (f.requesterId === target.id && f.addresseeId === user.id),
      ) || null
    );
  }, [friendships, user, target, isOwn]);

  const canView =
    isOwn ||
    target?.privacyLevel === "public" ||
    friendRelation?.status === "accepted";

  const filteredVault = useMemo(() => {
    let list = library;
    if (vaultFilter !== "All") {
      list = list.filter(
        (i) => i.status === vaultFilter || i.mediaType === vaultFilter,
      );
    }
    const q = omniSearch.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (i) =>
          i.title.toLowerCase().includes(q) ||
          i.mediaType.toLowerCase().includes(q) ||
          i.status.toLowerCase().includes(q) ||
          i.dateAdded.includes(q) ||
          i.statusDate.includes(q),
      );
    }
    return list;
  }, [library, vaultFilter, omniSearch]);

  const favoriteCandidates = useMemo(() => {
    const byKey = new Map<string, FavoriteSlot>();
    library.forEach((e) => {
      byKey.set(e.mediaKey, {
        mediaKey: e.mediaKey,
        mediaType: e.mediaType,
        title: e.title,
        posterUrl: e.imgUrl,
      });
    });
    favGlobalMatches.forEach((m) => {
      if (!byKey.has(m.mediaKey)) byKey.set(m.mediaKey, m);
    });
    mediaApi.getAllKnownMedia().forEach((m) => {
      if (!byKey.has(m.mediaKey)) {
        byKey.set(m.mediaKey, {
          mediaKey: m.mediaKey,
          mediaType: m.mediaType,
          title: m.title,
          posterUrl: m.posterUrl,
        });
      }
    });
    const all = Array.from(byKey.values());
    const q = favSearch.trim().toLowerCase();
    if (!q) return all;
    return all.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.mediaType.toLowerCase().includes(q),
    );
  }, [library, favGlobalMatches, favSearch, favPickerOpen]);

  if (loading) {
    return (
      <main className="container">
        <SkeletonGrid count={4} />
      </main>
    );
  }

  if (!target) {
    return (
      <main className="container">
        <section className="panel-card" style={{ textAlign: "center", padding: "36px" }}>
          <h3>{username ? `User @${username} not found` : "Sign in to view My Vault"}</h3>
          <p style={{ color: "var(--mv-text-muted)", margin: "10px 0 18px" }}>
            Track your Movies, TV Shows, Anime, and Games, curate Favorite 4, and view analytics.
          </p>
          <button type="button" className="btn-primary" onClick={() => navigate("/auth")}>
            Sign In / Create Account
          </button>
        </section>
      </main>
    );
  }

  const handleToggleLike = async (entry: LibraryEntry) => {
    if (!isOwn || !user) return;
    const updated = await backend.upsertLibraryEntry(user.id, {
      mediaKey: entry.mediaKey,
      title: entry.title,
      mediaType: entry.mediaType,
      status: entry.status,
      liked: !entry.liked,
      imgUrl: entry.imgUrl,
      genres: entry.genres,
    });
    setLibrary((prev) => prev.map((e) => (e.id === entry.id ? updated : e)));
    showToast(updated.liked ? "Liked ❤️" : "Unliked");
  };

  const handleEditSave = async (
    entry: LibraryEntry,
    updates: {
      title: string;
      mediaType: MediaType;
      status: LibraryEntry["status"];
      statusDate: string;
    },
  ) => {
    if (!isOwn || !user) return;
    const updated = await backend.upsertLibraryEntry(user.id, {
      mediaKey: entry.mediaKey,
      title: updates.title,
      mediaType: updates.mediaType,
      status: updates.status,
      dateAdded: entry.dateAdded,
      statusDate: updates.statusDate,
      imgUrl: entry.imgUrl,
      genres: entry.genres,
    });
    setLibrary((prev) => prev.map((e) => (e.id === entry.id ? updated : e)));
    showToast("Entry updated!");
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || !user) return;
    await backend.deleteLibraryEntry(user.id, deleteTarget.id);
    setLibrary((prev) => prev.filter((e) => e.id !== deleteTarget.id));
    setDeleteTarget(null);
    showToast("Removed from vault.");
  };

  const handleSaveFavFour = async () => {
    if (!user || !isOwn) return;
    const updated = await backend.updateProfile(user.id, { favoriteFour: favDraft.slice(0, 4) });
    setTarget(updated);
    await refreshUser();
    setFavPickerOpen(false);
    showToast("Favorite 4 showcase updated!");
  };

  const handleFriendAction = async () => {
    if (!user) {
      navigate("/auth");
      return;
    }
    await backend.sendFriendRequest(user.id, target.id);
    const refreshed = await backend.getFriendshipsForUser(user.id);
    setFriendships(refreshed);
    showToast(`Friend request sent to @${target.username}!`);
  };

  const handleExportBackup = () => {
    const json = exportLibraryBackupJson(library, theme);
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "media-backup.json";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    showToast(`Exported ${library.length} titles to media-backup.json!`);
  };

  const handleDeleteReview = async (reviewId: string) => {
    if (!user || !isOwn) return;
    await backend.deleteDiaryReview(user.id, reviewId);
    setReviews((prev) => prev.filter((r) => r.id !== reviewId));
    showToast("Review deleted.");
  };

  const handleQuickAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = quickTitle.trim();
    if (!clean || !user) return;
    const enriched =
      quickMatch ||
      (await mediaApi.enrichLegacyItem({
        title: clean,
        mediaType: quickType,
        imgUrl: quickImg,
      }));
    let formattedDate = formatTodayDDMMYYYY();
    if (quickDate) {
      const p = quickDate.split("-");
      if (p.length === 3) formattedDate = `${p[2]}/${p[1]}/${p[0]}`;
    }
    await backend.upsertLibraryEntry(user.id, {
      mediaKey: enriched.mediaKey,
      title: clean,
      mediaType: quickType,
      status: quickStatus,
      dateAdded: formatTodayDDMMYYYY(),
      statusDate: formattedDate,
      imgUrl: quickImg || enriched.posterUrl,
      releaseYear: enriched.releaseYear,
      genres: enriched.genres,
    });
    setQuickTitle("");
    setQuickDate("");
    setQuickImg("");
    setQuickMatch(null);
    setQuickSuggestions([]);
    setQuickAddOpen(false);
    await loadProfileData(false);
    showToast(`Added "${clean}" to your Vault!`);
  };

  const likedEntries = library.filter((i) => i.liked);
  const completedEntries = library.filter((i) => i.status === "Completed");
  const watchlistEntries = library.filter((i) => i.status === "Plan to Watch");

  return (
    <main className="container">
      {/* Personal localStorage migration banner — strictly inside Profile / My Vault */}
      {isOwn && legacyDetected.items.length > 0 && onOpenMigration && (
        <div className="migration-banner">
          <div>
            <strong>
              Detected {legacyDetected.items.length} titles in browser localStorage!
            </strong>
            <div style={{ fontSize: "13px", color: "var(--mv-text-muted)" }}>
              Import your existing MediaVault v1 items into your personal Vault safely without modifying v1 storage.
            </div>
          </div>
          <button type="button" className="btn-primary" onClick={onOpenMigration}>
            <i className="fa-solid fa-cloud-arrow-up" /> Import to My Vault
          </button>
        </div>
      )}

      {/* Profile Header Card */}
      <section className="panel-card" style={{ display: "flex", gap: "20px", flexWrap: "wrap", alignItems: "center" }}>
        <img
          src={
            target.avatarUrl ||
            makeAvatarSvg(target.username.slice(0, 2).toUpperCase(), "#ff4757")
          }
          alt={target.displayName}
          style={{
            width: "84px",
            height: "84px",
            borderRadius: "50%",
            objectFit: "cover",
            border: "3px solid var(--mv-accent)",
          }}
        />
        <div style={{ flex: 1, minWidth: "220px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
            <h1 style={{ fontSize: "1.6rem", fontWeight: 800 }}>{target.displayName}</h1>
            <span style={{ color: "var(--mv-text-muted)", fontWeight: 600 }}>
              @{target.username}
            </span>
            <span className="badge">
              {target.privacyLevel === "friends_only" ? "🔒 Friends-Only" : "🌐 Public"}
            </span>
          </div>
          <p style={{ color: "var(--mv-text-muted)", marginTop: "6px", fontSize: "14px" }}>
            {target.bio || "No bio yet."}
          </p>
        </div>
        <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
          {isOwn ? (
            <>
              <button
                type="button"
                className="btn-primary"
                onClick={() => setQuickAddOpen(true)}
              >
                <i className="fa-solid fa-plus" /> Quick-Add
              </button>
              {onOpenMigration && (
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={onOpenMigration}
                >
                  <i className="fa-solid fa-file-import" /> Import Backup
                </button>
              )}
              <button
                type="button"
                className="export-backup-btn"
                onClick={handleExportBackup}
              >
                <i className="fa-solid fa-download" /> Export Backup
              </button>
              <button type="button" className="btn-secondary" onClick={onOpenSettings}>
                <i className="fa-solid fa-user-pen" /> Edit Profile
              </button>
            </>
          ) : friendRelation?.status === "accepted" ? (
            <span className="badge badge-green" style={{ padding: "8px 14px" }}>
              <i className="fa-solid fa-check" /> Friends
            </span>
          ) : friendRelation?.status === "pending" ? (
            <span className="badge badge-yellow" style={{ padding: "8px 14px" }}>
              Request Pending
            </span>
          ) : (
            <button type="button" className="btn-primary" onClick={() => void handleFriendAction()}>
              <i className="fa-solid fa-user-plus" /> Add Friend
            </button>
          )}
        </div>
      </section>

      {!canView ? (
        <section className="panel-card" style={{ textAlign: "center", padding: "36px" }}>
          <i className="fa-solid fa-lock" style={{ fontSize: "34px", color: "var(--mv-accent)", marginBottom: "10px" }} />
          <h3>This profile is Friends-Only</h3>
          <p style={{ color: "var(--mv-text-muted)", marginTop: "6px" }}>
            Send a friend request to @{target.username} to unlock their vault, ratings, and Taste Match %.
          </p>
        </section>
      ) : (
        <>
          {/* Taste Match Slot (mounted in Branch 6 when viewing another profile) */}
          {!isOwn &&
            user &&
            tasteMatchSlot?.({
              viewer: user,
              target,
              viewerLibrary,
              targetLibrary: library,
            })}

          {/* Favorite 4 Pinned Showcase */}
          <section className="panel-card">
            <div className="shelf-header" style={{ marginBottom: "14px" }}>
              <h2 className="shelf-title">Favorite 4</h2>
              {isOwn && (
                <button
                  type="button"
                  className="btn-secondary"
                  style={{ height: "34px" }}
                  onClick={() => {
                    setFavDraft(target.favoriteFour || []);
                    setFavPickerOpen(true);
                  }}
                >
                  <i className="fa-solid fa-star" /> Customize Favorite 4
                </button>
              )}
            </div>

            <div className="favorite-four-grid">
              {[0, 1, 2, 3].map((slotIdx) => {
                const fav = target.favoriteFour?.[slotIdx];
                if (!fav) {
                  return (
                    <div
                      key={slotIdx}
                      className="favorite-slot"
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        color: "var(--mv-text-muted)",
                        fontSize: "12px",
                        cursor: isOwn ? "pointer" : "default",
                      }}
                      onClick={() => {
                        if (isOwn) setFavPickerOpen(true);
                      }}
                    >
                      {isOwn ? "+ Pin Favorite" : "Empty Slot"}
                    </div>
                  );
                }
                const extId = fav.mediaKey.split(":")[1] || fav.mediaKey;
                return (
                  <div
                    key={fav.mediaKey}
                    className="favorite-slot"
                    title={fav.title}
                    onClick={() =>
                      navigate(`/media/${encodeURIComponent(fav.mediaType)}/${encodeURIComponent(extId)}`)
                    }
                  >
                    <img
                      src={fav.posterUrl || makePosterFallbackSvg(fav.title, fav.mediaType)}
                      alt={fav.title}
                      onError={(e) => {
                        const fallback = makePosterFallbackSvg(fav.title, fav.mediaType);
                        if (e.currentTarget.src !== fallback) e.currentTarget.src = fallback;
                      }}
                    />
                  </div>
                );
              })}
            </div>
          </section>

          {/* Profile Tabs */}
          <div className="tab-bar">
            {(
              [
                ["vault", `Vault (${library.length})`, "fa-layer-group"],
                ["liked", `Liked (${likedEntries.length})`, "fa-heart"],
                ["watched", `Watched / Played (${completedEntries.length})`, "fa-check-double"],
                ["watchlist", `Watchlist (${watchlistEntries.length})`, "fa-bookmark"],
                ["diary", `Diary & Reviews (${reviews.length})`, "fa-book-open"],
                ["lists", `Lists (${lists.length})`, "fa-list"],
                ["stats", "Stats & Analytics", "fa-chart-column"],
              ] as const
            ).map(([key, label, icon]) => (
              <button
                key={key}
                type="button"
                className={`tab-btn ${activeTab === key ? "active" : ""}`}
                onClick={() => setActiveTab(key)}
              >
                <i className={`fa-solid ${icon}`} /> {label}
              </button>
            ))}
          </div>

          {activeTab === "vault" && (
            <section>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  gap: "12px",
                  flexWrap: "wrap",
                  marginBottom: "18px",
                }}
              >
                <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                  {["All", "Watching", "Completed", "Plan to Watch", "Movie", "TV-Show", "Anime", "Game"].map(
                    (f) => (
                      <button
                        key={f}
                        type="button"
                        className={`badge ${vaultFilter === f ? "badge-active" : ""}`}
                        onClick={() => setVaultFilter(f)}
                      >
                        {f}
                      </button>
                    ),
                  )}
                </div>
                <input
                  type="text"
                  className="mv-input"
                  style={{ height: "36px", width: "260px" }}
                  placeholder="Filter vault by title, type, date..."
                  value={omniSearch}
                  onChange={(e) => setOmniSearch(e.target.value)}
                />
              </div>

              {filteredVault.length === 0 ? (
                <div className="panel-card" style={{ textAlign: "center" }}>
                  <p style={{ color: "var(--mv-text-muted)" }}>No entries match this filter yet.</p>
                </div>
              ) : (
                <div className="gallery">
                  {filteredVault.map((entry) => {
                    const extId = entry.mediaKey.split(":")[1] || entry.mediaKey;
                    return (
                      <MediaCard
                        key={entry.id}
                        mediaType={entry.mediaType}
                        externalId={extId}
                        title={entry.title}
                        posterUrl={entry.imgUrl}
                        status={entry.status}
                        liked={entry.liked}
                        rating={entry.rating}
                        dateAdded={entry.dateAdded}
                        statusDate={entry.statusDate}
                        genres={entry.genres}
                        editable={isOwn}
                        onToggleLike={isOwn ? () => void handleToggleLike(entry) : undefined}
                        onEditSave={(updates) => void handleEditSave(entry, updates)}
                        onDeleteRequest={() => setDeleteTarget(entry)}
                        onFilterClick={(val) => setVaultFilter(val)}
                      />
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {(activeTab === "liked" || activeTab === "watched" || activeTab === "watchlist") && (() => {
            const tabEntries =
              activeTab === "liked"
                ? likedEntries
                : activeTab === "watched"
                  ? completedEntries
                  : watchlistEntries;
            if (tabEntries.length === 0) {
              return (
                <div className="panel-card" style={{ textAlign: "center" }}>
                  <p style={{ color: "var(--mv-text-muted)" }}>
                    {activeTab === "liked"
                      ? "No liked titles yet. Tap the heart on any title to pin it here."
                      : activeTab === "watched"
                        ? "No completed titles yet."
                        : "Your watchlist is empty."}
                  </p>
                </div>
              );
            }
            return (
              <div className="gallery">
                {tabEntries.map((entry) => {
                  const extId = entry.mediaKey.split(":")[1] || entry.mediaKey;
                  return (
                    <MediaCard
                      key={entry.id}
                      mediaType={entry.mediaType}
                      externalId={extId}
                      title={entry.title}
                      posterUrl={entry.imgUrl}
                      status={entry.status}
                      liked={entry.liked}
                      rating={entry.rating}
                      dateAdded={entry.dateAdded}
                      statusDate={entry.statusDate}
                      genres={entry.genres}
                      editable={isOwn}
                      onToggleLike={isOwn ? () => void handleToggleLike(entry) : undefined}
                      onEditSave={(updates) => void handleEditSave(entry, updates)}
                      onDeleteRequest={() => setDeleteTarget(entry)}
                      onFilterClick={(val) => {
                        setActiveTab("vault");
                        setVaultFilter(val);
                      }}
                    />
                  );
                })}
              </div>
            );
          })()}

          {activeTab === "diary" && (
            <div style={{ display: "grid", gap: "14px" }}>
              {reviews.length === 0 ? (
                <div className="panel-card">
                  <p style={{ color: "var(--mv-text-muted)" }}>No diary entries logged yet.</p>
                </div>
              ) : (
                reviews.map((rev) => {
                  const extId = rev.mediaKey.split(":")[1] || rev.mediaKey;
                  const revealed = Boolean(revealedSpoilers[rev.id]);
                  return (
                    <div key={rev.id} className="panel-card" style={{ display: "flex", gap: "16px", marginBottom: 0 }}>
                      <img
                        src={rev.posterUrl || makePosterFallbackSvg(rev.mediaTitle, rev.mediaType)}
                        alt={rev.mediaTitle}
                        style={{ width: "74px", height: "110px", objectFit: "cover", borderRadius: "6px", cursor: "pointer" }}
                        onClick={() => navigate(`/media/${encodeURIComponent(rev.mediaType)}/${encodeURIComponent(extId)}`)}
                      />
                      <div style={{ flex: 1 }}>
                        <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "8px" }}>
                          <Link
                            to={`/media/${encodeURIComponent(rev.mediaType)}/${encodeURIComponent(extId)}`}
                            style={{ fontWeight: 800, fontSize: "1.05rem" }}
                          >
                            {rev.mediaTitle}
                          </Link>
                          <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                            {rev.rating !== null && <StarRating value={rev.rating} readOnly size={15} />}
                            {isOwn && (
                              <button
                                type="button"
                                className="btn-ghost"
                                style={{ padding: "4px 8px", fontSize: "12px", color: "var(--mv-accent)" }}
                                title="Delete review"
                                onClick={() => void handleDeleteReview(rev.id)}
                              >
                                <i className="fa-solid fa-trash" /> Delete
                              </button>
                            )}
                          </div>
                        </div>
                        <div style={{ fontSize: "12px", color: "var(--mv-text-muted)", margin: "4px 0 8px" }}>
                          Logged {rev.loggedDate} • {rev.mediaType}
                          {rev.rewatchCount > 0 ? ` • Rewatch #${rev.rewatchCount}` : ""}
                        </div>
                        {rev.hasSpoilers && !revealed ? (
                          <div
                            className="spoiler-box blurred"
                            onClick={() =>
                              setRevealedSpoilers((prev) => ({ ...prev, [rev.id]: true }))
                            }
                          >
                            <div className="spoiler-label">Spoiler Alert — Click to reveal</div>
                            <p className="spoiler-text">{rev.reviewText}</p>
                          </div>
                        ) : (
                          <p style={{ fontSize: "14px", lineHeight: 1.5 }}>{rev.reviewText}</p>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {activeTab === "lists" && (
            <div style={{ display: "grid", gap: "14px" }}>
              {lists.length === 0 ? (
                <div className="panel-card">
                  <p style={{ color: "var(--mv-text-muted)" }}>No playlists yet.</p>
                </div>
              ) : (
                lists.map((lst) => (
                  <Link key={lst.id} to={`/lists/${lst.id}`} className="panel-card" style={{ marginBottom: 0, display: "block" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <h3>{lst.title}</h3>
                      <span className="badge">{lst.isCollaborative ? "Collaborative" : "Curated"}</span>
                    </div>
                    <p style={{ color: "var(--mv-text-muted)", fontSize: "13px", marginTop: "6px" }}>
                      {lst.description}
                    </p>
                  </Link>
                ))
              )}
            </div>
          )}

          {activeTab === "stats" && <StatsDashboard entries={library} />}
        </>
      )}

      {/* Personal Quick-Add Modal */}
      <Modal
        open={quickAddOpen}
        onClose={() => setQuickAddOpen(false)}
        title="Quick-Add to My Vault"
      >
        <form onSubmit={(e) => void handleQuickAddSubmit(e)} style={{ display: "grid", gap: "12px" }}>
          <div className="autocomplete-wrapper">
            <input
              type="text"
              className="mv-input"
              style={{ width: "100%" }}
              placeholder="Search any global movie, TV show, anime, or game..."
              value={quickTitle}
              onChange={(e) => {
                setQuickTitle(e.target.value);
                setQuickMatch(null);
              }}
              required
              autoComplete="off"
            />
            {quickSuggestions.length > 0 && (
              <ul className="suggestions-list">
                {quickSuggestions.map((item) => (
                  <li
                    key={item.mediaKey}
                    onClick={() => {
                      setQuickTitle(item.title);
                      setQuickType(item.mediaType);
                      setQuickImg(item.posterUrl);
                      setQuickMatch(item);
                      setQuickSuggestions([]);
                    }}
                  >
                    <img
                      src={item.posterUrl || makePosterFallbackSvg(item.title, item.mediaType)}
                      alt={item.title}
                    />
                    <span>
                      {item.title}{" "}
                      <small style={{ opacity: 0.7 }}>
                        ({item.mediaType}{item.releaseYear ? ` • ${item.releaseYear}` : ""})
                      </small>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
            <select
              className="mv-select"
              value={quickType}
              onChange={(e) => setQuickType(e.target.value as MediaType)}
            >
              <option value="Movie">Movie</option>
              <option value="TV-Show">TV Show</option>
              <option value="Anime">Anime</option>
              <option value="Game">Game</option>
            </select>
            <select
              className="mv-select"
              value={quickStatus}
              onChange={(e) => setQuickStatus(e.target.value as MediaStatus)}
            >
              <option value="Watching">Currently Watching / Playing</option>
              <option value="Completed">Completed</option>
              <option value="Plan to Watch">Plan to Watch</option>
            </select>
          </div>

          <input
            type="date"
            className="mv-input"
            value={quickDate}
            onChange={(e) => setQuickDate(e.target.value)}
          />

          <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px" }}>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => setQuickAddOpen(false)}
            >
              Cancel
            </button>
            <button type="submit" className="btn-primary">
              Save to My Vault
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation Modal (v1 faithful) */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete Media?"
      >
        <p style={{ color: "var(--mv-text-muted)", marginBottom: "18px" }}>
          Are you sure you want to remove <strong>{deleteTarget?.title}</strong> from your vault?
          This action cannot be undone.
        </p>
        <div style={{ display: "flex", gap: "12px", justifyContent: "flex-end" }}>
          <button type="button" className="cancel-btn" onClick={() => setDeleteTarget(null)}>
            Cancel
          </button>
          <button type="button" className="btn-primary" onClick={() => void handleConfirmDelete()}>
            Yes, Delete
          </button>
        </div>
      </Modal>

      {/* Favorite 4 Picker Modal */}
      <Modal
        open={favPickerOpen}
        onClose={() => {
          setFavPickerOpen(false);
          setFavSearch("");
        }}
        title="Choose Your Favorite 4 Showcase"
        size="lg"
      >
        <p style={{ fontSize: "13px", color: "var(--mv-text-muted)", marginBottom: "10px" }}>
          Select up to 4 titles ({favDraft.length}/4 selected) from your vault or catalog:
        </p>
        <input
          type="text"
          className="mv-input"
          style={{ width: "100%", marginBottom: "12px", height: "38px" }}
          placeholder="Search your vault or catalog titles..."
          value={favSearch}
          onChange={(e) => setFavSearch(e.target.value)}
        />
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))", gap: "10px", maxHeight: "340px", overflowY: "auto", marginBottom: "16px" }}>
          {favoriteCandidates.map((m) => {
            const active = favDraft.some((f) => f.mediaKey === m.mediaKey);
            return (
              <button
                key={m.mediaKey}
                type="button"
                className={active ? "btn-primary" : "btn-secondary"}
                style={{ justifyContent: "flex-start", height: "auto", padding: "8px 10px", textAlign: "left" }}
                onClick={() => {
                  if (active) {
                    setFavDraft((prev) => prev.filter((f) => f.mediaKey !== m.mediaKey));
                  } else if (favDraft.length < 4) {
                    setFavDraft((prev) => [
                      ...prev,
                      {
                        mediaKey: m.mediaKey,
                        mediaType: m.mediaType,
                        title: m.title,
                        posterUrl: m.posterUrl,
                      },
                    ]);
                  } else {
                    showToast("Max 4 favorites! Unselect one first.", "info");
                  }
                }}
              >
                <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {m.title}
                </span>
              </button>
            );
          })}
        </div>
        <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px" }}>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => {
              setFavPickerOpen(false);
              setFavSearch("");
            }}
          >
            Cancel
          </button>
          <button type="button" className="btn-primary" onClick={() => void handleSaveFavFour()}>
            Save Favorite 4
          </button>
        </div>
      </Modal>
    </main>
  );
}
