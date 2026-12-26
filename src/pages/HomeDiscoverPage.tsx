import React, { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { MediaCard } from "../components/MediaCard";
import { HorizontalCarousel } from "../components/ui/HorizontalCarousel";
import { Modal } from "../components/ui/Modal";
import { SkeletonGrid } from "../components/ui/SkeletonCard";
import { useToast } from "../components/ui/ToastContext";
import { useAuth } from "../context/AuthContext";
import { CURATED_CATALOG, makePosterFallbackSvg } from "../data/curatedCatalog";
import { detectLegacyLocalStorage } from "../features/migration/migrationEngine";
import { backend, formatTodayDDMMYYYY } from "../services/backend";
import { mediaApi } from "../services/mediaApi";
import type { MediaItem, MediaStatus, MediaType } from "../types/models";

interface HomeDiscoverPageProps {
  onOpenMigration: () => void;
  friendsFeedSlot?: React.ReactNode;
}

export function HomeDiscoverPage({
  onOpenMigration,
  friendsFeedSlot,
}: HomeDiscoverPageProps) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialTab =
    searchParams.get("tab") === "friends"
      ? "friends"
      : searchParams.get("tab") === "quickadd"
        ? "quickadd"
        : "discover";
  const [homeTab, setHomeTab] = useState<"discover" | "friends" | "quickadd">(initialTab);
  const [loading, setLoading] = useState(true);
  const [featured, setFeatured] = useState<MediaItem>(CURATED_CATALOG[0]);
  const [trending, setTrending] = useState<MediaItem[]>([]);
  const [topRated, setTopRated] = useState<MediaItem[]>([]);
  const [popularGames, setPopularGames] = useState<MediaItem[]>([]);
  const [topAnime, setTopAnime] = useState<MediaItem[]>([]);
  const [allGenres, setAllGenres] = useState<string[]>([]);

  const [selectedCategory, setSelectedCategory] = useState<MediaType | "All">("All");
  const [selectedGenre, setSelectedGenre] = useState<string>(
    searchParams.get("genre") || "All",
  );
  const [trailerOpen, setTrailerOpen] = useState(false);

  // Quick-add v1 form state
  const [quickTitle, setQuickTitle] = useState("");
  const [quickType, setQuickType] = useState<MediaType>("Anime");
  const [quickStatus, setQuickStatus] = useState<MediaStatus>("Watching");
  const [quickDate, setQuickDate] = useState("");
  const [quickImg, setQuickImg] = useState("");
  const [quickMatch, setQuickMatch] = useState<MediaItem | null>(null);
  const [suggestions, setSuggestions] = useState<MediaItem[]>([]);

  const legacyDetected = useMemo(() => detectLegacyLocalStorage(), []);

  useEffect(() => {
    const paramTab = searchParams.get("tab");
    if (paramTab === "friends") setHomeTab("friends");
    else if (paramTab === "quickadd") setHomeTab("quickadd");
    else setHomeTab("discover");
    const paramGenre = searchParams.get("genre");
    if (paramGenre) setSelectedGenre(paramGenre);
  }, [searchParams]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    mediaApi
      .getDiscoveryShelves()
      .then((data) => {
        if (!active) return;
        setFeatured(data.featured);
        setTrending(data.trending);
        setTopRated(data.topRated);
        setPopularGames(data.popularGames);
        setTopAnime(data.topAnime);
        setAllGenres(data.allGenres);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Debounced autocomplete for Quick-Add bar (preserving v1 workflow)
  useEffect(() => {
    const q = quickTitle.trim();
    if (q.length < 2) {
      setSuggestions([]);
      return;
    }
    const t = window.setTimeout(async () => {
      const res = await mediaApi.searchMedia(q, quickType);
      setSuggestions(res.slice(0, 5));
    }, 350);
    return () => window.clearTimeout(t);
  }, [quickTitle, quickType]);

  const browseItems = useMemo(() => {
    const pool = mediaApi.getAllKnownMedia();
    return pool.filter((item) => {
      const catOk = selectedCategory === "All" || item.mediaType === selectedCategory;
      const genOk = selectedGenre === "All" || item.genres.includes(selectedGenre);
      return catOk && genOk;
    });
  }, [selectedCategory, selectedGenre, trending]);

  const handleHeroWatchlist = async () => {
    if (!user) {
      showToast("Sign in to add titles to your watchlist!", "info");
      navigate("/auth");
      return;
    }
    await backend.upsertMediaCache([featured]);
    await backend.upsertLibraryEntry(user.id, {
      mediaKey: featured.mediaKey,
      title: featured.title,
      mediaType: featured.mediaType,
      status: "Plan to Watch",
      imgUrl: featured.posterUrl,
      genres: featured.genres,
    });
    showToast(`Added "${featured.title}" to Watchlist!`);
  };

  const handleQuickAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = quickTitle.trim();
    if (!clean) {
      showToast("Please enter a title first.", "error");
      return;
    }
    if (!user) {
      showToast("Please sign in to save entries to your cloud vault.", "info");
      navigate("/auth");
      return;
    }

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

    await backend.upsertMediaCache([enriched]);
    await backend.upsertLibraryEntry(user.id, {
      mediaKey: enriched.mediaKey,
      title: clean,
      mediaType: quickType,
      status: quickStatus,
      dateAdded: formatTodayDDMMYYYY(),
      statusDate: formattedDate,
      imgUrl: quickImg || enriched.posterUrl,
      genres: enriched.genres,
    });

    setQuickTitle("");
    setQuickDate("");
    setQuickImg("");
    setQuickMatch(null);
    setSuggestions([]);
    showToast("Added to your vault!");
  };

  return (
    <main className="container">
      {legacyDetected.items.length > 0 && (
        <div className="migration-banner">
          <div>
            <strong>Detected {legacyDetected.items.length} titles in browser localStorage!</strong>
            <div style={{ fontSize: "13px", color: "var(--mv-text-muted)" }}>
              Import your existing MediaVault v1 items safely with automatic trailer & metadata enrichment.
            </div>
          </div>
          <button type="button" className="btn-primary" onClick={onOpenMigration}>
            <i className="fa-solid fa-cloud-arrow-up" /> Import to My Account
          </button>
        </div>
      )}

      {/* Mode Switcher */}
      <div className="tab-bar">
        <button
          type="button"
          className={`tab-btn ${homeTab === "discover" ? "active" : ""}`}
          onClick={() => {
            setHomeTab("discover");
            setSearchParams({});
          }}
        >
          <i className="fa-solid fa-compass" /> Discover Hub
        </button>
        <button
          type="button"
          className={`tab-btn ${homeTab === "friends" ? "active" : ""}`}
          onClick={() => {
            setHomeTab("friends");
            setSearchParams({ tab: "friends" });
          }}
        >
          <i className="fa-solid fa-user-group" /> Friends Live Feed
        </button>
        <button
          type="button"
          className={`tab-btn ${homeTab === "quickadd" ? "active" : ""}`}
          onClick={() => {
            setHomeTab("quickadd");
            setSearchParams({ tab: "quickadd" });
          }}
        >
          <i className="fa-solid fa-plus" /> Quick-Add to Vault
        </button>
      </div>

      {homeTab === "friends" ? (
        friendsFeedSlot || (
          <section className="panel-card">
            <h3>Friends Activity Feed</h3>
            <p style={{ color: "var(--mv-text-muted)", marginTop: "8px" }}>
              Follow friends in the Social Hub to see live reviews, emoji reactions, and spoiler-shielded discussions.
            </p>
          </section>
        )
      ) : homeTab === "quickadd" ? (
        <section className="form-section">
          <h3 style={{ marginBottom: "14px" }}>Quick-Add to Vault</h3>
          <form className="input-group" onSubmit={(e) => void handleQuickAddSubmit(e)}>
            <div className="autocomplete-wrapper">
              <input
                type="text"
                className="mv-input"
                placeholder="e.g., Berserk, Interstellar, Elden Ring..."
                value={quickTitle}
                onChange={(e) => {
                  setQuickTitle(e.target.value);
                  setQuickMatch(null);
                }}
                autoComplete="off"
              />
              {suggestions.length > 0 && (
                <ul className="suggestions-list">
                  {suggestions.map((item) => (
                    <li
                      key={item.mediaKey}
                      onClick={() => {
                        setQuickTitle(item.title);
                        setQuickImg(item.posterUrl);
                        setQuickMatch(item);
                        setSuggestions([]);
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

            <select
              className="mv-select"
              value={quickType}
              onChange={(e) => setQuickType(e.target.value as MediaType)}
            >
              <option value="Anime">Anime</option>
              <option value="Movie">Movie</option>
              <option value="TV-Show">TV Show</option>
              <option value="Game">Game</option>
            </select>

            <select
              className="mv-select"
              value={quickStatus}
              onChange={(e) => setQuickStatus(e.target.value as MediaStatus)}
            >
              <option value="Watching">Currently Watching</option>
              <option value="Completed">Completed</option>
              <option value="Plan to Watch">Plan to Watch</option>
            </select>

            <input
              type="date"
              className="mv-input"
              value={quickDate}
              onChange={(e) => setQuickDate(e.target.value)}
            />

            <button type="submit" className="add-btn">
              Add to vault
            </button>
          </form>
        </section>
      ) : (
        <>
          {/* Hero Featured Banner */}
          <section className="hero-banner">
            <img
              src={
                featured.backdropUrl ||
                featured.posterUrl ||
                makePosterFallbackSvg(featured.title, featured.mediaType)
              }
              alt={featured.title}
              className="hero-backdrop-img"
            />
            <div className="hero-gradient" />
            <div className="hero-content">
              <div className="hero-kicker">
                <i className="fa-solid fa-fire" />
                <span>Featured Tonight • {featured.mediaType}</span>
                {featured.communityScore > 0 && (
                  <span style={{ color: "#f1c40f" }}>★ {featured.communityScore.toFixed(1)}</span>
                )}
              </div>
              <h1 className="hero-title">{featured.title}</h1>
              <div className="card-badges-row">
                {featured.genres.map((g) => (
                  <span
                    key={g}
                    className="badge"
                    onClick={() => setSelectedGenre(g)}
                  >
                    {g}
                  </span>
                ))}
              </div>
              <p className="hero-overview">{featured.overview}</p>
              <div className="hero-actions">
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() =>
                    navigate(
                      `/media/${encodeURIComponent(featured.mediaType)}/${encodeURIComponent(featured.externalId)}`,
                    )
                  }
                >
                  <i className="fa-solid fa-circle-info" /> View Details & Reviews
                </button>
                {featured.youtubeTrailerKey && (
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => setTrailerOpen(true)}
                  >
                    <i className="fa-solid fa-play" /> Watch Trailer
                  </button>
                )}
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => void handleHeroWatchlist()}
                >
                  <i className="fa-solid fa-bookmark" /> + Watchlist
                </button>
              </div>
            </div>
          </section>

          {loading ? (
            <SkeletonGrid count={6} />
          ) : (
            <div style={{ display: "grid", gap: "32px" }}>
              <ShelfRow
                title="Trending This Week"
                items={trending}
                onTagClick={(val) => {
                  if (val === "Movie" || val === "TV-Show" || val === "Anime" || val === "Game") {
                    setSelectedCategory(val);
                  } else {
                    setSelectedGenre(val);
                  }
                }}
              />

              <ShelfRow
                title="Top Rated Cinema & TV"
                items={topRated}
                onTagClick={(val) => setSelectedGenre(val)}
              />

              <ShelfRow
                title="Popular Video Games"
                items={popularGames}
                onTagClick={(val) => setSelectedGenre(val)}
              />

              <ShelfRow
                title="Top Anime Picks"
                items={topAnime}
                onTagClick={(val) => setSelectedGenre(val)}
              />

              {/* Browse by Category & Genre */}
              <section>
                <div className="shelf-header">
                  <h2 className="shelf-title">Browse by Category & Genre</h2>
                </div>

                <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", marginBottom: "12px" }}>
                  {(["All", "Movie", "TV-Show", "Anime", "Game"] as const).map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      className={`badge ${selectedCategory === cat ? "badge-active" : ""}`}
                      onClick={() => setSelectedCategory(cat)}
                    >
                      {cat}
                    </button>
                  ))}
                </div>

                <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", marginBottom: "20px" }}>
                  <button
                    type="button"
                    className={`badge ${selectedGenre === "All" ? "badge-active" : ""}`}
                    onClick={() => setSelectedGenre("All")}
                  >
                    All Genres
                  </button>
                  {allGenres.map((genre) => (
                    <button
                      key={genre}
                      type="button"
                      className={`badge ${selectedGenre === genre ? "badge-active" : ""}`}
                      onClick={() => setSelectedGenre(genre)}
                    >
                      {genre}
                    </button>
                  ))}
                </div>

                <div className="gallery">
                  {browseItems.map((item) => (
                    <MediaCard
                      key={item.mediaKey}
                      mediaType={item.mediaType}
                      externalId={item.externalId}
                      title={item.title}
                      posterUrl={item.posterUrl}
                      releaseYear={item.releaseYear}
                      genres={item.genres}
                      communityScore={item.communityScore}
                      onFilterClick={(val) => {
                        if (val === "Movie" || val === "TV-Show" || val === "Anime" || val === "Game") {
                          setSelectedCategory(val);
                        } else {
                          setSelectedGenre(val);
                        }
                      }}
                    />
                  ))}
                </div>
              </section>
            </div>
          )}
        </>
      )}

      <Modal
        open={trailerOpen}
        onClose={() => setTrailerOpen(false)}
        title={`${featured.title} — Official Trailer`}
        size="lg"
      >
        {featured.youtubeTrailerKey ? (
          <div className="yt-iframe-wrap">
            <iframe
              src={`https://www.youtube.com/embed/${featured.youtubeTrailerKey}?autoplay=1`}
              title={`${featured.title} Trailer`}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          </div>
        ) : (
          <p style={{ color: "var(--mv-text-muted)" }}>Trailer unavailable.</p>
        )}
      </Modal>
    </main>
  );
}

function ShelfRow({
  title,
  items,
  onTagClick,
}: {
  title: string;
  items: MediaItem[];
  onTagClick: (tag: string) => void;
}) {
  if (items.length === 0) return null;
  return (
    <HorizontalCarousel title={title}>
      {items.map((item) => (
        <MediaCard
          key={item.mediaKey}
          mediaType={item.mediaType}
          externalId={item.externalId}
          title={item.title}
          posterUrl={item.posterUrl}
          releaseYear={item.releaseYear}
          genres={item.genres}
          communityScore={item.communityScore}
          onFilterClick={onTagClick}
        />
      ))}
    </HorizontalCarousel>
  );
}
