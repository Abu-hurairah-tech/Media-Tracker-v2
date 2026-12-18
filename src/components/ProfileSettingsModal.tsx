import React, { useEffect, useState } from "react";
import { Modal } from "./ui/Modal";
import { useAuth } from "../context/AuthContext";
import { useToast } from "./ui/ToastContext";
import { backend } from "../services/backend";
import { PRESET_AVATARS } from "../services/sandboxSeed";
import type { PrivacyLevel } from "../types/models";

interface ProfileSettingsModalProps {
  open: boolean;
  onClose: () => void;
}

export function ProfileSettingsModal({
  open,
  onClose,
}: ProfileSettingsModalProps) {
  const { user, refreshUser } = useAuth();
  const { showToast } = useToast();

  const [displayName, setDisplayName] = useState(user?.displayName || "");
  const [username, setUsername] = useState(user?.username || "");
  const [bio, setBio] = useState(user?.bio || "");
  const [avatarUrl, setAvatarUrl] = useState(user?.avatarUrl || "");
  const [privacyLevel, setPrivacyLevel] = useState<PrivacyLevel>(
    user?.privacyLevel || "public",
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (user && open) {
      setDisplayName(user.displayName || "");
      setUsername(user.username || "");
      setBio(user.bio || "");
      setAvatarUrl(user.avatarUrl || "");
      setPrivacyLevel(user.privacyLevel || "public");
      setError("");
    }
  }, [user, open]);

  if (!user) return null;

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const uploaded = await backend.uploadAvatarFile(user.id, file);
      setAvatarUrl(uploaded);
      showToast("Avatar image loaded!");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Avatar upload failed.");
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      await backend.updateProfile(user.id, {
        displayName: displayName.trim() || user.displayName,
        username: username.trim() || user.username,
        bio: bio.trim(),
        avatarUrl,
        privacyLevel,
      });
      await refreshUser();
      showToast("Profile settings updated!");
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save profile.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Edit Profile & Privacy">
      <form onSubmit={handleSave} style={{ display: "grid", gap: "14px" }}>
        {error && (
          <div style={{ color: "var(--mv-accent)", fontSize: "13px", fontWeight: 600 }}>
            {error}
          </div>
        )}

        <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
          <img
            src={avatarUrl || PRESET_AVATARS[0].url}
            alt={displayName}
            style={{
              width: "68px",
              height: "68px",
              borderRadius: "50%",
              objectFit: "cover",
              border: "2px solid var(--mv-accent)",
            }}
          />
          <div style={{ flex: 1 }}>
            <label
              htmlFor="avatar-upload-input"
              className="btn-secondary"
              style={{ cursor: "pointer" }}
            >
              <i className="fa-solid fa-upload" /> Upload Avatar
            </label>
            <input
              id="avatar-upload-input"
              type="file"
              accept="image/*"
              style={{ display: "none" }}
              onChange={handleFileUpload}
            />
          </div>
        </div>

        <div>
          <div style={{ fontSize: "12px", color: "var(--mv-text-muted)", marginBottom: "8px" }}>
            Or choose a preset avatar:
          </div>
          <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
            {PRESET_AVATARS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                title={preset.label}
                onClick={() => setAvatarUrl(preset.url)}
                style={{
                  border:
                    avatarUrl === preset.url
                      ? "2px solid var(--mv-accent)"
                      : "2px solid transparent",
                  borderRadius: "50%",
                  padding: 0,
                  background: "none",
                  cursor: "pointer",
                }}
              >
                <img
                  src={preset.url}
                  alt={preset.label}
                  style={{ width: "38px", height: "38px", borderRadius: "50%", display: "block" }}
                />
              </button>
            ))}
          </div>
        </div>

        <label style={{ display: "grid", gap: "6px", fontSize: "13px" }}>
          <span>Display Name</span>
          <input
            type="text"
            className="mv-input"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            required
          />
        </label>

        <label style={{ display: "grid", gap: "6px", fontSize: "13px" }}>
          <span>@Username</span>
          <input
            type="text"
            className="mv-input"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
          />
        </label>

        <label style={{ display: "grid", gap: "6px", fontSize: "13px" }}>
          <span>Bio</span>
          <textarea
            className="mv-textarea"
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder="Tell friends what movies, shows, anime, or games you love..."
          />
        </label>

        <label style={{ display: "grid", gap: "6px", fontSize: "13px" }}>
          <span>Profile Privacy</span>
          <select
            className="mv-select"
            value={privacyLevel}
            onChange={(e) => setPrivacyLevel(e.target.value as PrivacyLevel)}
          >
            <option value="public">Public — Anyone can view profile & library</option>
            <option value="friends_only">
              Friends-Only — Only accepted friends can view library & reviews
            </option>
          </select>
        </label>

        <div style={{ display: "flex", gap: "10px", justifyContent: "flex-end", marginTop: "6px" }}>
          <button type="button" className="btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn-primary" disabled={saving}>
            {saving ? "Saving..." : "Save Profile"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
