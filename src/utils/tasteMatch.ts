import type {
  LibraryEntry,
  MediaItem,
  MediaType,
  WatchPoll,
} from "../types/models";
import { splitMediaKey } from "../types/models";

export interface TasteComparisonItem {
  mediaKey: string;
  title: string;
  mediaType: MediaType;
  posterUrl: string;
  viewerRating: number | null;
  targetRating: number | null;
}

export interface TasteMatchResult {
  compatibilityPercent: number;
  bothLove: TasteComparisonItem[];
  disagreements: TasteComparisonItem[];
  sharedWatchlist: TasteComparisonItem[];
  sharedCount: number;
}

export function calculateTasteMatch(
  viewerLibrary: LibraryEntry[],
  targetLibrary: LibraryEntry[],
): TasteMatchResult {
  const viewerMap = new Map<string, LibraryEntry>();
  viewerLibrary.forEach((e) => viewerMap.set(e.mediaKey, e));

  const bothLove: TasteComparisonItem[] = [];
  const disagreements: TasteComparisonItem[] = [];
  const sharedWatchlist: TasteComparisonItem[] = [];

  let ratingProximitySum = 0;
  let sharedRatedCount = 0;
  let sharedCount = 0;

  targetLibrary.forEach((t) => {
    const v = viewerMap.get(t.mediaKey);
    if (!v) return;
    sharedCount += 1;

    const comp: TasteComparisonItem = {
      mediaKey: t.mediaKey,
      title: t.title,
      mediaType: t.mediaType,
      posterUrl: t.imgUrl || v.imgUrl,
      viewerRating: v.rating,
      targetRating: t.rating,
    };

    if (v.status === "Plan to Watch" && t.status === "Plan to Watch") {
      sharedWatchlist.push(comp);
    }

    if (v.rating !== null && t.rating !== null) {
      sharedRatedCount += 1;
      const diff = Math.abs(v.rating - t.rating);
      ratingProximitySum += Math.max(0, 1 - diff / 4.5);

      if (v.rating >= 4.0 && t.rating >= 4.0) {
        bothLove.push(comp);
      } else if (diff >= 1.5) {
        disagreements.push(comp);
      }
    } else if (v.liked && t.liked) {
      bothLove.push(comp);
    }
  });

  // Genre cosine similarity across libraries
  const genreA: Record<string, number> = {};
  const genreB: Record<string, number> = {};
  const allGenres = new Set<string>();

  viewerLibrary.forEach((e) =>
    (e.genres || []).forEach((g) => {
      genreA[g] = (genreA[g] || 0) + 1;
      allGenres.add(g);
    }),
  );
  targetLibrary.forEach((e) =>
    (e.genres || []).forEach((g) => {
      genreB[g] = (genreB[g] || 0) + 1;
      allGenres.add(g);
    }),
  );

  let dot = 0;
  let magA = 0;
  let magB = 0;
  allGenres.forEach((g) => {
    const a = genreA[g] || 0;
    const b = genreB[g] || 0;
    dot += a * b;
    magA += a * a;
    magB += b * b;
  });
  const genreSim =
    magA > 0 && magB > 0 ? dot / (Math.sqrt(magA) * Math.sqrt(magB)) : 0;

  let compatibilityPercent = 50;
  if (sharedRatedCount > 0) {
    const ratingScore = ratingProximitySum / sharedRatedCount;
    compatibilityPercent = Math.round((ratingScore * 0.68 + genreSim * 0.32) * 100);
  } else if (allGenres.size > 0) {
    compatibilityPercent = Math.round(genreSim * 85 + (sharedCount > 0 ? 15 : 0));
  }

  compatibilityPercent = Math.max(0, Math.min(100, compatibilityPercent));

  return {
    compatibilityPercent,
    bothLove,
    disagreements,
    sharedWatchlist,
    sharedCount,
  };
}

export function buildRoulettePool(params: {
  libraries: LibraryEntry[][];
  catalog: MediaItem[];
  mediaTypeFilter: MediaType | "All";
  genreFilter: string;
}): MediaItem[] {
  const { libraries, catalog, mediaTypeFilter, genreFilter } = params;
  const watchlistCounts = new Map<string, number>();

  libraries.forEach((lib) => {
    const seenUser = new Set<string>();
    lib
      .filter((e) => e.status === "Plan to Watch")
      .forEach((e) => {
        if (!seenUser.has(e.mediaKey)) {
          seenUser.add(e.mediaKey);
          watchlistCounts.set(e.mediaKey, (watchlistCounts.get(e.mediaKey) || 0) + 1);
        }
      });
  });

  // Merge catalog with lightweight MediaItems synthesized from participants' watchlists
  const catalogByKey = new Map<string, MediaItem>();
  catalog.forEach((m) => catalogByKey.set(m.mediaKey, m));
  libraries.forEach((lib) => {
    lib
      .filter((e) => e.status === "Plan to Watch")
      .forEach((e) => {
        if (!catalogByKey.has(e.mediaKey)) {
          const parsed = splitMediaKey(e.mediaKey);
          catalogByKey.set(e.mediaKey, {
            mediaKey: e.mediaKey,
            externalId: parsed.externalId,
            mediaType: e.mediaType,
            title: e.title,
            overview: "",
            posterUrl: e.imgUrl,
            backdropUrl: e.imgUrl,
            releaseYear: e.releaseYear || "",
            runtimeOrMeta: e.mediaType,
            communityScore: 0,
            youtubeTrailerKey: "",
            genres: e.genres || [],
            platforms: [],
            castCrew: [],
            similarKeys: [],
          });
        }
      });
  });
  const combinedCatalog = Array.from(catalogByKey.values());

  const catFilter = (m: MediaItem) =>
    (mediaTypeFilter === "All" || m.mediaType === mediaTypeFilter) &&
    (genreFilter === "All" || m.genres.includes(genreFilter));

  const shared = combinedCatalog.filter(
    (m) => (watchlistCounts.get(m.mediaKey) || 0) >= 2 && catFilter(m),
  );
  if (shared.length > 0) return shared;

  const anyWatchlist = combinedCatalog.filter(
    (m) => (watchlistCounts.get(m.mediaKey) || 0) >= 1 && catFilter(m),
  );
  if (anyWatchlist.length > 0) return anyWatchlist;

  return combinedCatalog.filter(catFilter);
}

export function pickRouletteCandidate(
  pool: MediaItem[],
  rand = Math.random,
): MediaItem | null {
  if (pool.length === 0) return null;
  const idx = Math.floor(rand() * pool.length) % pool.length;
  return pool[idx];
}

export function tallyPollVotes(poll: WatchPoll): Array<{
  mediaKey: string;
  title: string;
  mediaType: MediaType;
  posterUrl: string;
  count: number;
  percent: number;
}> {
  const counts: Record<string, number> = {};
  Object.values(poll.votes).forEach((key) => {
    counts[key] = (counts[key] || 0) + 1;
  });
  const totalVotes = Object.keys(poll.votes).length;

  return poll.options.map((opt) => {
    const count = counts[opt.mediaKey] || 0;
    const percent = totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0;
    return { ...opt, count, percent };
  });
}
