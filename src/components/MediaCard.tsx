import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { makePosterFallbackSvg } from "../data/curatedCatalog";
import type { MediaStatus, MediaType } from "../types/models";

interface MediaCardProps {
  mediaType: MediaType;
  externalId: string;
  title: string;
  posterUrl: string;
  releaseYear?: string;
  status?: MediaStatus;
  liked?: boolean;
  rating?: number | null;
  dateAdded?: string;
  statusDate?: string;
  genres?: string[];
  communityScore?: number;
  editable?: boolean;
  onToggleLike?: () => void;
  onEditSave?: (updates: {
    title: string;
    mediaType: MediaType;
    status: MediaStatus;
    statusDate: string;
  }) => void;
  onDeleteRequest?: () => void;
  onFilterClick?: (val: string) => void;
}

export function MediaCard({
  mediaType,
  externalId,
  title,
  posterUrl,
  releaseYear,
  status,
  liked,
  rating,
  dateAdded,
  statusDate,
  genres,
  communityScore,
  editable = false,
  onToggleLike,
  onEditSave,
  onDeleteRequest,
  onFilterClick,
}: MediaCardProps) {
  const navigate = useNavigate();
  const [editing, setEditing] = useState(false);
  const [editTitle, setEditTitle] = useState(title);
  const [editType, setEditType] = useState<MediaType>(mediaType);
  const [editStatus, setEditStatus] = useState<MediaStatus>(status || "Watching");
  const [editDate, setEditDate] = useState(() => {
    const raw = statusDate || dateAdded || "";
    if (raw.includes("/")) {
      const parts = raw.split("/");
      if (parts.length === 3) return `${parts[2]}-${parts[1]}-${parts[0]}`;
    }
    return "";
  });

  const fallbackImg = makePosterFallbackSvg(title, mediaType);
  const [imgSrc, setImgSrc] = useState(posterUrl || fallbackImg);

  useEffect(() => {
    setImgSrc(posterUrl || fallbackImg);
  }, [posterUrl, fallbackImg]);

  const openDetails = () => {
    navigate(`/media/${encodeURIComponent(mediaType)}/${encodeURIComponent(externalId)}`);
  };

  if (editing) {
    return (
      <div className="media-card editing">
        <input
          type="text"
          className="inline-edit-input"
          value={editTitle}
          onChange={(e) => setEditTitle(e.target.value)}
        />
        <select
          className="inline-edit-select"
          value={editType}
          onChange={(e) => setEditType(e.target.value as MediaType)}
        >
          <option value="Anime">Anime</option>
          <option value="Movie">Movie</option>
          <option value="TV-Show">TV Show</option>
          <option value="Game">Game</option>
        </select>
        <select
          className="inline-edit-select"
          value={editStatus}
          onChange={(e) => setEditStatus(e.target.value as MediaStatus)}
        >
          <option value="Watching">Currently Watching</option>
          <option value="Completed">Completed</option>
          <option value="Plan to Watch">Plan to Watch</option>
        </select>
        <input
          type="date"
          className="inline-edit-input"
          value={editDate}
          onChange={(e) => setEditDate(e.target.value)}
        />
        <div className="inline-edit-actions">
          <button
            type="button"
            className="save-btn"
            onClick={() => {
              if (!editTitle.trim()) return;
              let formattedDate = statusDate || dateAdded || "";
              if (editDate) {
                const p = editDate.split("-");
                if (p.length === 3) formattedDate = `${p[2]}/${p[1]}/${p[0]}`;
              }
              onEditSave?.({
                title: editTitle.trim(),
                mediaType: editType,
                status: editStatus,
                statusDate: formattedDate,
              });
              setEditing(false);
            }}
          >
            Save
          </button>
          <button type="button" className="cancel-btn" onClick={() => setEditing(false)}>
            Cancel
          </button>
        </div>
      </div>
    );
  }

  const displayRating = rating ?? (communityScore && communityScore > 0 ? communityScore : null);

  return (
    <div className="media-card">
      <div className="card-poster-wrap" onClick={openDetails}>
        <img
          src={imgSrc}
          alt={`${title} poster`}
          className="card-poster-img"
          loading="lazy"
          onError={() => {
            if (imgSrc.includes("library_600x900_2x.jpg")) {
              setImgSrc(imgSrc.replace("library_600x900_2x.jpg", "header.jpg"));
            } else if (imgSrc !== fallbackImg) {
              setImgSrc(fallbackImg);
            }
          }}
        />
        {onToggleLike && (
          <button
            type="button"
            className={`card-action-circle like-btn ${liked ? "liked" : ""}`}
            title={liked ? "Unlike" : "Like"}
            onClick={(e: React.MouseEvent) => {
              e.stopPropagation();
              onToggleLike();
            }}
          >
            <i className={liked ? "fa-solid fa-heart" : "fa-regular fa-heart"} />
          </button>
        )}
        {editable && (
          <>
            <button
              type="button"
              className="card-action-circle edit-btn"
              title="Edit entry"
              onClick={(e: React.MouseEvent) => {
                e.stopPropagation();
                setEditing(true);
              }}
            >
              <i className="fa-solid fa-pen" />
            </button>
            <button
              type="button"
              className="card-action-circle delete-btn"
              title="Delete entry"
              onClick={(e: React.MouseEvent) => {
                e.stopPropagation();
                onDeleteRequest?.();
              }}
            >
              <i className="fa-solid fa-trash" />
            </button>
          </>
        )}
        {displayRating !== null && (
          <div className="card-rating-pill">
            <i className="fa-solid fa-star" />
            <span>{displayRating.toFixed(1)}</span>
          </div>
        )}
      </div>

      <div className="card-content">
        <h3 onClick={openDetails} title={title}>
          {title}
          {releaseYear && !title.trim().endsWith(`(${releaseYear})`) ? (
            <span style={{ color: "var(--mv-text-muted)", fontWeight: 400, fontSize: "12px" }}>
              {" "}
              ({releaseYear})
            </span>
          ) : null}
        </h3>

        <div className="card-badges-row">
          <span
            className="badge"
            onClick={() => onFilterClick?.(mediaType)}
          >
            {mediaType}
          </span>
          {status && (
            <span
              className={`badge ${
                status === "Completed"
                  ? "badge-green"
                  : status === "Watching"
                    ? "badge-yellow"
                    : "badge-blue"
              }`}
              onClick={() => onFilterClick?.(status)}
            >
              {status}
            </span>
          )}
          {genres?.slice(0, 1).map((g) => (
            <span key={g} className="badge" onClick={() => onFilterClick?.(g)}>
              {g}
            </span>
          ))}
        </div>

        {(dateAdded || statusDate) && (
          <div className="card-dates">
            <span>Added: {dateAdded || "—"}</span>
            {status === "Watching" && <span>Started: {statusDate || dateAdded}</span>}
            {status === "Completed" && <span>Completed: {statusDate || dateAdded}</span>}
          </div>
        )}
      </div>
    </div>
  );
}
