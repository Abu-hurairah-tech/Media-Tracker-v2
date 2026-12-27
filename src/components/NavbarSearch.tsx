import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { makePosterFallbackSvg } from "../data/curatedCatalog";
import { backend } from "../services/backend";
import { mediaApi } from "../services/mediaApi";
import { makeAvatarSvg } from "../services/sandboxSeed";
import type { MediaItem, MediaType, PersonProfile, UserProfile } from "../types/models";

type SearchTab = "All" | "Movie" | "TV-Show" | "Anime" | "Game" | "Actors" | "Users";

export function NavbarSearch() {
  const navigate = useNavigate();
  const wrapperRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const searchSeqRef = useRef(0);

  const [expanded, setExpanded] = useState(false);
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState<SearchTab>("All");
  const [loading, setLoading] = useState(false);
  const [mediaResults, setMediaResults] = useState<MediaItem[]>([]);
  const [peopleResults, setPeopleResults] = useState<PersonProfile[]>([]);
  const [userResults, setUserResults] = useState<UserProfile[]>([]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setExpanded(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  useEffect(() => {
    const q = query.trim();
    const seq = ++searchSeqRef.current;
    if (q.length < 2) {
      setMediaResults([]);
      setPeopleResults([]);
      setUserResults([]);
      setLoading(false);
      return;
    }

    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        const isUserHandle = q.startsWith("@");
        const mediaFilter: MediaType | "All" =
          tab === "Movie" || tab === "TV-Show" || tab === "Anime" || tab === "Game"
            ? tab
            : "All";
        const [mRes, pRes, uRes] = await Promise.all([
          isUserHandle || tab === "Actors" || tab === "Users"
            ? Promise.resolve([])
            : mediaApi.searchMedia(q, mediaFilter),
          !isUserHandle && (tab === "All" || tab === "Actors")
            ? mediaApi.searchPeople(q)
            : Promise.resolve([]),
          tab === "All" || tab === "Users" || isUserHandle
            ? backend.searchProfiles(q)
            : Promise.resolve([]),
        ]);
        if (searchSeqRef.current !== seq) return;
        setMediaResults(mRes.slice(0, 8));
        setPeopleResults(pRes.slice(0, 5));
        setUserResults(uRes.slice(0, 5));
      } finally {
        if (searchSeqRef.current === seq) {
          setLoading(false);
        }
      }
    }, 300);

    return () => window.clearTimeout(timer);
  }, [query, tab]);

  const showDropdown = expanded && query.trim().length >= 2;

  return (
    <div className="search-container" ref={wrapperRef}>
      <div className={`search-wrapper ${expanded ? "active" : ""}`}>
        <input
          ref={inputRef}
          type="text"
          id="universal-search-input"
          className="search-input"
          placeholder="Search movies, games, actors, @users..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          autoComplete="off"
        />
        <button
          type="button"
          className="search-icon-btn"
          title="Universal Search"
          aria-label="Universal Search"
          onClick={() => {
            const next = !expanded;
            setExpanded(next);
            if (next) {
              window.setTimeout(() => inputRef.current?.focus(), 60);
            } else {
              setQuery("");
            }
          }}
        >
          <i className="fa-solid fa-magnifying-glass" />
        </button>
      </div>

      {showDropdown && (
        <div className="universal-search-dropdown">
          <div className="search-tabs-row">
            {(["All", "Movie", "TV-Show", "Anime", "Game", "Actors", "Users"] as SearchTab[]).map(
              (t) => (
                <button
                  key={t}
                  type="button"
                  className={`search-tab-pill ${tab === t ? "active" : ""}`}
                  onClick={() => setTab(t)}
                >
                  {t === "Users" ? "@Users" : t}
                </button>
              ),
            )}
          </div>

          {loading && mediaResults.length === 0 && peopleResults.length === 0 && userResults.length === 0 ? (
            <div style={{ padding: "12px", fontSize: "13px", color: "var(--mv-text-muted)" }}>
              Searching across TMDB, Jikan, TVmaze, Games & Friends...
            </div>
          ) : (
            <div style={{ display: "grid", gap: "6px" }}>
              {userResults.length > 0 && (
                <div>
                  <div style={{ fontSize: "11px", color: "var(--mv-accent)", fontWeight: 700, margin: "4px 6px" }}>
                    FRIENDS & USERS
                  </div>
                  {userResults.map((u) => {
                    const fallbackAvatar = makeAvatarSvg(u.username.slice(0, 2).toUpperCase(), "#3498db");
                    return (
                      <div
                        key={u.id}
                        className="search-result-row"
                        onClick={() => {
                          setExpanded(false);
                          navigate(`/u/${encodeURIComponent(u.username)}`);
                        }}
                      >
                        <img
                          src={u.avatarUrl || fallbackAvatar}
                          alt={u.username}
                          className="search-result-thumb round"
                          onError={(e) => {
                            e.currentTarget.src = fallbackAvatar;
                          }}
                        />
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <div style={{ fontWeight: 700, fontSize: "14px", color: "var(--mv-text)" }}>
                            {u.displayName}
                          </div>
                          <div style={{ fontSize: "12px", color: "var(--mv-text-muted)" }}>
                            @{u.username} • {u.privacyLevel === "friends_only" ? "Friends-Only" : "Public"}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {peopleResults.length > 0 && (
                <div>
                  <div style={{ fontSize: "11px", color: "var(--mv-blue)", fontWeight: 700, margin: "4px 6px" }}>
                    ACTORS & CREATORS
                  </div>
                  {peopleResults.map((p) => {
                    const fallbackPerson = makeAvatarSvg(p.name.slice(0, 2).toUpperCase(), "#8e44ad");
                    return (
                      <div
                        key={p.personId}
                        className="search-result-row"
                        onClick={() => {
                          setExpanded(false);
                          navigate(`/person/${encodeURIComponent(p.personId)}`);
                        }}
                      >
                        <img
                          src={p.photoUrl || fallbackPerson}
                          alt={p.name}
                          className="search-result-thumb round"
                          onError={(e) => {
                            e.currentTarget.src = fallbackPerson;
                          }}
                        />
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <div style={{ fontWeight: 700, fontSize: "14px", color: "var(--mv-text)" }}>
                            {p.name}
                          </div>
                          <div style={{ fontSize: "12px", color: "var(--mv-text-muted)" }}>
                            {p.department}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {mediaResults.length > 0 && (
                <div>
                  <div style={{ fontSize: "11px", color: "var(--mv-green)", fontWeight: 700, margin: "4px 6px" }}>
                    MEDIA TITLES
                  </div>
                  {mediaResults.map((m) => {
                    const fallbackPoster = makePosterFallbackSvg(m.title, m.mediaType);
                    return (
                      <div
                        key={m.mediaKey}
                        className="search-result-row"
                        onClick={() => {
                          setExpanded(false);
                          navigate(
                            `/media/${encodeURIComponent(m.mediaType)}/${encodeURIComponent(m.externalId)}`,
                          );
                        }}
                      >
                        <img
                          src={m.posterUrl || fallbackPoster}
                          alt={m.title}
                          className="search-result-thumb"
                          onError={(e) => {
                            e.currentTarget.src = fallbackPoster;
                          }}
                        />
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <div style={{ fontWeight: 700, fontSize: "14px", color: "var(--mv-text)" }}>
                            {m.title}
                          </div>
                          <div style={{ fontSize: "12px", color: "var(--mv-text-muted)" }}>
                            {m.mediaType} {m.releaseYear ? `• ${m.releaseYear}` : ""}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {!loading &&
                mediaResults.length === 0 &&
                peopleResults.length === 0 &&
                userResults.length === 0 && (
                  <div style={{ padding: "14px", textAlign: "center", color: "var(--mv-text-muted)", fontSize: "13px" }}>
                    No matches found for &ldquo;{query}&rdquo;.
                  </div>
                )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
