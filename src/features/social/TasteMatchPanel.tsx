import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { makePosterFallbackSvg } from "../../data/curatedCatalog";
import type { LibraryEntry, UserProfile } from "../../types/models";
import { calculateTasteMatch } from "../../utils/tasteMatch";

interface TasteMatchPanelProps {
  viewer: UserProfile;
  target: UserProfile;
  viewerLibrary: LibraryEntry[];
  targetLibrary: LibraryEntry[];
}

export function TasteMatchPanel({
  viewer,
  target,
  viewerLibrary,
  targetLibrary,
}: TasteMatchPanelProps) {
  const navigate = useNavigate();
  const match = useMemo(
    () => calculateTasteMatch(viewerLibrary, targetLibrary),
    [viewerLibrary, targetLibrary],
  );

  const ringColor =
    match.compatibilityPercent >= 75
      ? "var(--mv-green)"
      : match.compatibilityPercent >= 45
        ? "var(--mv-yellow)"
        : "var(--mv-accent)";

  return (
    <section
      className="panel-card"
      style={{ borderTop: "4px solid var(--mv-blue)" }}
    >
      <div
        style={{
          display: "flex",
          gap: "20px",
          alignItems: "center",
          flexWrap: "wrap",
          marginBottom: "18px",
        }}
      >
        <div
          className="taste-ring"
          style={{
            border: `5px solid ${ringColor}`,
            color: ringColor,
          }}
        >
          {match.compatibilityPercent}%
        </div>
        <div style={{ flex: 1, minWidth: "220px" }}>
          <h2 style={{ fontSize: "1.25rem", marginBottom: "4px" }}>
            Taste Match with @{target.username}
          </h2>
          <p style={{ color: "var(--mv-text-muted)", fontSize: "13px" }}>
            Calculated from {match.sharedCount} shared titles, rating alignment, and favorite genres between @{viewer.username} & @{target.username}.
          </p>
        </div>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
          gap: "14px",
        }}
      >
        {/* Titles You Both Love */}
        <div className="stat-card" style={{ textAlign: "left" }}>
          <h4 style={{ color: "var(--mv-green)", fontWeight: 700, marginBottom: "10px" }}>
            ❤️ Titles You Both Love ({match.bothLove.length})
          </h4>
          {match.bothLove.length === 0 ? (
            <p style={{ fontSize: "12px", color: "var(--mv-text-muted)" }}>
              No overlapping 4★+ titles yet.
            </p>
          ) : (
            <div style={{ display: "grid", gap: "8px" }}>
              {match.bothLove.map((item) => {
                const extId = item.mediaKey.split(":")[1] || item.mediaKey;
                return (
                  <div
                    key={item.mediaKey}
                    style={{ display: "flex", alignItems: "center", gap: "8px", cursor: "pointer" }}
                    onClick={() => navigate(`/media/${encodeURIComponent(item.mediaType)}/${encodeURIComponent(extId)}`)}
                  >
                    <img
                      src={item.posterUrl || makePosterFallbackSvg(item.title, item.mediaType)}
                      alt={item.title}
                      style={{ width: "28px", height: "40px", objectFit: "cover", borderRadius: "4px" }}
                    />
                    <div style={{ fontSize: "12px" }}>
                      <strong>{item.title}</strong>
                      <div style={{ color: "var(--mv-yellow)" }}>
                        {item.viewerRating ? `${item.viewerRating}★` : "Liked"} vs{" "}
                        {item.targetRating ? `${item.targetRating}★` : "Liked"}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Biggest Disagreements */}
        <div className="stat-card" style={{ textAlign: "left" }}>
          <h4 style={{ color: "var(--mv-accent)", fontWeight: 700, marginBottom: "10px" }}>
            ⚡ Biggest Disagreements ({match.disagreements.length})
          </h4>
          {match.disagreements.length === 0 ? (
            <p style={{ fontSize: "12px", color: "var(--mv-text-muted)" }}>
              No major rating clashes yet!
            </p>
          ) : (
            <div style={{ display: "grid", gap: "8px" }}>
              {match.disagreements.map((item) => {
                const extId = item.mediaKey.split(":")[1] || item.mediaKey;
                return (
                  <div
                    key={item.mediaKey}
                    style={{ display: "flex", alignItems: "center", gap: "8px", cursor: "pointer" }}
                    onClick={() => navigate(`/media/${encodeURIComponent(item.mediaType)}/${encodeURIComponent(extId)}`)}
                  >
                    <img
                      src={item.posterUrl || makePosterFallbackSvg(item.title, item.mediaType)}
                      alt={item.title}
                      style={{ width: "28px", height: "40px", objectFit: "cover", borderRadius: "4px" }}
                    />
                    <div style={{ fontSize: "12px" }}>
                      <strong>{item.title}</strong>
                      <div style={{ color: "var(--mv-text-muted)" }}>
                        You: {item.viewerRating?.toFixed(1)}★ • @{target.username}:{" "}
                        {item.targetRating?.toFixed(1)}★
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Shared Watchlist */}
        <div className="stat-card" style={{ textAlign: "left" }}>
          <h4 style={{ color: "var(--mv-blue)", fontWeight: 700, marginBottom: "10px" }}>
            📌 Shared Watchlist ({match.sharedWatchlist.length})
          </h4>
          {match.sharedWatchlist.length === 0 ? (
            <p style={{ fontSize: "12px", color: "var(--mv-text-muted)" }}>
              No overlapping Watchlist titles yet.
            </p>
          ) : (
            <div style={{ display: "grid", gap: "8px" }}>
              {match.sharedWatchlist.map((item) => {
                const extId = item.mediaKey.split(":")[1] || item.mediaKey;
                return (
                  <div
                    key={item.mediaKey}
                    style={{ display: "flex", alignItems: "center", gap: "8px", cursor: "pointer" }}
                    onClick={() => navigate(`/media/${encodeURIComponent(item.mediaType)}/${encodeURIComponent(extId)}`)}
                  >
                    <img
                      src={item.posterUrl || makePosterFallbackSvg(item.title, item.mediaType)}
                      alt={item.title}
                      style={{ width: "28px", height: "40px", objectFit: "cover", borderRadius: "4px" }}
                    />
                    <div style={{ fontSize: "12px" }}>
                      <strong>{item.title}</strong>
                      <div style={{ color: "var(--mv-text-muted)" }}>{item.mediaType}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
