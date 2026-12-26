import { useMemo } from "react";
import type { LibraryEntry } from "../../types/models";

const RATING_BUCKETS = [0.5, 1.0, 1.5, 2.0, 2.5, 3.0, 3.5, 4.0, 4.5, 5.0];

export function StatsDashboard({ entries }: { entries: LibraryEntry[] }) {
  const stats = useMemo(() => {
    const total = entries.length;
    const completed = entries.filter((e) => e.status === "Completed").length;
    const watching = entries.filter((e) => e.status === "Watching").length;
    const plan = entries.filter((e) => e.status === "Plan to Watch").length;
    const movies = entries.filter((e) => e.mediaType === "Movie").length;
    const tvShows = entries.filter((e) => e.mediaType === "TV-Show").length;
    const anime = entries.filter((e) => e.mediaType === "Anime").length;
    const games = entries.filter((e) => e.mediaType === "Game").length;
    const liked = entries.filter((e) => e.liked).length;

    const genreCounts: Record<string, number> = {};
    entries.forEach((e) => {
      (e.genres || []).forEach((g) => {
        genreCounts[g] = (genreCounts[g] || 0) + 1;
      });
    });
    const topGenres = Object.entries(genreCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 7);
    const maxGenre = topGenres[0]?.[1] || 1;

    const ratingCounts: Record<number, number> = {};
    RATING_BUCKETS.forEach((b) => {
      ratingCounts[b] = 0;
    });
    let ratedSum = 0;
    let ratedCount = 0;
    entries.forEach((e) => {
      if (e.rating !== null && e.rating !== undefined) {
        const rounded = Math.round(e.rating * 2) / 2;
        if (ratingCounts[rounded] !== undefined) {
          ratingCounts[rounded] += 1;
        }
        ratedSum += e.rating;
        ratedCount += 1;
      }
    });
    const maxRatingBucket = Math.max(1, ...Object.values(ratingCounts));
    const avgRating = ratedCount > 0 ? ratedSum / ratedCount : 0;

    return {
      total,
      completed,
      watching,
      plan,
      movies,
      tvShows,
      anime,
      games,
      liked,
      topGenres,
      maxGenre,
      ratingCounts,
      maxRatingBucket,
      avgRating,
      ratedCount,
    };
  }, [entries]);

  return (
    <div style={{ display: "grid", gap: "24px" }}>
      <div className="stats-grid">
        <div className="stat-card">
          <h4>Total Tracked</h4>
          <span>{stats.total}</span>
        </div>
        <div className="stat-card">
          <h4>Completed</h4>
          <span style={{ color: "var(--mv-green)" }}>{stats.completed}</span>
        </div>
        <div className="stat-card">
          <h4>In Progress</h4>
          <span style={{ color: "var(--mv-yellow)" }}>{stats.watching}</span>
        </div>
        <div className="stat-card">
          <h4>Watchlist</h4>
          <span style={{ color: "var(--mv-blue)" }}>{stats.plan}</span>
        </div>
        <div className="stat-card">
          <h4>Movies</h4>
          <span>{stats.movies}</span>
        </div>
        <div className="stat-card">
          <h4>TV Shows</h4>
          <span>{stats.tvShows}</span>
        </div>
        <div className="stat-card">
          <h4>Anime</h4>
          <span>{stats.anime}</span>
        </div>
        <div className="stat-card">
          <h4>Games</h4>
          <span>{stats.games}</span>
        </div>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(290px, 1fr))",
          gap: "20px",
        }}
      >
        {/* Favorite Genres Breakdown */}
        <section className="panel-card" style={{ marginBottom: 0 }}>
          <h3 style={{ marginBottom: "14px" }}>Favorite Genres Breakdown</h3>
          {stats.topGenres.length === 0 ? (
            <p style={{ color: "var(--mv-text-muted)", fontSize: "13px" }}>
              Add or enrich titles to see your favorite genres breakdown.
            </p>
          ) : (
            <div style={{ display: "grid", gap: "10px" }}>
              {stats.topGenres.map(([genre, count]) => {
                const widthPct = Math.round((count / stats.maxGenre) * 100);
                return (
                  <div key={genre}>
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        fontSize: "13px",
                        marginBottom: "4px",
                      }}
                    >
                      <span>{genre}</span>
                      <strong>{count}</strong>
                    </div>
                    <div className="progress-track">
                      <div
                        className="progress-fill"
                        style={{
                          width: `${widthPct}%`,
                          background: "var(--mv-accent)",
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Rating Distribution Chart */}
        <section className="panel-card" style={{ marginBottom: 0 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "14px" }}>
            <h3>Rating Distribution</h3>
            <span className="badge badge-yellow">
              Avg: {stats.ratedCount > 0 ? `${stats.avgRating.toFixed(2)}★` : "—"}
            </span>
          </div>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: `repeat(${RATING_BUCKETS.length}, 1fr)`,
              gap: "6px",
              alignItems: "end",
              height: "150px",
              paddingTop: "16px",
              borderBottom: "1px solid var(--mv-border)",
            }}
          >
            {RATING_BUCKETS.map((bucket) => {
              const cnt = stats.ratingCounts[bucket] || 0;
              const hPct = cnt > 0 ? Math.max(12, Math.round((cnt / stats.maxRatingBucket) * 100)) : 4;
              return (
                <div
                  key={bucket}
                  title={`${bucket.toFixed(1)}★: ${cnt} titles`}
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    justifyContent: "flex-end",
                    height: "100%",
                    gap: "4px",
                  }}
                >
                  <span style={{ fontSize: "10px", color: "var(--mv-text-muted)" }}>
                    {cnt > 0 ? cnt : ""}
                  </span>
                  <div
                    style={{
                      width: "100%",
                      height: `${hPct}%`,
                      borderRadius: "4px 4px 0 0",
                      background:
                        cnt > 0 ? "var(--mv-yellow)" : "var(--mv-surface-elevated)",
                      transition: "height 0.3s ease",
                    }}
                  />
                </div>
              );
            })}
          </div>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: `repeat(${RATING_BUCKETS.length}, 1fr)`,
              gap: "6px",
              marginTop: "6px",
              textAlign: "center",
              fontSize: "10px",
              color: "var(--mv-text-muted)",
            }}
          >
            {RATING_BUCKETS.map((b) => (
              <span key={b}>{b}</span>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
