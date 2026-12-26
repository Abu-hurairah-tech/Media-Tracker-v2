import { backend, formatTodayDDMMYYYY } from "../../services/backend";
import { mediaApi, normalizeMediaType } from "../../services/mediaApi";
import type { LibraryEntry, MediaItem, MediaStatus, MediaType } from "../../types/models";

export interface LegacyMediaItem {
  id?: number | string;
  title: string;
  type: string;
  status?: string;
  dateAdded?: string;
  statusDate?: string;
  imgUrl?: string;
  rating?: number | null;
}

export interface BackupParseResult {
  items: LegacyMediaItem[];
  theme?: "dark" | "light";
  exportedAt?: string;
  origin?: string;
}

export interface MigrationProgress {
  current: number;
  total: number;
  currentTitle: string;
  importedCount: number;
  enrichedCount: number;
  skippedDuplicates: number;
}

export interface MigrationSummary {
  totalInSource: number;
  importedCount: number;
  enrichedCount: number;
  skippedDuplicates: number;
  failedCount: number;
  importedTitles: string[];
}

export function parseLegacyDate(raw?: string): string | null {
  if (!raw || typeof raw !== "string") return null;
  const trimmed = raw.trim();
  const ddmmyyyy = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(trimmed);
  if (ddmmyyyy) {
    return `${ddmmyyyy[3]}-${ddmmyyyy[2]}-${ddmmyyyy[1]}`;
  }
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (iso) return trimmed;
  return null;
}

export function normalizeLegacyStatus(raw?: string): MediaStatus {
  const val = (raw || "").trim().toLowerCase();
  if (val === "completed" || val === "watched" || val === "played") {
    return "Completed";
  }
  if (val === "plan to watch" || val === "watchlist" || val === "backlog") {
    return "Plan to Watch";
  }
  return "Watching";
}

/**
 * Strictly READ-ONLY detection of existing MediaVault v1 localStorage keys.
 * Never mutates or clears "mediaVault" or "mediaVaultTheme".
 */
export function detectLegacyLocalStorage(): {
  items: LegacyMediaItem[];
  theme: "dark" | "light" | null;
} {
  try {
    const rawVault = localStorage.getItem("mediaVault");
    const rawTheme = localStorage.getItem("mediaVaultTheme");
    let items: LegacyMediaItem[] = [];
    if (rawVault) {
      const parsed: unknown = JSON.parse(rawVault);
      if (Array.isArray(parsed)) {
        items = parsed.filter(isValidLegacyItem);
      }
    }
    const theme = rawTheme === "light" ? "light" : rawTheme === "dark" ? "dark" : null;
    return { items, theme };
  } catch {
    return { items: [], theme: null };
  }
}

export function parseBackupJson(jsonText: string): BackupParseResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    throw new Error("Invalid JSON file. Please upload a valid media-backup.json export.");
  }

  if (Array.isArray(parsed)) {
    return { items: parsed.filter(isValidLegacyItem) };
  }

  if (parsed && typeof parsed === "object") {
    const obj = parsed as Record<string, unknown>;
    let list: unknown[] = [];
    if (Array.isArray(obj.mediaVault)) {
      list = obj.mediaVault;
    } else if (
      obj.rawLocalStorage &&
      typeof obj.rawLocalStorage === "object" &&
      Array.isArray((obj.rawLocalStorage as Record<string, unknown>).mediaVault)
    ) {
      list = (obj.rawLocalStorage as Record<string, unknown>).mediaVault as unknown[];
    } else {
      throw new Error(
        "Backup JSON does not contain a 'mediaVault' array. Please export from MediaVault v1.",
      );
    }

    return {
      items: list.filter(isValidLegacyItem),
      theme: obj.mediaVaultTheme === "light" ? "light" : "dark",
      exportedAt: typeof obj.exportedAt === "string" ? obj.exportedAt : undefined,
      origin: typeof obj.origin === "string" ? obj.origin : undefined,
    };
  }

  throw new Error("Unsupported backup file structure.");
}

export function exportLibraryBackupJson(
  entries: LibraryEntry[],
  theme: "dark" | "light" = "dark",
): string {
  const payload = {
    backupVersion: "2.0",
    exportedAt: new Date().toISOString(),
    origin: typeof window !== "undefined" ? window.location.origin : "",
    itemCount: entries.length,
    mediaVaultTheme: theme,
    mediaVault: entries.map((e) => ({
      id: e.id,
      title: e.title,
      type: e.mediaType,
      status: e.status,
      dateAdded: e.dateAdded,
      statusDate: e.statusDate,
      imgUrl: e.imgUrl,
      rating: e.rating,
    })),
  };
  return JSON.stringify(payload, null, 2);
}

function isValidLegacyItem(val: unknown): val is LegacyMediaItem {
  if (!val || typeof val !== "object") return false;
  const rec = val as Record<string, unknown>;
  return typeof rec.title === "string" && rec.title.trim().length > 0;
}

export function buildSignature(title: string, mediaType: MediaType): string {
  return `${mediaType}::${title.trim().toLowerCase()}`;
}

export async function runMigrationWithEnrichment(
  items: LegacyMediaItem[],
  userId: string,
  existingLibrary: LibraryEntry[],
  onProgress?: (progress: MigrationProgress) => void,
): Promise<MigrationSummary> {
  const existingSigs = new Set<string>(
    existingLibrary.map((e) => buildSignature(e.title, e.mediaType)),
  );
  const existingKeys = new Set<string>(existingLibrary.map((e) => e.mediaKey));

  const seenInBatch = new Set<string>();
  let importedCount = 0;
  let enrichedCount = 0;
  let skippedDuplicates = 0;
  let failedCount = 0;
  const importedTitles: string[] = [];

  const total = items.length;
  const skipNetwork = total > 20;
  const rowsToInsert: Array<{
    media: MediaItem;
    title: string;
    mediaType: MediaType;
    status: MediaStatus;
    rating: number | null;
    dateAdded: string;
    statusDate: string;
    imgUrl: string;
    genres: string[];
  }> = [];

  for (let i = 0; i < total; i++) {
    const raw = items[i];
    const cleanTitle = raw.title.trim();
    const mediaType = normalizeMediaType(raw.type || "Movie");
    const sig = buildSignature(cleanTitle, mediaType);

    onProgress?.({
      current: i + 1,
      total,
      currentTitle: cleanTitle,
      importedCount,
      enrichedCount,
      skippedDuplicates,
    });

    if (seenInBatch.has(sig) || existingSigs.has(sig)) {
      skippedDuplicates += 1;
      continue;
    }
    seenInBatch.add(sig);

    try {
      const enriched = await mediaApi.enrichLegacyItem({
        title: cleanTitle,
        mediaType,
        imgUrl: raw.imgUrl,
        skipNetwork,
      });

      if (existingKeys.has(enriched.mediaKey)) {
        skippedDuplicates += 1;
        continue;
      }

      if (
        enriched.overview &&
        !enriched.overview.startsWith("Imported ") &&
        (enriched.youtubeTrailerKey || enriched.genres.length > 0 || enriched.castCrew.length > 0)
      ) {
        enrichedCount += 1;
      }

      const today = formatTodayDDMMYYYY();
      const preservedDateAdded = raw.dateAdded?.trim() || today;
      const preservedStatusDate = raw.statusDate?.trim() || preservedDateAdded;
      const preservedRating =
        typeof raw.rating === "number" && raw.rating >= 0.5 && raw.rating <= 5
          ? raw.rating
          : null;

      rowsToInsert.push({
        media: enriched,
        title: cleanTitle,
        mediaType,
        status: normalizeLegacyStatus(raw.status),
        rating: preservedRating,
        dateAdded: preservedDateAdded,
        statusDate: preservedStatusDate,
        imgUrl: raw.imgUrl?.trim() || enriched.posterUrl,
        genres: enriched.genres,
      });

      existingKeys.add(enriched.mediaKey);
      existingSigs.add(sig);
      importedCount += 1;
      importedTitles.push(cleanTitle);
    } catch {
      failedCount += 1;
    }

    if (!skipNetwork || (i + 1) % 25 === 0 || i + 1 === total) {
      onProgress?.({
        current: i + 1,
        total,
        currentTitle: cleanTitle,
        importedCount,
        enrichedCount,
        skippedDuplicates,
      });
    }
  }

  if (rowsToInsert.length > 0) {
    await backend.bulkImportLibraryEntries(userId, rowsToInsert);
  }

  return {
    totalInSource: total,
    importedCount,
    enrichedCount,
    skippedDuplicates,
    failedCount,
    importedTitles,
  };
}
