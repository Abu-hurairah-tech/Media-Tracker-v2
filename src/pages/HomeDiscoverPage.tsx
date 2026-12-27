import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { MediaCard } from "../components/MediaCard";
import { HorizontalCarousel } from "../components/ui/HorizontalCarousel";
import { Modal } from "../components/ui/Modal";
import { SkeletonGrid } from "../components/ui/SkeletonCard";
import { useToast } from "../components/ui/ToastContext";
import { useAuth } from "../context/AuthContext";
import { CURATED_CATALOG, makePosterFallbackSvg } from "../data/curatedCatalog";
import { backend } from "../services/backend";
import { mediaApi } from "../services/mediaApi";
import type { MediaItem, MediaType } from "../types/models";

export function HomeDiscoverPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [loading, setLoading] = useState(true);
  const [spotlights, setSpotlights] = useState<MediaItem[]>([CURATED_CATALOG[0]]);
  const [activeSpotlightIdx, setActiveSpotlightIdx] = useState(0);
  const [trending, setTrending] = useState<MediaItem[]>([]);
  const [topRatedMovies, setTopRatedMovies] = useState<MediaItem[]>([]);
  const [popularTv, setPopularTv] = useState<MediaItem[]>([]);
  const [topGames, setTopGames] = useState<MediaItem[]>([]);
  const [popularAnime, setPopularAnime] = useState<MediaItem[]>([]);
  const [allGenres, setAllGenres] = useState<string[]>([]);

  const [selectedCategory, setSelectedCategory] = useState<MediaType | "All">("All");
  const [selectedGenre, setSelectedGenre] = useState<string>(
    searchParams.get("genre") || "All",
  );
  const [browseItems, setBrowseItems] = useState<MediaItem[]>([]);
  const [browsePage, setBrowsePage] = useState(1);
  const [browseLoading, setBrowseLoading] = useState(false);
  const browseReqIdRef = useRef(0);

  const [trailerOpen, setTrailerOpen] = useState(false);
  const [trailerKey, setTrailerKey] = useState("");
  const [trailerTitle, setTrailerTitle] = useState("");
  const [trailerLoading, setTrailerLoading] = useState(false);

  // Redirect legacy home tabs cleanly to their dedicated pages
  useEffect(() => {
    const paramTab = searchParams.get("tab");
    if (paramTab === "friends") {
      navigate("/friends?tab=feed", { replace: true });
      return;
    }
    if (paramTab === "quickadd") {
      navigate("/profile?quickadd=1", { replace: true });
      return;
    }
    const paramGenre = searchParams.get("genre");
    if (paramGenre) setSelectedGenre(paramGenre);
  }, [searchParams, navigate]);

  // Load live global discovery shelves from TMDB / RAWG / Jikan / AniList / TVmaze / iTunes / Steam
  useEffect(() => {
    let active = true;
    setLoading(true);
    mediaApi
      .getDiscoveryShelves()
      .then((data) => {
        if (!active) return;
        setSpotlights(data.spotlights?.length ? data.spotlights : [data.featured]);
        setActiveSpotlightIdx(0);
        setTrending(data.trending);
        setTopRatedMovies(data.topRatedMovies);
        setPopularTv(data.popularTv);
        setTopGames(data.topGames);
        setPopularAnime(data.popularAnime);
        setAllGenres(data.allGenres);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Load live global Browse results whenever Category or Genre changes
  useEffect(() => {
    const reqId = ++browseReqIdRef.current;
    setBrowseLoading(true);
    setBrowsePage(1);
    mediaApi
      .browseGlobalCatalog({
        category: selectedCategory,
        genre: selectedGenre,
        page: 1,
      })
      .then((items) => {
        if (browseReqIdRef.current === reqId) {
          setBrowseItems(items);
        }
      })
      .finally(() => {
        if (browseReqIdRef.current === reqId) {
          setBrowseLoading(false);
        }
      });
  }, [selectedCategory, selectedGenre]);

  const handleLoadMore = async () => {
    const reqId = browseReqIdRef.current;
    const nextPage = browsePage + 1;
    setBrowseLoading(true);
    try {
      const more = await mediaApi.browseGlobalCatalog({
        category: selectedCategory,
        genre: selectedGenre,
        page: nextPage,
      });
      if (browseReqIdRef.current !== reqId) return;
      setBrowseItems((prev) => {
        const seen = new Set(prev.map((x) => x.mediaKey));
        return [...prev, ...more.filter((m) => !seen.has(m.mediaKey))];
      });
      setBrowsePage(nextPage);
    } finally {
      if (browseReqIdRef.current === reqId) {
        setBrowseLoading(false);
      }
    }
  };

  const featured = spotlights[activeSpotlightIdx] || spotlights[0] || CURATED_CATALOG[0];

  const handleHeroWatchlist = async () => {
    if (!user) {
      showToast("Sign in to add titles to your watchlist!", "info");
      navigate("/auth");
      return;
    }
    await backend.upsertLibraryEntry(user.id, {
      mediaKey: featured.mediaKey,
      title: featured.title,
      mediaType: featured.mediaType,
      status: "Plan to Watch",
      imgUrl: featured.posterUrl,
      releaseYear: featured.releaseYear,
      genres: featured.genres,
    });
    showToast(`Added "${featured.title}" to your Watchlist!`);
  };

  const handleOpenTrailer = async () => {
    setTrailerTitle(featured.title);
    if (featured.youtubeTrailerKey) {
      setTrailerKey(featured.youtubeTrailerKey);
      setTrailerOpen(true);
      return;
    }
    setTrailerKey("");
    setTrailerOpen(true);
    setTrailerLoading(true);
    try {
      const det = await mediaApi.getMediaDetails(
        featured.mediaType,
        featured.externalId,
        featured.title,
      );
      setTrailerKey(det?.youtubeTrailerKey || "");
    } finally {
      setTrailerLoading(false);
    }
  };

  const handleTagFilter = (val: string) => {
    if (val === "Movie" || val === "TV-Show" || val === "Anime" || val === "Game") {
      setSelectedCategory(val);
    } else {
      setSelectedGenre(val);
    }
    document.getElementById("global-browse-section")?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  };

  return (
    <main className="container">
      {/* Global Hero Spotlight Banner */}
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
            <i className="fa-solid fa-earth-americas" />
            <span>Global Spotlight • {featured.mediaType}</span>
            {featured.releaseYear && <span>• {featured.releaseYear}</span>}
            {featured.communityScore > 0 && (
              <span style={{ color: "#f1c40f" }}>
                ★ {featured.communityScore.toFixed(1)}
              </span>
            )}
          </div>
          <h1 className="hero-title">{featured.title}</h1>
          <div className="card-badges-row">
            {featured.genres.map((g) => (
              <span
                key={g}
                className="badge"
                onClick={() => handleTagFilter(g)}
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
            <button
              type="button"
              className="btn-secondary"
              onClick={() => void handleOpenTrailer()}
            >
              <i className="fa-solid fa-play" /> Watch Trailer
            </button>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => void handleHeroWatchlist()}
            >
              <i className="fa-solid fa-bookmark" /> + Watchlist
            </button>
          </div>

          {spotlights.length > 1 && (
            <div style={{ display: "flex", gap: "8px", marginTop: "14px", flexWrap: "wrap" }}>
              {spotlights.map((sp, idx) => (
                <button
                  key={sp.mediaKey}
                  type="button"
                  aria-label={`Spotlight ${idx + 1}: ${sp.title}`}
                  onClick={() => setActiveSpotlightIdx(idx)}
                  style={{
                    width: idx === activeSpotlightIdx ? "28px" : "10px",
                    height: "10px",
                    borderRadius: "999px",
                    border: "none",
                    cursor: "pointer",
                    transition: "all 0.2s ease",
                    background:
                      idx === activeSpotlightIdx
                        ? "var(--mv-accent)"
                        : "rgba(255,255,255,0.45)",
                  }}
                />
              ))}
            </div>
          )}
        </div>
      </section>

      {loading ? (
        <SkeletonGrid count={6} />
      ) : (
        <div style={{ display: "grid", gap: "34px" }}>
          <ShelfRow
            title="Trending This Week"
            items={trending}
            onTagClick={handleTagFilter}
          />
          <ShelfRow
            title="Top Rated Movies"
            items={topRatedMovies}
            onTagClick={handleTagFilter}
          />
          <ShelfRow
            title="Popular TV Shows"
            items={popularTv}
            onTagClick={handleTagFilter}
          />
          <ShelfRow
            title="Top Video Games"
            items={topGames}
            onTagClick={handleTagFilter}
          />
          <ShelfRow
            title="Popular Anime"
            items={popularAnime}
            onTagClick={handleTagFilter}
          />

          {/* Live Global Browse by Category & Genre */}
          <section id="global-browse-section">
            <div className="shelf-header">
              <h2 className="shelf-title">Browse Global Catalog by Category & Genre</h2>
              <span style={{ fontSize: "12px", color: "var(--mv-text-muted)" }}>
                Live from global APIs • Personal items stay in{" "}
                <button
                  type="button"
                  style={{
                    background: "none",
                    border: "none",
                    padding: 0,
                    color: "var(--mv-accent)",
                    cursor: "pointer",
                    fontWeight: 700,
                    fontSize: "12px",
                  }}
                  onClick={() => navigate("/profile")}
                >
                  Profile / My Vault
                </button>
              </span>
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

            {browseLoading && browseItems.length === 0 ? (
              <SkeletonGrid count={6} />
            ) : browseItems.length === 0 ? (
              <div className="panel-card" style={{ textAlign: "center" }}>
                <p style={{ color: "var(--mv-text-muted)" }}>
                  No global titles found for {selectedCategory} / {selectedGenre}. Try another filter.
                </p>
              </div>
            ) : (
              <>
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
                      onFilterClick={handleTagFilter}
                    />
                  ))}
                </div>
                <div style={{ display: "flex", justifyContent: "center", marginTop: "24px" }}>
                  <button
                    type="button"
                    className="btn-secondary"
                    disabled={browseLoading}
                    onClick={() => void handleLoadMore()}
                  >
                    {browseLoading ? (
                      <>
                        <i className="fa-solid fa-spinner fa-spin" /> Loading Global Titles...
                      </>
                    ) : (
                      <>
                        <i className="fa-solid fa-plus" /> Load More Global Titles
                      </>
                    )}
                  </button>
                </div>
              </>
            )}
          </section>
        </div>
      )}

      <Modal
        open={trailerOpen}
        onClose={() => setTrailerOpen(false)}
        title={`${trailerTitle} — Official Trailer`}
        size="lg"
      >
        {trailerLoading ? (
          <p style={{ color: "var(--mv-text-muted)" }}>Loading trailer...</p>
        ) : trailerKey ? (
          <div>
            <div className="yt-iframe-wrap">
              <iframe
                src={`https://www.youtube.com/embed/${trailerKey}?autoplay=1`}
                title={`${trailerTitle} Trailer`}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
            <div style={{ display: "flex", justifyContent: "flex-end", marginTop: "10px" }}>
              <a
                href={`https://www.youtube.com/watch?v=${encodeURIComponent(trailerKey)}`}
                target="_blank"
                rel="noreferrer"
                className="btn-secondary"
                style={{ height: "34px", fontSize: "13px" }}
              >
                <i className="fa-brands fa-youtube" style={{ color: "#ff4757" }} /> Open on YouTube
              </a>
            </div>
          </div>
        ) : (
          <p style={{ color: "var(--mv-text-muted)" }}>
            Trailer unavailable right now. Open Details to view synopsis, cast, and similar titles.
          </p>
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
