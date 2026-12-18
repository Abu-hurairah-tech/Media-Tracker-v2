import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { MediaCard } from "../components/MediaCard";
import { SkeletonGrid } from "../components/ui/SkeletonCard";
import { mediaApi } from "../services/mediaApi";
import { makeAvatarSvg } from "../services/sandboxSeed";
import type { MediaType, PersonProfile } from "../types/models";

export function PersonDetailPage() {
  const { personId } = useParams();
  const decodedId = decodeURIComponent(personId || "");
  const navigate = useNavigate();

  const [person, setPerson] = useState<PersonProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [typeFilter, setTypeFilter] = useState<MediaType | "All">("All");
  const [sortBy, setSortBy] = useState<"popularity" | "date">("popularity");

  useEffect(() => {
    let active = true;
    setLoading(true);
    mediaApi
      .getPersonDetails(decodedId)
      .then((res) => {
        if (active) setPerson(res);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [decodedId]);

  const filteredCredits = useMemo(() => {
    if (!person) return [];
    return person.credits
      .filter((c) => typeFilter === "All" || c.mediaType === typeFilter)
      .sort((a, b) => {
        if (sortBy === "date") {
          return (b.releaseYear || "0000").localeCompare(a.releaseYear || "0000");
        }
        return b.popularity - a.popularity;
      });
  }, [person, typeFilter, sortBy]);

  if (loading) {
    return (
      <main className="container">
        <SkeletonGrid count={4} />
      </main>
    );
  }

  if (!person) {
    return (
      <main className="container">
        <section className="panel-card">
          <h3>Actor / Creator profile not found</h3>
          <button type="button" className="btn-secondary" style={{ marginTop: "12px" }} onClick={() => navigate(-1)}>
            Go Back
          </button>
        </section>
      </main>
    );
  }

  return (
    <main className="container">
      <section className="panel-card" style={{ display: "flex", gap: "24px", flexWrap: "wrap", alignItems: "flex-start" }}>
        <img
          src={person.photoUrl || makeAvatarSvg(person.name.slice(0, 2).toUpperCase(), "#8e44ad")}
          alt={person.name}
          style={{
            width: "180px",
            height: "240px",
            objectFit: "cover",
            borderRadius: "10px",
            border: "2px solid var(--mv-accent)",
          }}
        />
        <div style={{ flex: 1, minWidth: "240px", display: "grid", gap: "10px" }}>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", alignItems: "center" }}>
            <span className="badge badge-active">{person.department}</span>
            {person.birthday && <span className="badge">Born: {person.birthday}</span>}
            {person.birthplace && <span className="badge">{person.birthplace}</span>}
          </div>
          <h1 style={{ fontSize: "2rem", fontWeight: 800 }}>{person.name}</h1>
          <p style={{ color: "var(--mv-text-muted)", lineHeight: 1.65 }}>
            {person.biography || "Artist biography unavailable."}
          </p>
        </div>
      </section>

      <section>
        <div className="shelf-header">
          <h2 className="shelf-title">
            Filmography & Voice Credits ({filteredCredits.length})
          </h2>
          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center" }}>
            {(["All", "Movie", "TV-Show", "Anime", "Game"] as const).map((t) => (
              <button
                key={t}
                type="button"
                className={`badge ${typeFilter === t ? "badge-active" : ""}`}
                onClick={() => setTypeFilter(t)}
              >
                {t}
              </button>
            ))}
            <select
              className="mv-select"
              style={{ height: "34px" }}
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as "popularity" | "date")}
            >
              <option value="popularity">Sort: Popularity</option>
              <option value="date">Sort: Release Date</option>
            </select>
          </div>
        </div>

        <div className="gallery">
          {filteredCredits.map((c) => (
            <MediaCard
              key={`${c.mediaKey}-${c.role}`}
              mediaType={c.mediaType}
              externalId={c.externalId}
              title={c.title}
              posterUrl={c.posterUrl}
              releaseYear={c.releaseYear}
              genres={[c.role]}
            />
          ))}
        </div>
      </section>
    </main>
  );
}
