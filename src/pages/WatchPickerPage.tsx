import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useToast } from "../components/ui/ToastContext";
import { useAuth } from "../context/AuthContext";
import { CURATED_CATALOG, makePosterFallbackSvg } from "../data/curatedCatalog";
import { backend, subscribeRealtime } from "../services/backend";
import { mediaApi } from "../services/mediaApi";
import type {
  LibraryEntry,
  MediaItem,
  MediaType,
  UserProfile,
  WatchPoll,
  WatchPollOption,
} from "../types/models";
import {
  buildRoulettePool,
  pickRouletteCandidate,
  tallyPollVotes,
} from "../utils/tasteMatch";

export function WatchPickerPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [friends, setFriends] = useState<UserProfile[]>([]);
  const [selectedFriends, setSelectedFriends] = useState<string[]>([]);
  const [typeFilter, setTypeFilter] = useState<MediaType | "All">("All");
  const [genreFilter, setGenreFilter] = useState("All");
  const [spinning, setSpinning] = useState(false);
  const [winner, setWinner] = useState<MediaItem | null>(null);

  const [polls, setPolls] = useState<WatchPoll[]>([]);
  const [pollTitle, setPollTitle] = useState("Friday Night Watch Poll");
  const [pollSlotSearch, setPollSlotSearch] = useState(["", "", ""]);
  const [pollSlotResults, setPollSlotResults] = useState<MediaItem[][]>([[], [], []]);
  const [pollOptions, setPollOptions] = useState<WatchPollOption[]>(() =>
    CURATED_CATALOG.slice(0, 3).map((m) => ({
      mediaKey: m.mediaKey,
      title: m.title,
      mediaType: m.mediaType,
      posterUrl: m.posterUrl,
    })),
  );

  const load = async () => {
    const [allProfs, allPolls] = await Promise.all([
      backend.listAllProfiles(),
      backend.getWatchPolls(),
    ]);
    setPolls(allPolls);
    const others = allProfs.filter((p) => p.id !== user?.id);
    setFriends(others);
    if (selectedFriends.length === 0 && others.length > 0) {
      setSelectedFriends([others[0].id]);
    }
  };

  useEffect(() => {
    void load();
    return subscribeRealtime(() => {
      void load();
    });
  }, [user]);

  const handleSpinRoulette = async () => {
    setSpinning(true);
    const participantIds = [user?.id, ...selectedFriends].filter(Boolean) as string[];
    const libs: LibraryEntry[][] = await Promise.all(
      participantIds.map((pid) => backend.getUserLibrary(pid)),
    );
    const catalog = mediaApi.getAllKnownMedia();
    const pool = buildRoulettePool({
      libraries: libs,
      catalog: catalog.length ? catalog : CURATED_CATALOG,
      mediaTypeFilter: typeFilter,
      genreFilter,
    });

    window.setTimeout(() => {
      const picked = pickRouletteCandidate(pool);
      setWinner(picked);
      setSpinning(false);
      if (picked) showToast(`Tonight's Pick: ${picked.title}!`);
      else showToast("No titles match those filters.", "info");
    }, 450);
  };

  const handleCreatePoll = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      navigate("/auth");
      return;
    }
    if (pollOptions.length !== 3) {
      showToast("Pick exactly 3 titles for the Watch Night Poll.", "error");
      return;
    }
    if (new Set(pollOptions.map((o) => o.mediaKey)).size !== 3) {
      showToast("Please pick 3 distinct titles for the poll.", "error");
      return;
    }
    await backend.createWatchPoll({
      creatorId: user.id,
      title: pollTitle,
      participantIds: [user.id, ...selectedFriends],
      options: pollOptions,
    });
    await load();
    showToast("3-Option Watch Night Poll launched!");
  };

  const knownMedia = mediaApi.getAllKnownMedia();
  const catalogPool = knownMedia.length ? knownMedia : CURATED_CATALOG;
  const genres = Array.from(
    new Set(catalogPool.flatMap((m) => m.genres)),
  ).sort();

  return (
    <main className="container">
      <div className="shelf-header" style={{ marginBottom: "20px" }}>
        <h1 className="shelf-title">What Should We Watch / Play?</h1>
      </div>

      {/* Friend & Filter Selector */}
      <section className="panel-card">
        <h3 style={{ marginBottom: "10px" }}>1. Pick Friends Joining Tonight</h3>
        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", marginBottom: "16px" }}>
          {friends.map((f) => {
            const active = selectedFriends.includes(f.id);
            return (
              <button
                key={f.id}
                type="button"
                className={`tab-btn ${active ? "active" : ""}`}
                onClick={() =>
                  setSelectedFriends((prev) =>
                    active ? prev.filter((id) => id !== f.id) : [...prev, f.id],
                  )
                }
              >
                @{f.username}
              </button>
            );
          })}
        </div>

        <div style={{ display: "flex", gap: "12px", flexWrap: "wrap", alignItems: "center" }}>
          <select
            className="mv-select"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as MediaType | "All")}
          >
            <option value="All">All Media Types</option>
            <option value="Movie">Movies</option>
            <option value="TV-Show">TV Shows</option>
            <option value="Anime">Anime</option>
            <option value="Game">Games</option>
          </select>

          <select
            className="mv-select"
            value={genreFilter}
            onChange={(e) => setGenreFilter(e.target.value)}
          >
            <option value="All">All Genres</option>
            {genres.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>

          <button
            type="button"
            id="spin-roulette-btn"
            className="btn-primary"
            disabled={spinning}
            onClick={() => void handleSpinRoulette()}
          >
            <i className={`fa-solid fa-dice ${spinning ? "fa-spin" : ""}`} />
            {spinning ? "Spinning..." : "Spin Smart Roulette"}
          </button>
        </div>

        {winner && (
          <div
            className="panel-card"
            style={{
              marginTop: "18px",
              marginBottom: 0,
              borderLeft: "5px solid var(--mv-green)",
              display: "flex",
              gap: "16px",
              alignItems: "center",
              flexWrap: "wrap",
            }}
          >
            <img
              src={winner.posterUrl || makePosterFallbackSvg(winner.title, winner.mediaType)}
              alt={winner.title}
              style={{ width: "86px", height: "126px", objectFit: "cover", borderRadius: "8px" }}
            />
            <div style={{ flex: 1 }}>
              <span className="badge badge-green">ROULETTE WINNER</span>
              <h2 style={{ marginTop: "6px" }}>{winner.title}</h2>
              <p style={{ color: "var(--mv-text-muted)", fontSize: "13px", marginTop: "4px" }}>
                {winner.mediaType} • {winner.genres.join(", ")}
              </p>
              <button
                type="button"
                className="btn-secondary"
                style={{ marginTop: "10px" }}
                onClick={() =>
                  navigate(
                    `/media/${encodeURIComponent(winner.mediaType)}/${encodeURIComponent(winner.externalId)}`,
                  )
                }
              >
                Open Title & Trailer
              </button>
            </div>
          </div>
        )}
      </section>

      {/* 3-Option Watch Night Poll */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(310px, 1fr))",
          gap: "20px",
        }}
      >
        <section className="panel-card" style={{ marginBottom: 0 }}>
          <h3 style={{ marginBottom: "12px" }}>Create 3-Option Watch Night Poll</h3>
          <form onSubmit={(e) => void handleCreatePoll(e)} style={{ display: "grid", gap: "12px" }}>
            <input
              type="text"
              className="mv-input"
              value={pollTitle}
              onChange={(e) => setPollTitle(e.target.value)}
              placeholder="Poll title..."
              required
            />
            {[0, 1, 2].map((slot) => (
              <div key={slot} style={{ position: "relative" }}>
                <div style={{ fontSize: "12px", color: "var(--mv-text-muted)", marginBottom: "4px" }}>
                  Option {slot + 1}: <strong>{pollOptions[slot]?.title}</strong> ({pollOptions[slot]?.mediaType})
                </div>
                <input
                  type="text"
                  className="mv-input"
                  style={{ width: "100%", height: "36px" }}
                  placeholder={`Search global catalog to replace Option ${slot + 1}...`}
                  value={pollSlotSearch[slot]}
                  onChange={(e) => {
                    const q = e.target.value;
                    setPollSlotSearch((prev) => {
                      const next = [...prev];
                      next[slot] = q;
                      return next;
                    });
                    if (q.trim().length >= 2) {
                      void mediaApi.searchMedia(q.trim(), "All").then((res) => {
                        setPollSlotResults((prev) => {
                          const next = [...prev];
                          next[slot] = res.slice(0, 5);
                          return next;
                        });
                      });
                    } else {
                      setPollSlotResults((prev) => {
                        const next = [...prev];
                        next[slot] = [];
                        return next;
                      });
                    }
                  }}
                />
                {pollSlotResults[slot]?.length > 0 && (
                  <ul className="suggestions-list">
                    {pollSlotResults[slot].map((m) => (
                      <li
                        key={m.mediaKey}
                        onClick={() => {
                          setPollOptions((prev) => {
                            const next = [...prev];
                            next[slot] = {
                              mediaKey: m.mediaKey,
                              title: m.title,
                              mediaType: m.mediaType,
                              posterUrl: m.posterUrl,
                            };
                            return next;
                          });
                          setPollSlotSearch((prev) => {
                            const next = [...prev];
                            next[slot] = "";
                            return next;
                          });
                          setPollSlotResults((prev) => {
                            const next = [...prev];
                            next[slot] = [];
                            return next;
                          });
                        }}
                      >
                        <img
                          src={m.posterUrl || makePosterFallbackSvg(m.title, m.mediaType)}
                          alt={m.title}
                        />
                        <span>
                          {m.title} <small style={{ opacity: 0.7 }}>({m.mediaType})</small>
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
            <button type="submit" className="btn-primary">
              Launch 3-Option Poll
            </button>
          </form>
        </section>

        <section style={{ display: "grid", gap: "14px" }}>
          {polls.map((poll) => {
            const tallies = tallyPollVotes(poll);
            const myVote = user ? poll.votes[user.id] : undefined;
            const totalVotes = Object.keys(poll.votes).length;
            return (
              <div key={poll.id} className="panel-card" style={{ marginBottom: 0 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px" }}>
                  <h3>{poll.title}</h3>
                  <span className="badge">{totalVotes} votes</span>
                </div>
                <div style={{ display: "grid", gap: "10px" }}>
                  {tallies.map((opt) => {
                    const isMine = myVote === opt.mediaKey;
                    return (
                      <button
                        key={opt.mediaKey}
                        type="button"
                        onClick={async () => {
                          if (!user) {
                            navigate("/auth");
                            return;
                          }
                          await backend.voteWatchPoll(poll.id, user.id, opt.mediaKey);
                          await load();
                          showToast(`Voted for ${opt.title}!`);
                        }}
                        style={{
                          textAlign: "left",
                          padding: "10px 12px",
                          borderRadius: "8px",
                          border: isMine
                            ? "2px solid var(--mv-accent)"
                            : "1px solid var(--mv-border-strong)",
                          background: "var(--mv-surface-elevated)",
                          color: "var(--mv-text)",
                          cursor: "pointer",
                        }}
                      >
                        <div style={{ display: "flex", justifyContent: "space-between", fontSize: "13px", marginBottom: "6px" }}>
                          <strong>
                            {opt.title} <small style={{ opacity: 0.7 }}>({opt.mediaType})</small>
                          </strong>
                          <span>
                            {opt.count} ({opt.percent}%)
                          </span>
                        </div>
                        <div className="progress-track">
                          <div className="progress-fill" style={{ width: `${opt.percent}%` }} />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </section>
      </div>
    </main>
  );
}
