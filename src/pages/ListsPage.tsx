import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Modal } from "../components/ui/Modal";
import { useToast } from "../components/ui/ToastContext";
import { useAuth } from "../context/AuthContext";
import { backend, subscribeRealtime } from "../services/backend";
import type { CustomList, UserProfile } from "../types/models";

export function ListsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [lists, setLists] = useState<CustomList[]>([]);
  const [profiles, setProfiles] = useState<Record<string, UserProfile>>({});
  const [createOpen, setCreateOpen] = useState(false);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [isPublic, setIsPublic] = useState(true);
  const [isCollaborative, setIsCollaborative] = useState(false);
  const [collaborators, setCollaborators] = useState<string[]>([]);

  const load = async () => {
    const [allLists, allProfs] = await Promise.all([
      backend.getLists(),
      backend.listAllProfiles(),
    ]);
    setLists(allLists.filter((l) => l.isPublic || l.ownerId === user?.id || l.collaboratorIds.includes(user?.id || "")));
    const map: Record<string, UserProfile> = {};
    allProfs.forEach((p) => {
      map[p.id] = p;
    });
    setProfiles(map);
  };

  useEffect(() => {
    void load();
    return subscribeRealtime(() => {
      void load();
    });
  }, [user]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      navigate("/auth");
      return;
    }
    const created = await backend.createList(user.id, {
      title,
      description,
      isPublic,
      isCollaborative,
      collaboratorIds: isCollaborative ? collaborators : [],
    });
    setCreateOpen(false);
    setTitle("");
    setDescription("");
    setCollaborators([]);
    showToast("Playlist created!");
    navigate(`/lists/${created.id}`);
  };

  const handleClone = async (listId: string) => {
    if (!user) {
      navigate("/auth");
      return;
    }
    const cloned = await backend.cloneList(listId, user.id);
    showToast("Cloned playlist to your library!");
    navigate(`/lists/${cloned.id}`);
  };

  const otherUsers = Object.values(profiles).filter((p) => p.id !== user?.id);

  return (
    <main className="container">
      <div className="shelf-header" style={{ marginBottom: "22px" }}>
        <h1 className="shelf-title">Playlists & Collaborative Lists</h1>
        <button
          type="button"
          className="btn-primary"
          onClick={() => {
            if (!user) {
              navigate("/auth");
              return;
            }
            setCreateOpen(true);
          }}
        >
          <i className="fa-solid fa-plus" /> Create New List
        </button>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))", gap: "18px" }}>
        {lists.map((lst) => {
          const owner = profiles[lst.ownerId];
          return (
            <div key={lst.id} className="panel-card" style={{ marginBottom: 0, display: "flex", flexDirection: "column", gap: "12px", borderLeft: "4px solid var(--mv-accent)" }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: "8px", alignItems: "flex-start" }}>
                <Link to={`/lists/${lst.id}`} style={{ fontSize: "1.1rem", fontWeight: 800 }}>
                  {lst.title}
                </Link>
                <span className={`badge ${lst.isCollaborative ? "badge-green" : ""}`}>
                  {lst.isCollaborative ? "Collaborative" : lst.isPublic ? "Public" : "Private"}
                </span>
              </div>
              <p style={{ color: "var(--mv-text-muted)", fontSize: "13px", flex: 1 }}>
                {lst.description || "Curated collection"}
              </p>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", paddingTop: "10px", borderTop: "1px solid var(--mv-border)" }}>
                <span style={{ fontSize: "12px", color: "var(--mv-text-muted)" }}>
                  by @{owner?.username || "member"}
                </span>
                <div style={{ display: "flex", gap: "8px" }}>
                  <Link to={`/lists/${lst.id}`} className="btn-secondary" style={{ height: "32px", padding: "0 12px" }}>
                    Open
                  </Link>
                  {user && lst.ownerId !== user.id && (
                    <button
                      type="button"
                      className="btn-ghost"
                      style={{ padding: "5px 10px" }}
                      onClick={() => void handleClone(lst.id)}
                    >
                      <i className="fa-solid fa-clone" /> Clone
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create Custom / Collaborative List">
        <form onSubmit={(e) => void handleCreate(e)} style={{ display: "grid", gap: "12px" }}>
          <input
            type="text"
            className="mv-input"
            placeholder='Playlist Name (e.g. "Friday Night Thrillers")'
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />
          <textarea
            className="mv-textarea"
            placeholder="Describe the vibe or theme..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
          <label style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "13px" }}>
            <input type="checkbox" checked={isPublic} onChange={(e) => setIsPublic(e.target.checked)} />
            <span>Public (friends can browse & clone)</span>
          </label>
          <label style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "13px" }}>
            <input
              type="checkbox"
              checked={isCollaborative}
              onChange={(e) => setIsCollaborative(e.target.checked)}
            />
            <span>Collaborative (invited friends can add titles & upvote picks)</span>
          </label>

          {isCollaborative && (
            <div>
              <div style={{ fontSize: "12px", color: "var(--mv-text-muted)", marginBottom: "6px" }}>
                Invite collaborators:
              </div>
              <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                {otherUsers.map((u) => {
                  const sel = collaborators.includes(u.id);
                  return (
                    <button
                      key={u.id}
                      type="button"
                      className={`tab-btn ${sel ? "active" : ""}`}
                      onClick={() =>
                        setCollaborators((prev) =>
                          sel ? prev.filter((x) => x !== u.id) : [...prev, u.id],
                        )
                      }
                    >
                      @{u.username}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px", marginTop: "6px" }}>
            <button type="button" className="btn-secondary" onClick={() => setCreateOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn-primary">
              Create List
            </button>
          </div>
        </form>
      </Modal>
    </main>
  );
}
