import React, { useMemo, useState } from "react";
import { Modal } from "../../components/ui/Modal";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../components/ui/ToastContext";
import { backend } from "../../services/backend";
import {
  detectLegacyLocalStorage,
  parseBackupJson,
  runMigrationWithEnrichment,
  type LegacyMediaItem,
  type MigrationProgress,
  type MigrationSummary,
} from "./migrationEngine";

interface MigrationModalProps {
  open: boolean;
  onClose: () => void;
  onMigrationComplete?: () => void;
}

export function MigrationModal({
  open,
  onClose,
  onMigrationComplete,
}: MigrationModalProps) {
  const { user } = useAuth();
  const { showToast } = useToast();

  const detected = useMemo(() => detectLegacyLocalStorage(), [open]);
  const [tab, setTab] = useState<"detect" | "upload">(
    detected.items.length > 0 ? "detect" : "upload",
  );
  const [uploadedItems, setUploadedItems] = useState<LegacyMediaItem[] | null>(null);
  const [fileName, setFileName] = useState("");
  const [error, setError] = useState("");
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState<MigrationProgress | null>(null);
  const [summary, setSummary] = useState<MigrationSummary | null>(null);

  const handleFilePick = async (file: File | undefined) => {
    if (!file) return;
    setError("");
    setSummary(null);
    try {
      const text = await file.text();
      const parsed = parseBackupJson(text);
      setUploadedItems(parsed.items);
      setFileName(file.name);
      if (parsed.items.length === 0) {
        setError("That backup file contains 0 media entries.");
      }
    } catch (err) {
      setUploadedItems(null);
      setError(err instanceof Error ? err.message : "Failed to parse JSON backup.");
    }
  };

  const handleRunImport = async (itemsToImport: LegacyMediaItem[]) => {
    if (!user) {
      setError("Please sign in first before importing into your account.");
      return;
    }
    setError("");
    setSummary(null);
    setRunning(true);
    try {
      const existing = await backend.getUserLibrary(user.id);
      const res = await runMigrationWithEnrichment(
        itemsToImport,
        user.id,
        existing,
        (prog) => setProgress(prog),
      );
      setSummary(res);
      showToast(`Imported ${res.importedCount} titles & enriched ${res.enrichedCount}!`);
      onMigrationComplete?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Migration failed.");
    } finally {
      setRunning(false);
    }
  };

  const activeItems = tab === "detect" ? detected.items : uploadedItems || [];
  const pct =
    progress && progress.total > 0
      ? Math.round((progress.current / progress.total) * 100)
      : 0;

  return (
    <Modal open={open} onClose={onClose} title="Migrate MediaVault v1 Backup" size="lg">
      <p style={{ color: "var(--mv-text-muted)", fontSize: "13px", marginBottom: "16px" }}>
        Safe, non-destructive import: your original browser <code>localStorage</code> is never
        overwritten or cleared. Every title is deduplicated, keeps your original dates and
        statuses, and auto-enriches trailers, synopses, genres, backdrops, and cast.
      </p>

      <div className="tab-bar">
        <button
          type="button"
          className={`tab-btn ${tab === "detect" ? "active" : ""}`}
          onClick={() => {
            setTab("detect");
            setError("");
          }}
        >
          <i className="fa-solid fa-radar" />
          Auto-Detect Browser Storage ({detected.items.length})
        </button>
        <button
          type="button"
          className={`tab-btn ${tab === "upload" ? "active" : ""}`}
          onClick={() => {
            setTab("upload");
            setError("");
          }}
        >
          <i className="fa-solid fa-file-arrow-up" />
          Upload media-backup.json
        </button>
      </div>

      {error && (
        <div
          role="alert"
          style={{
            padding: "10px 14px",
            marginBottom: "14px",
            borderRadius: "6px",
            background: "rgba(255, 71, 87, 0.14)",
            border: "1px solid rgba(255, 71, 87, 0.4)",
            color: "var(--mv-accent)",
            fontSize: "13px",
            fontWeight: 600,
          }}
        >
          {error}
        </div>
      )}

      {tab === "detect" && (
        <div className="panel-card" style={{ marginBottom: "16px" }}>
          {detected.items.length > 0 ? (
            <>
              <div style={{ fontWeight: 700, marginBottom: "6px" }}>
                Found {detected.items.length} entries in this browser&apos;s{" "}
                <code>localStorage.mediaVault</code>!
              </div>
              <p style={{ color: "var(--mv-text-muted)", fontSize: "13px", marginBottom: "12px" }}>
                Preview: {detected.items.slice(0, 5).map((i) => i.title).join(", ")}
                {detected.items.length > 5 ? ` +${detected.items.length - 5} more` : ""}
              </p>
              <button
                type="button"
                className="btn-primary"
                disabled={running}
                onClick={() => void handleRunImport(detected.items)}
              >
                <i className="fa-solid fa-cloud-arrow-up" />
                {running ? "Importing & Enriching..." : "Import to My Account"}
              </button>
            </>
          ) : (
            <p style={{ color: "var(--mv-text-muted)", fontSize: "13px" }}>
              No v1 <code>mediaVault</code> data detected on this origin (<code>{window.location.origin}</code>).
              Switch to <strong>Upload media-backup.json</strong> to import your backup file from GitHub Pages.
            </p>
          )}
        </div>
      )}

      {tab === "upload" && (
        <div className="panel-card" style={{ marginBottom: "16px" }}>
          <label
            htmlFor="backup-file-input"
            style={{
              display: "block",
              padding: "22px",
              borderRadius: "8px",
              border: "2px dashed var(--mv-border-strong)",
              textAlign: "center",
              cursor: "pointer",
              marginBottom: "14px",
            }}
          >
            <i
              className="fa-solid fa-file-code"
              style={{ fontSize: "26px", color: "var(--mv-green)", marginBottom: "8px" }}
            />
            <div style={{ fontWeight: 700 }}>
              {fileName ? `Loaded: ${fileName}` : "Click to select media-backup.json"}
            </div>
            <div style={{ fontSize: "12px", color: "var(--mv-text-muted)", marginTop: "4px" }}>
              Accepts MediaVault Phase 1 export (.json) or raw v1 array
            </div>
            <input
              id="backup-file-input"
              type="file"
              accept=".json,application/json"
              style={{
                position: "absolute",
                width: "1px",
                height: "1px",
                opacity: 0,
                overflow: "hidden",
              }}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                void handleFilePick(e.target.files?.[0])
              }
            />
          </label>

          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px", flexWrap: "wrap", marginBottom: "12px" }}>
            <span style={{ fontSize: "12px", color: "var(--mv-text-muted)" }}>
              Or restore directly from your preloaded vault backup:
            </span>
            <button
              type="button"
              id="load-bundled-backup-btn"
              className="btn-secondary"
              disabled={running}
              onClick={async () => {
                setError("");
                setSummary(null);
                try {
                  const res = await fetch("/media-backup.json");
                  if (!res.ok) throw new Error("Bundled media-backup.json not found.");
                  const text = await res.text();
                  const parsed = parseBackupJson(text);
                  setUploadedItems(parsed.items);
                  setFileName("media-backup.json (Bundled)");
                  await handleRunImport(parsed.items);
                } catch (err) {
                  setError(err instanceof Error ? err.message : "Failed to load bundled backup.");
                }
              }}
            >
              <i className="fa-solid fa-box-archive" /> Load Bundled media-backup.json
            </button>
          </div>

          {uploadedItems && uploadedItems.length > 0 && (
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
              <span style={{ fontSize: "13px" }}>
                Ready to import <strong>{uploadedItems.length}</strong> titles:{" "}
                <span style={{ color: "var(--mv-text-muted)" }}>
                  {uploadedItems.slice(0, 4).map((i) => i.title).join(", ")}
                </span>
              </span>
              <button
                type="button"
                className="btn-primary"
                disabled={running}
                onClick={() => void handleRunImport(uploadedItems)}
              >
                <i className="fa-solid fa-wand-magic-sparkles" />
                {running ? "Enriching..." : "Import & Enrich Backup"}
              </button>
            </div>
          )}
        </div>
      )}

      {(running || progress) && activeItems.length > 0 && (
        <div style={{ marginBottom: "16px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px", marginBottom: "6px" }}>
            <span>
              {running
                ? `Enriching: ${progress?.currentTitle || "..."}`
                : "Enrichment complete"}
            </span>
            <strong>{pct}%</strong>
          </div>
          <div className="progress-track">
            <div className="progress-fill" style={{ width: `${pct}%` }} />
          </div>
        </div>
      )}

      {summary && (
        <div
          className="panel-card"
          style={{ borderLeft: "4px solid var(--mv-green)", marginBottom: 0 }}
        >
          <h4 style={{ color: "var(--mv-green)", marginBottom: "10px" }}>
            Migration Summary Report
          </h4>
          <div className="stats-grid" style={{ marginBottom: "12px" }}>
            <div className="stat-card">
              <h4>Imported</h4>
              <span style={{ color: "var(--mv-green)" }}>{summary.importedCount}</span>
            </div>
            <div className="stat-card">
              <h4>API Enriched</h4>
              <span style={{ color: "var(--mv-blue)" }}>{summary.enrichedCount}</span>
            </div>
            <div className="stat-card">
              <h4>Skipped Duplicates</h4>
              <span style={{ color: "var(--mv-yellow)" }}>{summary.skippedDuplicates}</span>
            </div>
          </div>
          {summary.importedTitles.length > 0 && (
            <p style={{ fontSize: "12px", color: "var(--mv-text-muted)" }}>
              Added to your cloud vault:{" "}
              {summary.importedTitles.slice(0, 12).join(", ")}
              {summary.importedTitles.length > 12
                ? ` … and ${summary.importedTitles.length - 12} more`
                : ""}
            </p>
          )}
        </div>
      )}
    </Modal>
  );
}
