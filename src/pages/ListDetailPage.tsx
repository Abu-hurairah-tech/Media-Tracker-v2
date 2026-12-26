import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Modal } from "../components/ui/Modal";
import { useToast } from "../components/ui/ToastContext";
import { useAuth } from "../context/AuthContext";
import { makePosterFallbackSvg } from "../data/curatedCatalog";
import { backend, subscribeRealtime } from "../services/backend";
import { mediaApi } from "../services/mediaApi";
import type {
  CustomList,
  LightweightMediaRef,
  ListItem,
  MediaItem,
  UserProfile,
} from "../types/models";
import { splitMediaKey } from "../types/models";

export function ListDetailPage() {
  const { listId } = useParams();
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [list, setList] = useState<CustomList | null>(null);
  const [items, setItems] = useState<ListItem[]>([]);
  const [mediaMap, setMediaMap] = useState<Record<string, LightweightMediaRef | MediaItem>>({});
  const [profiles, setProfiles] = useState<Record<string, UserProfile>>({});
  const [addQuery, setAddQuery] = useState("");
  const [searchResults, setSearchResults] = useState<MediaItem[]>([]);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const load = async () => {
    if (!listId) return;
    const [allLists, listItems, allProfs] = await Promise.all([
      backend.getLists(),
      backend.getListItems(listId),
      backend.listAllProfiles(),
    ]);
    const found = allLists.find((l) => l.id === listId) || null;
    setList(found);
    setItems(listItems);

    const pMap: Record<string, UserProfile> = {};
    allProfs.forEach((p) => {
      pMap[p.id] = p;
    });
    setProfiles(pMap);

    const mMap: Record<string, LightweightMediaRef | MediaItem> = {};
    await Promise.all(
      listItems.map(async (li) => {
        const cached = await backend.getCachedMedia(li.mediaKey);
        if (cached) {
          mMap[li.mediaKey] = cached;
        } else {
          const parsed = splitMediaKey(li.mediaKey);
          const det = await mediaApi.getMediaDetails(parsed.mediaType, parsed.externalId);
          if (det) mMap[li.mediaKey] = det;
        }
      }),
    );
    setMediaMap(mMap);
  };

  useEffect(() => {
    void load();
    return subscribeRealtime(() => {
      void load();
    });
  }, [listId]);

  useEffect(() => {
    if (addQuery.trim().length < 2) {
      setSearchResults([]);
      return;
    }
    const t = window.setTimeout(async () => {
      const res = await mediaApi.searchMedia(addQuery, "All");
      setSearchResults(res.slice(0, 5));
    }, 300);
    return () => window.clearTimeout(t);
  }, [addQuery]);

  if (!list) {
    return (
      <main className="container">
        <section className="panel-card">
          <h3>Playlist not found</h3>
          <button type="button" className="btn-secondary" style={{ marginTop: "12px" }} onClick={() => navigate("/lists")}>
            Back to Lists
          </button>
        </section>
      </main>
    );
  }

  const canEdit =
    Boolean(user) &&
    (list.ownerId === user?.id ||
      (list.isCollaborative && list.collaboratorIds.includes(user?.id || "")));

  const handleUpvote = async (itemId: string) => {
    if (!user) {
      navigate("/auth");
      return;
    }
    await backend.toggleListItemUpvote(itemId, user.id);
    await load();
  };

  const handleAddMedia = async (m: MediaItem) => {
    if (!user) return;
    await backend.addItemToList(list.id, m, user.id);
    setAddQuery("");
    setSearchResults([]);
    showToast(`Added "${m.title}" to ${list.title}!`);
    await load();
  };

  return (
    <main className="container">
      <section className="panel-card" style={{ borderTop: "4px solid var(--mv-accent)" }}>
        <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "12px" }}>
          <div>
            <div style={{ display: "flex", gap: "8px", alignItems: "center", marginBottom: "6px" }}>
              <span className={`badge ${list.isCollaborative ? "badge-green" : ""}`}>
                {list.isCollaborative ? "Collaborative Queue" : "Curated List"}
              </span>
              <span style={{ fontSize: "12px", color: "var(--mv-text-muted)" }}>
                Owner: @{profiles[list.ownerId]?.username || "member"}
              </span>
            </div>
            <h1 style={{ fontSize: "1.8rem", fontWeight: 800 }}>{list.title}</h1>
            <p style={{ color: "var(--mv-text-muted)", marginTop: "6px" }}>{list.description}</p>
          </div>

          <div style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
            {user && list.ownerId !== user.id && (
              <button
                type="button"
                className="btn-secondary"
                onClick={async () => {
                  const cloned = await backend.cloneList(list.id, user.id);
                  showToast("Cloned list!");
                  navigate(`/lists/${cloned.id}`);
                }}
              >
                <i className="fa-solid fa-clone" /> Clone List
              </button>
            )}
            {user && list.ownerId === user.id && (
              <button
                type="button"
                className="btn-ghost"
                style={{ color: "var(--mv-accent)" }}
                onClick={() => setDeleteOpen(true)}
              >
                <i className="fa-solid fa-trash" /> Delete List
              </button>
            )}
          </div>
        </div>

        {canEdit && (
          <div style={{ marginTop: "18px", position: "relative" }}>
            <input
              type="text"
              className="mv-input"
              style={{ width: "100%" }}
              placeholder="Search any movie, show, anime, or game to add to this playlist..."
              value={addQuery}
              onChange={(e) => setAddQuery(e.target.value)}
            />
            {searchResults.length > 0 && (
              <ul className="suggestions-list">
                {searchResults.map((m) => (
                  <li key={m.mediaKey} onClick={() => void handleAddMedia(m)}>
                    <img
                      src={m.posterUrl || makePosterFallbackSvg(m.title, m.mediaType)}
                      alt={m.title}
                    />
                    <span>
                      + Add <strong>{m.title}</strong> ({m.mediaType})
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </section>

      <div style={{ display: "grid", gap: "12px" }}>
        {items.length === 0 ? (
          <div className="panel-card">
            <p style={{ color: "var(--mv-text-muted)" }}>No titles in this playlist yet.</p>
          </div>
        ) : (
          items.map((item, idx) => {
            const media = mediaMap[item.mediaKey];
            const parsed = splitMediaKey(item.mediaKey);
            const mt = parsed.mediaType;
            const extId = parsed.externalId;
            const upvoted = user ? item.upvoteUserIds.includes(user.id) : false;
            return (
              <div
                key={item.id}
                className="panel-card"
                style={{
                  marginBottom: 0,
                  display: "flex",
                  alignItems: "center",
                  gap: "16px",
                  flexWrap: "wrap",
                }}
              >
                <div style={{ fontSize: "1.2rem", fontWeight: 800, color: "var(--mv-accent)", width: "28px" }}>
                  #{idx + 1}
                </div>
                <img
                  src={
                    media?.posterUrl ||
                    makePosterFallbackSvg(media?.title || item.mediaKey, (mt as MediaItem["mediaType"]) || "Movie")
                  }
                  alt={media?.title || item.mediaKey}
                  style={{ width: "54px", height: "80px", objectFit: "cover", borderRadius: "6px", cursor: "pointer" }}
                  onClick={() => navigate(`/media/${encodeURIComponent(mt)}/${encodeURIComponent(extId)}`)}
                />
                <div style={{ flex: 1, minWidth: "180px" }}>
                  <div
                    style={{ fontWeight: 700, fontSize: "1rem", cursor: "pointer" }}
                    onClick={() => navigate(`/media/${encodeURIComponent(mt)}/${encodeURIComponent(extId)}`)}
                  >
                    {media?.title || item.mediaKey}
                  </div>
                  <div style={{ fontSize: "12px", color: "var(--mv-text-muted)" }}>
                    {mt} • Added by @{profiles[item.addedBy]?.username || "member"}
                    {item.note ? ` — "${item.note}"` : ""}
                  </div>
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <button
                    type="button"
                    className={`reaction-pill ${upvoted ? "active" : ""}`}
                    onClick={() => void handleUpvote(item.id)}
                  >
                    <i className="fa-solid fa-arrow-up" /> Upvote ({item.upvoteUserIds.length})
                  </button>
                  {(user?.id === item.addedBy || user?.id === list.ownerId) && (
                    <button
                      type="button"
                      className="btn-ghost"
                      onClick={async () => {
                        await backend.removeItemFromList(item.id);
                        await load();
                      }}
                    >
                      Remove
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      <Modal
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title="Delete Playlist?"
      >
        <p style={{ color: "var(--mv-text-muted)", marginBottom: "18px" }}>
          Are you sure you want to permanently delete <strong>{list.title}</strong> and all of its entries?
        </p>
        <div style={{ display: "flex", gap: "12px", justifyContent: "flex-end" }}>
          <button type="button" className="cancel-btn" onClick={() => setDeleteOpen(false)}>
            Cancel
          </button>
          <button
            type="button"
            className="btn-primary"
            onClick={async () => {
              if (!user) return;
              await backend.deleteList(user.id, list.id);
              setDeleteOpen(false);
              showToast(`Deleted "${list.title}".`);
              navigate("/lists");
            }}
          >
            Yes, Delete
          </button>
        </div>
      </Modal>
    </main>
  );
}
