import { hasOmdb, hasRawg, hasTmdb, serverConfig } from "../config.js";
import type {
  CastMember,
  MediaItem,
  MediaType,
  PersonCredit,
  PersonProfile,
} from "../../src/types/models.js";
import { TtlCache } from "./ttlCache.js";

const catalogCache = new TtlCache<unknown>(400);
const TEN_MIN = 10 * 60 * 1000;
const FIVE_MIN = 5 * 60 * 1000;
const THIRTY_MIN = 30 * 60 * 1000;

export const GLOBAL_GENRES = [
  "Action",
  "Adventure",
  "Animation",
  "Comedy",
  "Crime",
  "Documentary",
  "Drama",
  "Fantasy",
  "Horror",
  "Mystery",
  "RPG",
  "Romance",
  "Sci-Fi",
  "Shooter",
  "Strategy",
  "Thriller",
];

const TMDB_GENRE_MAP: Record<number, string> = {
  28: "Action",
  12: "Adventure",
  16: "Animation",
  35: "Comedy",
  80: "Crime",
  99: "Documentary",
  18: "Drama",
  10751: "Adventure",
  14: "Fantasy",
  36: "Drama",
  27: "Horror",
  10402: "Drama",
  9648: "Mystery",
  10749: "Romance",
  878: "Sci-Fi",
  10770: "Drama",
  53: "Thriller",
  10752: "Action",
  37: "Adventure",
  10759: "Action",
  10762: "Animation",
  10763: "Documentary",
  10764: "Comedy",
  10765: "Sci-Fi",
  10766: "Drama",
  10767: "Comedy",
  10768: "Drama",
};

const TMDB_MOVIE_GENRE_ID: Record<string, number> = {
  Action: 28,
  Adventure: 12,
  Animation: 16,
  Comedy: 35,
  Crime: 80,
  Documentary: 99,
  Drama: 18,
  Fantasy: 14,
  Horror: 27,
  Mystery: 9648,
  Romance: 10749,
  "Sci-Fi": 878,
  Thriller: 53,
};

const TMDB_TV_GENRE_ID: Record<string, number> = {
  Action: 10759,
  Adventure: 10759,
  Animation: 16,
  Comedy: 35,
  Crime: 80,
  Documentary: 99,
  Drama: 18,
  Fantasy: 10765,
  Horror: 9648,
  Mystery: 9648,
  Romance: 10749,
  "Sci-Fi": 10765,
  Thriller: 80,
};

const JIKAN_GENRE_ID: Record<string, number> = {
  Action: 1,
  Adventure: 2,
  Comedy: 4,
  Drama: 8,
  Fantasy: 10,
  Horror: 14,
  Mystery: 7,
  Romance: 22,
  "Sci-Fi": 24,
  Thriller: 41,
  Crime: 7,
  Animation: 1,
};

const RAWG_GENRE_SLUG: Record<string, string> = {
  Action: "action",
  Adventure: "adventure",
  Comedy: "casual",
  Crime: "action",
  Drama: "indie",
  Fantasy: "role-playing-games-rpg",
  Horror: "horror",
  Mystery: "puzzle",
  RPG: "role-playing-games-rpg",
  "Sci-Fi": "sci-fi",
  Shooter: "shooter",
  Strategy: "strategy",
  Thriller: "action",
};

const FALLBACK_CATALOG: MediaItem[] = [
  {
    mediaKey: "Movie:157336",
    externalId: "157336",
    mediaType: "Movie",
    title: "Interstellar",
    overview:
      "When Earth becomes uninhabitable, a team of explorers travels through a wormhole in space in an attempt to ensure humanity's survival.",
    posterUrl: "https://image.tmdb.org/t/p/w500/gEU2QniE6E77NI6lCU6MxlNBvIx.jpg",
    backdropUrl: "https://image.tmdb.org/t/p/w1280/rAiYTfKGqDCRIIqo664sY9XZIvQ.jpg",
    releaseYear: "2014",
    runtimeOrMeta: "2h 49m",
    communityScore: 4.6,
    youtubeTrailerKey: "zSWdZVtXT7E",
    genres: ["Sci-Fi", "Drama", "Adventure"],
    platforms: ["Theatrical", "4K UHD"],
    castCrew: [
      {
        personId: "person:10297",
        name: "Matthew McConaughey",
        role: "Cooper",
        photoUrl: "https://image.tmdb.org/t/p/w185/sY2mwpafcwqyYS1sOySu1MENDse.jpg",
      },
      {
        personId: "person:1813",
        name: "Anne Hathaway",
        role: "Amelia Brand",
        photoUrl: "https://image.tmdb.org/t/p/w185/tLelKoPNiyJCSEtQTz1FGv4TLGc.jpg",
      },
    ],
    similarKeys: ["Movie:603", "Movie:438631"],
  },
  {
    mediaKey: "Movie:603",
    externalId: "603",
    mediaType: "Movie",
    title: "The Matrix",
    overview:
      "A computer hacker learns from mysterious rebels about the true nature of his reality and his role in the war against its controllers.",
    posterUrl: "https://image.tmdb.org/t/p/w500/f89U3ADr1oiB1s9GkdPOEpXUk5H.jpg",
    backdropUrl: "https://image.tmdb.org/t/p/w1280/icmmSD4vTTDKOq2vvdulafOGw93.jpg",
    releaseYear: "1999",
    runtimeOrMeta: "2h 16m",
    communityScore: 4.5,
    youtubeTrailerKey: "vKQi3bBA1y8",
    genres: ["Sci-Fi", "Action"],
    platforms: ["4K UHD", "Streaming"],
    castCrew: [
      {
        personId: "person:6384",
        name: "Keanu Reeves",
        role: "Neo / Thomas Anderson",
        photoUrl: "https://image.tmdb.org/t/p/w185/4D0PpNI0kmP58hgrwGC3wCjxhnm.jpg",
      },
    ],
    similarKeys: ["Movie:157336", "Game:steam-1091500"],
  },
  {
    mediaKey: "Movie:438631",
    externalId: "438631",
    mediaType: "Movie",
    title: "Dune: Part Two",
    overview:
      "Follow the mythic journey of Paul Atreides as he unites with Chani and the Fremen while on a warpath of revenge.",
    posterUrl: "https://image.tmdb.org/t/p/w500/1pdfLvkbY9ohJlCjQH2CZjjYVvJ.jpg",
    backdropUrl: "https://image.tmdb.org/t/p/w1280/xOMo8BRK7PfcJv9JCnx7s5hj0PX.jpg",
    releaseYear: "2024",
    runtimeOrMeta: "2h 46m",
    communityScore: 4.6,
    youtubeTrailerKey: "Way9Dexny3w",
    genres: ["Sci-Fi", "Adventure", "Action"],
    platforms: ["IMAX", "Streaming"],
    castCrew: [
      {
        personId: "person:1190668",
        name: "Timothée Chalamet",
        role: "Paul Atreides",
        photoUrl: "https://image.tmdb.org/t/p/w185/BE2sdjpgsa2rNTFa66f7upkaOP.jpg",
      },
    ],
    similarKeys: ["Movie:157336", "Movie:603"],
  },
  {
    mediaKey: "TV-Show:169",
    externalId: "169",
    mediaType: "TV-Show",
    title: "Breaking Bad",
    overview:
      "A chemistry teacher diagnosed with inoperable lung cancer turns to manufacturing methamphetamine to secure his family's future.",
    posterUrl: "https://static.tvmaze.com/uploads/images/original_untouched/501/1253519.jpg",
    backdropUrl: "https://static.tvmaze.com/uploads/images/original_untouched/501/1253519.jpg",
    releaseYear: "2008",
    runtimeOrMeta: "5 Seasons",
    communityScore: 4.9,
    youtubeTrailerKey: "HhesaQXLuRY",
    genres: ["Drama", "Thriller", "Crime"],
    platforms: ["Netflix", "AMC"],
    castCrew: [
      {
        personId: "person:tvmaze-17419",
        name: "Bryan Cranston",
        role: "Walter White",
        photoUrl: "https://static.tvmaze.com/uploads/images/medium_portrait/195/488839.jpg",
      },
    ],
    similarKeys: ["TV-Show:44933"],
  },
  {
    mediaKey: "TV-Show:44933",
    externalId: "44933",
    mediaType: "TV-Show",
    title: "Severance",
    overview:
      "Mark leads a team of office workers whose memories have been surgically divided between their work and personal lives.",
    posterUrl: "https://static.tvmaze.com/uploads/images/original_untouched/548/1371406.jpg",
    backdropUrl: "https://static.tvmaze.com/uploads/images/original_untouched/548/1371406.jpg",
    releaseYear: "2022",
    runtimeOrMeta: "2 Seasons",
    communityScore: 4.7,
    youtubeTrailerKey: "xEQP4VVuyrY",
    genres: ["Sci-Fi", "Thriller", "Drama"],
    platforms: ["Apple TV+"],
    castCrew: [
      {
        personId: "person:tvmaze-21772",
        name: "Adam Scott",
        role: "Mark Scout",
        photoUrl: "https://static.tvmaze.com/uploads/images/medium_portrait/35/89408.jpg",
      },
    ],
    similarKeys: ["TV-Show:169"],
  },
  {
    mediaKey: "Anime:52991",
    externalId: "52991",
    mediaType: "Anime",
    title: "Frieren: Beyond Journey's End",
    overview:
      "After a ten-year quest to defeat the Demon King, elven mage Frieren embarks on a quiet journey to understand human connection.",
    posterUrl:
      "https://s4.anilist.co/file/anilistcdn/media/anime/cover/large/bx154587-qQTzQnEJJ3oB.jpg",
    backdropUrl:
      "https://s4.anilist.co/file/anilistcdn/media/anime/banner/154587-ivXNJ23SM1xB.jpg",
    releaseYear: "2023",
    runtimeOrMeta: "28 Episodes",
    communityScore: 4.9,
    youtubeTrailerKey: "ZEkwCGJ3o7M",
    genres: ["Adventure", "Fantasy", "Drama"],
    platforms: ["Crunchyroll"],
    castCrew: [
      {
        personId: "person:jikan-17215",
        name: "Atsumi Tanezaki",
        role: "Frieren (Voice)",
        photoUrl: makeAvatarSvg("AT", "#9b59b6"),
      },
    ],
    similarKeys: ["Anime:33", "Anime:16498"],
  },
  {
    mediaKey: "Game:steam-1245620",
    externalId: "steam-1245620",
    mediaType: "Game",
    title: "Elden Ring",
    overview:
      "Rise, Tarnished, and be guided by grace to brandish the power of the Elden Ring and become an Elden Lord in the Lands Between.",
    posterUrl:
      "https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/1245620/library_600x900_2x.jpg",
    backdropUrl:
      "https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/1245620/header.jpg",
    releaseYear: "2022",
    runtimeOrMeta: "FromSoftware • RPG",
    communityScore: 4.8,
    youtubeTrailerKey: "E3Huy2cdih0",
    genres: ["RPG", "Action", "Fantasy"],
    platforms: ["PC", "PS5", "Xbox Series X/S"],
    castCrew: [
      {
        personId: "person:dev-fromsoftware",
        name: "FromSoftware, Inc.",
        role: "Developer",
        photoUrl: makeAvatarSvg("FS", "#2ecc71"),
      },
    ],
    similarKeys: ["Game:steam-1091500"],
  },
  {
    mediaKey: "Game:steam-1091500",
    externalId: "steam-1091500",
    mediaType: "Game",
    title: "Cyberpunk 2077",
    overview:
      "An open-world, action-adventure RPG set in Night City, a megalopolis obsessed with power, glamour, and body modification.",
    posterUrl:
      "https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/1091500/library_600x900_2x.jpg",
    backdropUrl:
      "https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/1091500/header.jpg",
    releaseYear: "2020",
    runtimeOrMeta: "CD PROJEKT RED • RPG",
    communityScore: 4.4,
    youtubeTrailerKey: "8X2kIfS6fb8",
    genres: ["RPG", "Sci-Fi", "Action"],
    platforms: ["PC", "PS5", "Xbox Series X/S"],
    castCrew: [
      {
        personId: "person:6384",
        name: "Keanu Reeves",
        role: "Johnny Silverhand",
        photoUrl: "https://image.tmdb.org/t/p/w185/4D0PpNI0kmP58hgrwGC3wCjxhnm.jpg",
      },
    ],
    similarKeys: ["Game:steam-1245620"],
  },
];

function stripHtml(raw: string): string {
  return raw.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
}

function makeAvatarSvg(initials: string, bg: string): string {
  const safe = initials.replace(/[<>&"']/g, "").slice(0, 2).toUpperCase() || "MV";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 120 120"><rect width="120" height="120" rx="60" fill="${bg}"/><text x="60" y="68" text-anchor="middle" font-family="Segoe UI, sans-serif" font-size="44" font-weight="700" fill="#ffffff">${safe}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

async function safeFetchJson<T>(url: string, timeoutMs = 4500): Promise<T | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        "User-Agent": "MediaVault-v2/2.0 (Global Catalog Server)",
        Accept: "application/json",
      },
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchAnilistGraphQL<T>(
  query: string,
  variables: Record<string, unknown>,
  timeoutMs = 5000,
): Promise<T | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch("https://graphql.anilist.co", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      signal: controller.signal,
      body: JSON.stringify({ query, variables }),
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { data?: T };
    return json.data ?? null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

const NSFW_TITLE_RE = /\b(hentai|eroge|nsfw|porn|xxx|ecchi|lewd|sexy|nude|18\+)\b/i;

function isSafeTitle(title: string): boolean {
  return !NSFW_TITLE_RE.test(title);
}

function dedupeMedia(items: MediaItem[]): MediaItem[] {
  const seenKey = new Set<string>();
  const seenSig = new Set<string>();
  const out: MediaItem[] = [];
  for (const item of items) {
    if (!item || !item.title || !isSafeTitle(item.title)) continue;
    const sig = `${item.mediaType}:${item.title.trim().toLowerCase()}`;
    if (seenKey.has(item.mediaKey) || seenSig.has(sig)) continue;
    seenKey.add(item.mediaKey);
    seenSig.add(sig);
    out.push(item);
  }
  return out;
}

function interleaveArrays<T>(arrays: T[][], limit: number): T[] {
  const out: T[] = [];
  const maxLen = Math.max(0, ...arrays.map((a) => a.length));
  for (let i = 0; i < maxLen && out.length < limit; i++) {
    for (const arr of arrays) {
      if (i < arr.length && out.length < limit) {
        out.push(arr[i]);
      }
    }
  }
  return out;
}

function normalizeGenre(raw: string): string {
  const g = raw.trim();
  const low = g.toLowerCase();
  const norm = low.replace(/[-_]+/g, " ");
  if (
    norm.includes("science fiction") ||
    norm === "sci fi" ||
    norm.includes("sci fi & fantasy")
  ) {
    return "Sci-Fi";
  }
  if (low.includes("role-playing") || low === "rpg") return "RPG";
  if (low.includes("action")) return "Action";
  if (low.includes("adventure")) return "Adventure";
  if (low.includes("animat") || low === "anime") return "Animation";
  if (low.includes("comedy")) return "Comedy";
  if (low.includes("crime")) return "Crime";
  if (low.includes("documentary")) return "Documentary";
  if (low.includes("drama")) return "Drama";
  if (low.includes("fantasy")) return "Fantasy";
  if (low.includes("horror")) return "Horror";
  if (low.includes("mystery")) return "Mystery";
  if (low.includes("romance")) return "Romance";
  if (low.includes("shooter")) return "Shooter";
  if (low.includes("strategy")) return "Strategy";
  if (low.includes("thriller") || low.includes("suspense")) return "Thriller";
  return g;
}

function mapTmdbSummary(r: Record<string, unknown>, forcedType?: MediaType): MediaItem {
  const mt: MediaType =
    forcedType || (r.media_type === "tv" ? "TV-Show" : "Movie");
  const id = String(r.id);
  const genreIds = Array.isArray(r.genre_ids) ? (r.genre_ids as number[]) : [];
  const genreNames = Array.from(
    new Set(
      genreIds
        .map((gid) => TMDB_GENRE_MAP[gid])
        .filter((x): x is string => Boolean(x)),
    ),
  );
  return {
    mediaKey: `${mt}:${id}`,
    externalId: id,
    mediaType: mt,
    title: String(r.title || r.name || "Untitled"),
    overview: String(r.overview || ""),
    posterUrl: r.poster_path ? `https://image.tmdb.org/t/p/w500${r.poster_path}` : "",
    backdropUrl: r.backdrop_path
      ? `https://image.tmdb.org/t/p/w1280${r.backdrop_path}`
      : r.poster_path
        ? `https://image.tmdb.org/t/p/w500${r.poster_path}`
        : "",
    releaseYear: String(r.release_date || r.first_air_date || "").slice(0, 4),
    runtimeOrMeta: mt,
    communityScore: Number((Number(r.vote_average || 0) / 2).toFixed(1)),
    youtubeTrailerKey: "",
    genres: genreNames.length ? genreNames.slice(0, 4) : [mt === "Movie" ? "Drama" : "Drama"],
    platforms: ["Streaming"],
    castCrew: [],
    similarKeys: [],
  };
}

function mapTvmazeShow(show: Record<string, unknown>): MediaItem {
  const id = String(show.id);
  const img = show.image as Record<string, string> | undefined;
  const rating = (show.rating as Record<string, number> | undefined)?.average || 0;
  const rawSummary = stripHtml(String(show.summary || ""));
  const genres = Array.from(
    new Set(((show.genres as string[]) || []).map(normalizeGenre).filter(Boolean)),
  );
  return {
    mediaKey: `TV-Show:${id}`,
    externalId: id,
    mediaType: "TV-Show",
    title: String(show.name || "Untitled"),
    overview: rawSummary,
    posterUrl: img?.original || img?.medium || "",
    backdropUrl: img?.original || img?.medium || "",
    releaseYear: String(show.premiered || "").slice(0, 4),
    runtimeOrMeta: show.averageRuntime ? `${show.averageRuntime}m/ep` : "TV Series",
    communityScore: Number((rating / 2).toFixed(1)),
    youtubeTrailerKey: "",
    genres: genres.length ? genres.slice(0, 4) : ["Drama"],
    platforms: [
      String(
        (show.network as Record<string, unknown> | undefined)?.name ||
          (show.webChannel as Record<string, unknown> | undefined)?.name ||
          "TV",
      ),
    ],
    castCrew: [],
    similarKeys: [],
  };
}

function mapItunesRssEntry(entry: Record<string, unknown>): MediaItem {
  const idObj = (entry.id as Record<string, unknown> | undefined)?.attributes as
    | Record<string, string>
    | undefined;
  const id = String(idObj?.["im:id"] || "");
  const name = String(
    (entry["im:name"] as Record<string, string> | undefined)?.label || "Untitled Movie",
  );
  const summary = String(
    (entry.summary as Record<string, string> | undefined)?.label || "",
  );
  const images = (entry["im:image"] as Array<Record<string, string>>) || [];
  const largest = images[images.length - 1]?.label || "";
  const poster = largest
    ? largest.replace(/\d+x\d+bb/, "600x900bb")
    : "";
  const catAttr = (entry.category as Record<string, unknown> | undefined)?.attributes as
    | Record<string, string>
    | undefined;
  const relDate = String(
    (entry["im:releaseDate"] as Record<string, string> | undefined)?.label || "",
  );
  const genre = catAttr?.label ? normalizeGenre(catAttr.label) : "Drama";
  return {
    mediaKey: `Movie:itunes-${id}`,
    externalId: `itunes-${id}`,
    mediaType: "Movie",
    title: name,
    overview: summary,
    posterUrl: poster,
    backdropUrl: poster,
    releaseYear: relDate.slice(0, 4),
    runtimeOrMeta: "Feature Film",
    communityScore: 4.3,
    youtubeTrailerKey: "",
    genres: [genre],
    platforms: ["Digital"],
    castCrew: [],
    similarKeys: [],
  };
}

function mapItunesMovie(m: Record<string, unknown>): MediaItem {
  const id = String(m.trackId || "");
  const art = String(m.artworkUrl100 || "").replace("100x100bb", "600x900bb");
  const primaryGenre = m.primaryGenreName ? normalizeGenre(String(m.primaryGenreName)) : "Drama";
  return {
    mediaKey: `Movie:itunes-${id}`,
    externalId: `itunes-${id}`,
    mediaType: "Movie",
    title: String(m.trackName || "Untitled Movie"),
    overview: String(m.longDescription || m.shortDescription || ""),
    posterUrl: art,
    backdropUrl: art,
    releaseYear: String(m.releaseDate || "").slice(0, 4),
    runtimeOrMeta: m.trackTimeMillis
      ? `${Math.round(Number(m.trackTimeMillis) / 60000)}m`
      : "Feature Film",
    communityScore: 4.2,
    youtubeTrailerKey: "",
    genres: [primaryGenre],
    platforms: ["Digital"],
    castCrew: [],
    similarKeys: [],
  };
}

function mapJikanAnime(a: Record<string, unknown>): MediaItem {
  const id = String(a.mal_id);
  const imgs = a.images as Record<string, Record<string, string>> | undefined;
  const trailer = a.trailer as Record<string, string> | undefined;
  const rawGenres = ((a.genres as Array<{ name: string }>) || []).map((g) =>
    normalizeGenre(g.name),
  );
  const genres = Array.from(new Set(rawGenres)).slice(0, 4);
  const aired = a.aired as { prop?: { from?: { year?: number } } } | undefined;
  return {
    mediaKey: `Anime:${id}`,
    externalId: id,
    mediaType: "Anime",
    title: String(a.title_english || a.title || "Untitled Anime"),
    overview: String(a.synopsis || ""),
    posterUrl: imgs?.jpg?.large_image_url || imgs?.jpg?.image_url || "",
    backdropUrl: imgs?.jpg?.large_image_url || imgs?.jpg?.image_url || "",
    releaseYear: a.year ? String(a.year) : aired?.prop?.from?.year ? String(aired.prop.from.year) : "",
    runtimeOrMeta: a.episodes ? `${a.episodes} Episodes` : "Anime Series",
    communityScore: a.score ? Number((Number(a.score) / 2).toFixed(1)) : 4.2,
    youtubeTrailerKey: trailer?.youtube_id || "",
    genres: genres.length ? genres : ["Animation"],
    platforms: ["Crunchyroll"],
    castCrew: [],
    similarKeys: [],
  };
}

function mapAnilistMedia(a: Record<string, unknown>): MediaItem {
  const titleObj = a.title as Record<string, string> | undefined;
  const coverObj = a.coverImage as Record<string, string> | undefined;
  const trailerObj = a.trailer as Record<string, string> | undefined;
  const malOrId = String(a.idMal || a.id);
  const genres = Array.from(
    new Set(((a.genres as string[]) || []).map(normalizeGenre)),
  ).slice(0, 4);
  return {
    mediaKey: `Anime:${malOrId}`,
    externalId: malOrId,
    mediaType: "Anime",
    title: titleObj?.english || titleObj?.romaji || "Untitled Anime",
    overview: stripHtml(String(a.description || "")),
    posterUrl: coverObj?.extraLarge || coverObj?.large || "",
    backdropUrl: String(a.bannerImage || coverObj?.extraLarge || coverObj?.large || ""),
    releaseYear: a.seasonYear ? String(a.seasonYear) : "",
    runtimeOrMeta: a.episodes ? `${a.episodes} Episodes` : "Anime Series",
    communityScore: a.averageScore
      ? Number((Number(a.averageScore) / 20).toFixed(1))
      : 4.3,
    youtubeTrailerKey: trailerObj?.site === "youtube" ? trailerObj.id || "" : "",
    genres: genres.length ? genres : ["Animation"],
    platforms: ["Anime"],
    castCrew: [],
    similarKeys: [],
  };
}

function mapRawgSummary(g: Record<string, unknown>): MediaItem {
  const id = String(g.id);
  const genres = Array.from(
    new Set(
      ((g.genres as Array<{ name: string }>) || []).map((x) =>
        normalizeGenre(x.name),
      ),
    ),
  ).slice(0, 4);
  const platforms = ((g.platforms as Array<{ platform: { name: string } }>) || [])
    .map((p) => p.platform?.name)
    .filter(Boolean)
    .slice(0, 4);
  return {
    mediaKey: `Game:${id}`,
    externalId: id,
    mediaType: "Game",
    title: String(g.name || "Untitled Game"),
    overview: String(g.description_raw || ""),
    posterUrl: String(g.background_image || ""),
    backdropUrl: String(g.background_image_additional || g.background_image || ""),
    releaseYear: String(g.released || "").slice(0, 4),
    runtimeOrMeta: g.playtime ? `${g.playtime}h avg` : "Video Game",
    communityScore: g.rating ? Number(Number(g.rating).toFixed(1)) : 4.3,
    youtubeTrailerKey: "",
    genres: genres.length ? genres : ["Action"],
    platforms: platforms.length ? platforms : ["PC"],
    castCrew: [],
    similarKeys: [],
  };
}

function mapCheapSharkDeal(d: Record<string, unknown>): MediaItem | null {
  const steamId = d.steamAppID ? String(d.steamAppID).trim() : "";
  if (!steamId || steamId === "null") return null;
  const meta = Number(d.metacriticScore || 0);
  return {
    mediaKey: `Game:steam-${steamId}`,
    externalId: `steam-${steamId}`,
    mediaType: "Game",
    title: String(d.title || "Untitled Game"),
    overview: `${String(d.title || "Video Game")} — PC / Console Game.`,
    posterUrl: `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${steamId}/library_600x900_2x.jpg`,
    backdropUrl: `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${steamId}/header.jpg`,
    releaseYear: d.releaseDate
      ? new Date(Number(d.releaseDate) * 1000).getUTCFullYear().toString()
      : "",
    runtimeOrMeta: meta > 0 ? `Metacritic ${meta}` : "Video Game",
    communityScore: meta > 0 ? Number((meta / 20).toFixed(1)) : 4.4,
    youtubeTrailerKey: "",
    genres: ["Action"],
    platforms: ["PC"],
    castCrew: [],
    similarKeys: [],
  };
}

function mapSteamStoreItem(item: Record<string, unknown>): MediaItem {
  const steamId = String(item.id || "");
  const meta = (item.metascore ? Number(item.metascore) : 0) || 0;
  const headerUrl = `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${steamId}/header.jpg`;
  return {
    mediaKey: `Game:steam-${steamId}`,
    externalId: `steam-${steamId}`,
    mediaType: "Game",
    title: String(item.name || "Untitled Game"),
    overview: `${String(item.name || "Video Game")} — Available on Steam.`,
    posterUrl: headerUrl,
    backdropUrl: headerUrl,
    releaseYear: "",
    runtimeOrMeta: meta > 0 ? `Metacritic ${meta}` : "PC Game",
    communityScore: meta > 0 ? Number((meta / 20).toFixed(1)) : 4.3,
    youtubeTrailerKey: "",
    genres: ["Action"],
    platforms: ["PC"],
    castCrew: [],
    similarKeys: [],
  };
}

async function fetchLiveTopMovies(page = 1): Promise<MediaItem[]> {
  if (hasTmdb) {
    const res = await safeFetchJson<{ results?: Array<Record<string, unknown>> }>(
      `https://api.themoviedb.org/3/movie/top_rated?page=${page}&api_key=${serverConfig.tmdbApiKey}`,
    );
    if (res?.results?.length) {
      return dedupeMedia(res.results.map((r) => mapTmdbSummary(r, "Movie"))).slice(0, 18);
    }
  }
  const rss = await safeFetchJson<{ feed?: { entry?: Array<Record<string, unknown>> } }>(
    `https://itunes.apple.com/us/rss/topmovies/limit=${Math.min(40, 20 * page)}/json`,
  );
  if (rss?.feed?.entry?.length) {
    const offset = (page - 1) * 18;
    return dedupeMedia(rss.feed.entry.slice(offset, offset + 20).map(mapItunesRssEntry)).slice(
      0,
      18,
    );
  }
  return [];
}

async function fetchLivePopularTv(page = 1): Promise<MediaItem[]> {
  if (hasTmdb) {
    const res = await safeFetchJson<{ results?: Array<Record<string, unknown>> }>(
      `https://api.themoviedb.org/3/tv/popular?page=${page}&api_key=${serverConfig.tmdbApiKey}`,
    );
    if (res?.results?.length) {
      return dedupeMedia(res.results.map((r) => mapTmdbSummary(r, "TV-Show"))).slice(0, 18);
    }
  }
  const tvPage = Math.max(0, page - 1);
  const shows = await safeFetchJson<Array<Record<string, unknown>>>(
    `https://api.tvmaze.com/shows?page=${tvPage}`,
  );
  if (shows?.length) {
    const sorted = [...shows]
      .sort((a, b) => Number(b.weight || 0) - Number(a.weight || 0))
      .slice(0, 18);
    return dedupeMedia(sorted.map(mapTvmazeShow));
  }
  return [];
}

async function fetchLivePopularAnime(page = 1): Promise<MediaItem[]> {
  const [jikanRes, anilistRes] = await Promise.all([
    safeFetchJson<{ data?: Array<Record<string, unknown>> }>(
      `https://api.jikan.moe/v4/top/anime?filter=bypopularity&sfw=true&limit=18&page=${page}`,
    ),
    fetchAnilistGraphQL<{ Page?: { media?: Array<Record<string, unknown>> } }>(
      `query ($page: Int) {
        Page(page: $page, perPage: 18) {
          media(type: ANIME, sort: POPULARITY_DESC, isAdult: false) {
            id
            idMal
            title { english romaji }
            description(asHtml: false)
            coverImage { extraLarge large }
            bannerImage
            seasonYear
            episodes
            averageScore
            genres
            trailer { id site }
          }
        }
      }`,
      { page },
    ),
  ]);

  const anilistByMal = new Map<string, MediaItem>();
  const anilistItems: MediaItem[] = [];
  anilistRes?.Page?.media?.forEach((a) => {
    const mapped = mapAnilistMedia(a);
    anilistItems.push(mapped);
    if (a.idMal) anilistByMal.set(String(a.idMal), mapped);
  });

  if (jikanRes?.data?.length) {
    const merged = jikanRes.data.map((raw) => {
      const base = mapJikanAnime(raw);
      const extra = anilistByMal.get(base.externalId);
      if (!extra) return base;
      return {
        ...base,
        backdropUrl: extra.backdropUrl || base.backdropUrl,
        youtubeTrailerKey: base.youtubeTrailerKey || extra.youtubeTrailerKey,
        genres: base.genres.length ? base.genres : extra.genres,
      };
    });
    return dedupeMedia(merged).slice(0, 18);
  }
  if (anilistItems.length) {
    return dedupeMedia(anilistItems).slice(0, 18);
  }
  return [];
}

async function fetchLiveTopGames(page = 1): Promise<MediaItem[]> {
  if (hasRawg) {
    const res = await safeFetchJson<{ results?: Array<Record<string, unknown>> }>(
      `https://api.rawg.io/api/games?ordering=-added&metacritic=80,100&page_size=18&page=${page}&key=${serverConfig.rawgApiKey}`,
    );
    if (res?.results?.length) {
      return dedupeMedia(res.results.map(mapRawgSummary)).slice(0, 18);
    }
  }
  const deals = await safeFetchJson<Array<Record<string, unknown>>>(
    `https://www.cheapshark.com/api/1.0/deals?storeID=1&metacritic=80&sortBy=Metacritic&pageSize=24&pageNumber=${page - 1}`,
  );
  if (deals?.length) {
    const mapped = deals
      .map(mapCheapSharkDeal)
      .filter((x): x is MediaItem => x !== null);
    return dedupeMedia(mapped).slice(0, 18);
  }
  return [];
}

async function fetchTmdbTrailerKey(
  mediaType: "Movie" | "TV-Show",
  id: string,
): Promise<string> {
  if (!hasTmdb || !/^\d+$/.test(id)) return "";
  const tmdbType = mediaType === "Movie" ? "movie" : "tv";
  const res = await safeFetchJson<{ results?: Array<Record<string, string>> }>(
    `https://api.themoviedb.org/3/${tmdbType}/${id}/videos?api_key=${serverConfig.tmdbApiKey}`,
    3000,
  );
  const trailer =
    res?.results?.find((v) => v.site === "YouTube" && v.type === "Trailer") ||
    res?.results?.find((v) => v.site === "YouTube");
  return trailer?.key || "";
}

export interface DiscoveryShelvesResponse {
  featured: MediaItem;
  spotlights: MediaItem[];
  trending: MediaItem[];
  topRatedMovies: MediaItem[];
  popularTv: MediaItem[];
  topGames: MediaItem[];
  popularAnime: MediaItem[];
  allGenres: string[];
  sources: {
    tmdbLive: boolean;
    rawgLive: boolean;
    jikanLive: boolean;
  };
}

export async function getDiscoveryShelves(): Promise<DiscoveryShelvesResponse> {
  const cached = catalogCache.get("discover:shelves") as DiscoveryShelvesResponse | null;
  if (cached) return cached;

  const [tmdbTrend, topMoviesRes, popularTvRes, topGamesRes, popularAnimeRes] =
    await Promise.all([
      hasTmdb
        ? safeFetchJson<{ results?: Array<Record<string, unknown>> }>(
            `https://api.themoviedb.org/3/trending/all/week?api_key=${serverConfig.tmdbApiKey}`,
          )
        : Promise.resolve(null),
      fetchLiveTopMovies(1),
      fetchLivePopularTv(1),
      fetchLiveTopGames(1),
      fetchLivePopularAnime(1),
    ]);

  const topRatedMovies = topMoviesRes.length
    ? topMoviesRes
    : FALLBACK_CATALOG.filter((m) => m.mediaType === "Movie");
  const popularTv = popularTvRes.length
    ? popularTvRes
    : FALLBACK_CATALOG.filter((m) => m.mediaType === "TV-Show");
  const topGames = topGamesRes.length
    ? topGamesRes
    : FALLBACK_CATALOG.filter((m) => m.mediaType === "Game");
  const popularAnime = popularAnimeRes.length
    ? popularAnimeRes
    : FALLBACK_CATALOG.filter((m) => m.mediaType === "Anime");

  let trending: MediaItem[];
  if (tmdbTrend?.results?.length) {
    const tmdbItems = tmdbTrend.results
      .filter((r) => r.media_type === "movie" || r.media_type === "tv")
      .slice(0, 12)
      .map((r) => mapTmdbSummary(r));
    trending = dedupeMedia(
      interleaveArrays(
        [tmdbItems, popularAnime.slice(0, 6), topGames.slice(0, 6)],
        18,
      ),
    );
  } else {
    trending = dedupeMedia(
      interleaveArrays(
        [
          topRatedMovies.slice(0, 6),
          popularAnime.slice(0, 6),
          popularTv.slice(0, 6),
          topGames.slice(0, 6),
        ],
        18,
      ),
    );
  }

  // Pick up to 5 spotlights with rich backdrops & enrich trailer keys on top spotlight
  const spotlightCandidates = dedupeMedia([
    ...popularAnime.filter((a) => a.youtubeTrailerKey && a.backdropUrl).slice(0, 2),
    ...trending.filter((t) => t.backdropUrl),
  ]).slice(0, 5);

  const spotlights = await Promise.all(
    spotlightCandidates.map(async (item, idx) => {
      if (item.youtubeTrailerKey) return item;
      if (idx < 2 && hasTmdb && (item.mediaType === "Movie" || item.mediaType === "TV-Show")) {
        const key = await fetchTmdbTrailerKey(item.mediaType, item.externalId);
        if (key) return { ...item, youtubeTrailerKey: key };
      }
      const fallback = FALLBACK_CATALOG.find(
        (f) => f.title.toLowerCase() === item.title.toLowerCase(),
      );
      if (fallback?.youtubeTrailerKey) {
        return { ...item, youtubeTrailerKey: fallback.youtubeTrailerKey };
      }
      return item;
    }),
  );

  const featured =
    spotlights[0] || trending[0] || topRatedMovies[0] || FALLBACK_CATALOG[0];

  const genreSet = new Set<string>(GLOBAL_GENRES);
  [...trending, ...topRatedMovies, ...popularTv, ...topGames, ...popularAnime].forEach(
    (item) => item.genres.forEach((g) => genreSet.add(g)),
  );

  const response: DiscoveryShelvesResponse = {
    featured,
    spotlights: spotlights.length ? spotlights : [featured],
    trending,
    topRatedMovies,
    popularTv,
    topGames,
    popularAnime,
    allGenres: Array.from(genreSet).sort(),
    sources: {
      tmdbLive: hasTmdb,
      rawgLive: hasRawg,
      jikanLive: popularAnimeRes.length > 0,
    },
  };

  catalogCache.set("discover:shelves", response, TEN_MIN);
  return response;
}

export async function browseCatalog(params: {
  category: MediaType | "All";
  genre: string;
  page?: number;
}): Promise<MediaItem[]> {
  const page = Math.max(1, Number(params.page) || 1);
  const category = params.category || "All";
  const genre = params.genre || "All";
  const cacheKey = `browse:${category}:${genre}:${page}`;
  const cached = catalogCache.get(cacheKey) as MediaItem[] | null;
  if (cached) return cached;

  const hasGenreFilter = genre !== "All";
  const tasks: Array<Promise<MediaItem[]>> = [];

  if (category === "All" || category === "Movie") {
    tasks.push(
      (async () => {
        if (hasTmdb) {
          const gid = hasGenreFilter ? TMDB_MOVIE_GENRE_ID[genre] : undefined;
          const url = gid
            ? `https://api.themoviedb.org/3/discover/movie?sort_by=popularity.desc&with_genres=${gid}&page=${page}&api_key=${serverConfig.tmdbApiKey}`
            : `https://api.themoviedb.org/3/discover/movie?sort_by=popularity.desc&page=${page}&api_key=${serverConfig.tmdbApiKey}`;
          const res = await safeFetchJson<{ results?: Array<Record<string, unknown>> }>(url);
          if (res?.results?.length) {
            return res.results.map((r) => mapTmdbSummary(r, "Movie"));
          }
        }
        if (hasGenreFilter) {
          const res = await safeFetchJson<{ results?: Array<Record<string, unknown>> }>(
            `https://itunes.apple.com/search?term=${encodeURIComponent(genre)}&media=movie&entity=movie&limit=20&offset=${(page - 1) * 18}`,
          );
          if (res?.results?.length) {
            return res.results.map(mapItunesMovie);
          }
        }
        return fetchLiveTopMovies(page);
      })(),
    );
  }

  if (category === "All" || category === "TV-Show") {
    tasks.push(
      (async () => {
        if (hasTmdb) {
          const gid = hasGenreFilter ? TMDB_TV_GENRE_ID[genre] : undefined;
          const url = gid
            ? `https://api.themoviedb.org/3/discover/tv?sort_by=popularity.desc&with_genres=${gid}&page=${page}&api_key=${serverConfig.tmdbApiKey}`
            : `https://api.themoviedb.org/3/discover/tv?sort_by=popularity.desc&page=${page}&api_key=${serverConfig.tmdbApiKey}`;
          const res = await safeFetchJson<{ results?: Array<Record<string, unknown>> }>(url);
          if (res?.results?.length) {
            return res.results.map((r) => mapTmdbSummary(r, "TV-Show"));
          }
        }
        const shows = await safeFetchJson<Array<Record<string, unknown>>>(
          `https://api.tvmaze.com/shows?page=${Math.max(0, page - 1)}`,
        );
        if (shows?.length) {
          const mapped = shows
            .map(mapTvmazeShow)
            .filter((s) => !hasGenreFilter || s.genres.includes(genre));
          return mapped.slice(0, 18);
        }
        return [];
      })(),
    );
  }

  if (category === "All" || category === "Anime") {
    tasks.push(
      (async () => {
        const jikanGid = hasGenreFilter ? JIKAN_GENRE_ID[genre] : undefined;
        const jikanUrl = jikanGid
          ? `https://api.jikan.moe/v4/anime?order_by=popularity&sort=asc&sfw=true&limit=18&page=${page}&genres=${jikanGid}`
          : `https://api.jikan.moe/v4/anime?order_by=popularity&sort=asc&sfw=true&limit=18&page=${page}`;
        const jikanRes = await safeFetchJson<{ data?: Array<Record<string, unknown>> }>(
          jikanUrl,
        );
        if (jikanRes?.data?.length) {
          return jikanRes.data.map(mapJikanAnime);
        }
        const anilistGenre =
          hasGenreFilter &&
          ["Action", "Adventure", "Comedy", "Drama", "Fantasy", "Horror", "Mystery", "Romance", "Sci-Fi", "Thriller"].includes(
            genre,
          )
            ? genre
            : undefined;
        const aniRes = await fetchAnilistGraphQL<{
          Page?: { media?: Array<Record<string, unknown>> };
        }>(
          `query ($page: Int, $genre: String) {
            Page(page: $page, perPage: 18) {
              media(type: ANIME, sort: POPULARITY_DESC, isAdult: false, genre: $genre) {
                id idMal title { english romaji } description(asHtml: false)
                coverImage { extraLarge large } bannerImage seasonYear episodes
                averageScore genres trailer { id site }
              }
            }
          }`,
          { page, genre: anilistGenre },
        );
        if (aniRes?.Page?.media?.length) {
          return aniRes.Page.media.map(mapAnilistMedia);
        }
        return [];
      })(),
    );
  }

  if (category === "All" || category === "Game") {
    tasks.push(
      (async () => {
        if (hasRawg) {
          const slug = hasGenreFilter ? RAWG_GENRE_SLUG[genre] : undefined;
          const url = slug
            ? `https://api.rawg.io/api/games?ordering=-added&page_size=18&page=${page}&genres=${slug}&key=${serverConfig.rawgApiKey}`
            : `https://api.rawg.io/api/games?ordering=-added&page_size=18&page=${page}&key=${serverConfig.rawgApiKey}`;
          const res = await safeFetchJson<{ results?: Array<Record<string, unknown>> }>(url);
          if (res?.results?.length) {
            return res.results.map(mapRawgSummary);
          }
        }
        if (hasGenreFilter) {
          const steam = await safeFetchJson<{ items?: Array<Record<string, unknown>> }>(
            `https://store.steampowered.com/api/storesearch/?term=${encodeURIComponent(genre)}&l=english&cc=US`,
          );
          if (steam?.items?.length) {
            return steam.items.map(mapSteamStoreItem);
          }
        }
        return fetchLiveTopGames(page);
      })(),
    );
  }

  const buckets = await Promise.all(tasks);
  let combined =
    category === "All"
      ? dedupeMedia(interleaveArrays(buckets, 24))
      : dedupeMedia(buckets.flat()).slice(0, 24);

  if (combined.length === 0) {
    combined = FALLBACK_CATALOG.filter(
      (m) =>
        (category === "All" || m.mediaType === category) &&
        (!hasGenreFilter || m.genres.includes(genre)),
    );
  }

  catalogCache.set(cacheKey, combined, TEN_MIN);
  return combined;
}

export async function searchCatalog(
  query: string,
  filterType: MediaType | "All" = "All",
): Promise<MediaItem[]> {
  const q = query.trim();
  if (!q) return [];
  const cacheKey = `search:${filterType}:${q.toLowerCase()}`;
  const cached = catalogCache.get(cacheKey) as MediaItem[] | null;
  if (cached) return cached;

  const tasks: Array<Promise<MediaItem[]>> = [];

  if (filterType === "All" || filterType === "Movie" || filterType === "TV-Show") {
    if (hasTmdb) {
      tasks.push(
        (async () => {
          const res = await safeFetchJson<{ results?: Array<Record<string, unknown>> }>(
            `https://api.themoviedb.org/3/search/multi?query=${encodeURIComponent(q)}&api_key=${serverConfig.tmdbApiKey}`,
          );
          if (!res?.results) return [];
          return res.results
            .filter((r) => r.media_type === "movie" || r.media_type === "tv")
            .map((r) => mapTmdbSummary(r))
            .filter((m) => filterType === "All" || m.mediaType === filterType)
            .slice(0, 10);
        })(),
      );
    } else {
      if (filterType === "All" || filterType === "TV-Show") {
        tasks.push(
          (async () => {
            const data = await safeFetchJson<Array<{ show: Record<string, unknown> }>>(
              `https://api.tvmaze.com/search/shows?q=${encodeURIComponent(q)}`,
            );
            return (data || []).slice(0, 8).map((e) => mapTvmazeShow(e.show));
          })(),
        );
      }
      if (filterType === "All" || filterType === "Movie") {
        tasks.push(
          (async () => {
            if (hasOmdb) {
              const omdb = await safeFetchJson<{ Search?: Array<Record<string, string>> }>(
                `https://www.omdbapi.com/?s=${encodeURIComponent(q)}&type=movie&apikey=${serverConfig.omdbApiKey}`,
              );
              if (omdb?.Search?.length) {
                return omdb.Search.slice(0, 8).map((m) => ({
                  mediaKey: `Movie:${m.imdbID}`,
                  externalId: m.imdbID,
                  mediaType: "Movie" as MediaType,
                  title: m.Title,
                  overview: `${m.Title} (${m.Year})`,
                  posterUrl: m.Poster && m.Poster !== "N/A" ? m.Poster : "",
                  backdropUrl: m.Poster && m.Poster !== "N/A" ? m.Poster : "",
                  releaseYear: m.Year || "",
                  runtimeOrMeta: "Feature Film",
                  communityScore: 4.0,
                  youtubeTrailerKey: "",
                  genres: ["Drama"],
                  platforms: ["Theatrical"],
                  castCrew: [],
                  similarKeys: [],
                }));
              }
            }
            const itunes = await safeFetchJson<{ results?: Array<Record<string, unknown>> }>(
              `https://itunes.apple.com/search?term=${encodeURIComponent(q)}&media=movie&entity=movie&limit=8`,
            );
            return (itunes?.results || []).map(mapItunesMovie);
          })(),
        );
      }
    }
  }

  if (filterType === "All" || filterType === "Anime") {
    tasks.push(
      (async () => {
        const [jikanRes, aniRes] = await Promise.all([
          safeFetchJson<{ data?: Array<Record<string, unknown>> }>(
            `https://api.jikan.moe/v4/anime?q=${encodeURIComponent(q)}&sfw=true&limit=6`,
          ),
          fetchAnilistGraphQL<{ Page?: { media?: Array<Record<string, unknown>> } }>(
            `query ($search: String) {
              Page(perPage: 6) {
                media(search: $search, type: ANIME, sort: POPULARITY_DESC, isAdult: false) {
                  id idMal title { english romaji } description(asHtml: false)
                  coverImage { extraLarge large } bannerImage seasonYear episodes
                  averageScore genres trailer { id site }
                }
              }
            }`,
            { search: q },
          ),
        ]);
        const jikanItems = (jikanRes?.data || []).map(mapJikanAnime);
        const aniItems = (aniRes?.Page?.media || []).map(mapAnilistMedia);
        return dedupeMedia([...aniItems, ...jikanItems]).slice(0, 8);
      })(),
    );
  }

  if (filterType === "All" || filterType === "Game") {
    if (hasRawg) {
      tasks.push(
        (async () => {
          const rawg = await safeFetchJson<{ results?: Array<Record<string, unknown>> }>(
            `https://api.rawg.io/api/games?search=${encodeURIComponent(q)}&page_size=8&key=${serverConfig.rawgApiKey}`,
          );
          return (rawg?.results || []).map(mapRawgSummary);
        })(),
      );
    } else {
      tasks.push(
        (async () => {
          const [steamRes, csRes] = await Promise.all([
            safeFetchJson<{ items?: Array<Record<string, unknown>> }>(
              `https://store.steampowered.com/api/storesearch/?term=${encodeURIComponent(q)}&l=english&cc=US`,
            ),
            safeFetchJson<Array<Record<string, unknown>>>(
              `https://www.cheapshark.com/api/1.0/games?title=${encodeURIComponent(q)}&limit=6`,
            ),
          ]);
          const steamItems = (steamRes?.items || []).map(mapSteamStoreItem);
          const csItems: MediaItem[] = (csRes || []).map((g) => {
            const steamId = g.steamAppID ? String(g.steamAppID) : "";
            const extId = steamId ? `steam-${steamId}` : `cs-${String(g.gameID || "")}`;
            return {
              mediaKey: `Game:${extId}`,
              externalId: extId,
              mediaType: "Game",
              title: String(g.external || "Untitled Game"),
              overview: `${String(g.external || "Video Game")} — PC / Console Game.`,
              posterUrl: steamId
                ? `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${steamId}/library_600x900_2x.jpg`
                : String(g.thumb || ""),
              backdropUrl: steamId
                ? `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${steamId}/header.jpg`
                : String(g.thumb || ""),
              releaseYear: "",
              runtimeOrMeta: "Video Game",
              communityScore: 4.2,
              youtubeTrailerKey: "",
              genres: ["Action"],
              platforms: ["PC"],
              castCrew: [],
              similarKeys: [],
            };
          });
          return dedupeMedia([...steamItems, ...csItems]).slice(0, 8);
        })(),
      );
    }
  }

  const lowerQ = q.toLowerCase();
  const fallbackMatches = FALLBACK_CATALOG.filter(
    (m) =>
      (filterType === "All" || m.mediaType === filterType) &&
      m.title.toLowerCase().includes(lowerQ),
  );

  const combined = dedupeMedia([
    ...fallbackMatches,
    ...interleaveArrays(await Promise.all(tasks), 28),
  ]);

  const scoreMatch = (item: MediaItem): number => {
    const t = item.title.toLowerCase();
    if (t === lowerQ) return 100;
    if (t.startsWith(lowerQ)) return 70;
    if (t.includes(` ${lowerQ}`) || t.includes(lowerQ)) return 40;
    return 10;
  };

  const results = combined
    .sort((a, b) => scoreMatch(b) - scoreMatch(a) || b.communityScore - a.communityScore)
    .slice(0, 24);
  catalogCache.set(cacheKey, results, FIVE_MIN);
  return results;
}

export async function searchPeople(query: string): Promise<PersonProfile[]> {
  const q = query.trim();
  if (!q) return [];
  const cacheKey = `people:${q.toLowerCase()}`;
  const cached = catalogCache.get(cacheKey) as PersonProfile[] | null;
  if (cached) return cached;

  const [tmdbRes, tvRes, jikanRes] = await Promise.all([
    hasTmdb
      ? safeFetchJson<{ results?: Array<Record<string, unknown>> }>(
          `https://api.themoviedb.org/3/search/person?query=${encodeURIComponent(q)}&api_key=${serverConfig.tmdbApiKey}`,
        )
      : Promise.resolve(null),
    safeFetchJson<Array<{ person: Record<string, unknown> }>>(
      `https://api.tvmaze.com/search/people?q=${encodeURIComponent(q)}`,
    ),
    safeFetchJson<{ data?: Array<Record<string, unknown>> }>(
      `https://api.jikan.moe/v4/people?q=${encodeURIComponent(q)}&limit=4`,
    ),
  ]);

  const out: PersonProfile[] = [];
  const lowerQ = q.toLowerCase();
  FALLBACK_CATALOG.forEach((m) => {
    m.castCrew.forEach((c) => {
      if (c.name.toLowerCase().includes(lowerQ)) {
        out.push({
          personId: c.personId,
          name: c.name,
          biography: `Featured in ${m.title} (${m.mediaType}).`,
          photoUrl: c.photoUrl,
          birthday: "",
          birthplace: "",
          department: c.role,
          credits: [
            {
              mediaKey: m.mediaKey,
              externalId: m.externalId,
              mediaType: m.mediaType,
              title: m.title,
              posterUrl: m.posterUrl,
              releaseYear: m.releaseYear,
              popularity: 95,
              role: c.role,
            },
          ],
        });
      }
    });
  });
  tmdbRes?.results?.slice(0, 5).forEach((p) => {
    out.push({
      personId: `person:${p.id}`,
      name: String(p.name || ""),
      biography: "",
      photoUrl: p.profile_path ? `https://image.tmdb.org/t/p/w185${p.profile_path}` : "",
      birthday: "",
      birthplace: "",
      department: String(p.known_for_department || "Acting"),
      credits: [],
    });
  });
  tvRes?.slice(0, 4).forEach((entry) => {
    const p = entry.person;
    const img = p.image as Record<string, string> | undefined;
    out.push({
      personId: `person:tvmaze-${p.id}`,
      name: String(p.name || ""),
      biography: "",
      photoUrl: img?.medium || img?.original || "",
      birthday: String(p.birthday || ""),
      birthplace: String((p.country as Record<string, string> | undefined)?.name || ""),
      department: "Acting",
      credits: [],
    });
  });
  jikanRes?.data?.slice(0, 4).forEach((p) => {
    const imgs = p.images as Record<string, Record<string, string>> | undefined;
    out.push({
      personId: `person:jikan-${p.mal_id}`,
      name: String(p.name || ""),
      biography: "",
      photoUrl: imgs?.jpg?.image_url || "",
      birthday: String(p.birthday || "").slice(0, 10),
      birthplace: "Japan",
      department: "Voice Acting",
      credits: [],
    });
  });

  const seen = new Set<string>();
  const deduped = out.filter((p) => {
    const sig = p.name.trim().toLowerCase();
    if (!sig || seen.has(sig)) return false;
    seen.add(sig);
    return true;
  });

  catalogCache.set(cacheKey, deduped, TEN_MIN);
  return deduped;
}

export async function getMediaDetails(
  mediaType: MediaType,
  externalId: string,
  titleHint?: string,
): Promise<MediaItem | null> {
  const key = `${mediaType}:${externalId}`;
  const cached = catalogCache.get(`detail:${key}`) as MediaItem | null;
  if (cached) return cached;

  let result: MediaItem | null = null;

  if (mediaType === "Movie") {
    if (externalId.startsWith("itunes-")) {
      const trackId = externalId.replace("itunes-", "");
      const lookup = await safeFetchJson<{ results?: Array<Record<string, unknown>> }>(
        `https://itunes.apple.com/lookup?id=${encodeURIComponent(trackId)}`,
      );
      const raw = lookup?.results?.[0];
      if (raw) {
        const mapped = mapItunesMovie(raw);
        const director = raw.artistName ? String(raw.artistName) : "";
        if (director) {
          mapped.castCrew = [
            {
              personId: `person:dir-${director.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
              name: director,
              role: "Director",
              photoUrl: makeAvatarSvg(director.slice(0, 2), "#ff4757"),
            },
          ];
        }
        const simSearch = await safeFetchJson<{ results?: Array<Record<string, unknown>> }>(
          `https://itunes.apple.com/search?term=${encodeURIComponent(mapped.genres[0] || director || "Cinema")}&media=movie&entity=movie&limit=10`,
        );
        const mappedNormTitle = mapped.title.trim().toLowerCase();
        mapped.similarItems = dedupeMedia(
          (simSearch?.results || [])
            .map(mapItunesMovie)
            .filter(
              (m) =>
                m.mediaKey !== mapped.mediaKey &&
                m.title.trim().toLowerCase() !== mappedNormTitle,
            ),
        ).slice(0, 8);
        mapped.similarKeys = mapped.similarItems.map((m) => m.mediaKey);
        result = mapped;
      }
    } else if (externalId.startsWith("tt") && hasOmdb) {
      const omdb = await safeFetchJson<Record<string, string>>(
        `https://www.omdbapi.com/?i=${encodeURIComponent(externalId)}&plot=full&apikey=${serverConfig.omdbApiKey}`,
      );
      if (omdb && omdb.Response !== "False") {
        const actors = (omdb.Actors || "")
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);
        result = {
          mediaKey: key,
          externalId,
          mediaType: "Movie",
          title: omdb.Title || titleHint || externalId,
          overview: omdb.Plot || "",
          posterUrl: omdb.Poster && omdb.Poster !== "N/A" ? omdb.Poster : "",
          backdropUrl: omdb.Poster && omdb.Poster !== "N/A" ? omdb.Poster : "",
          releaseYear: omdb.Year || "",
          runtimeOrMeta: omdb.Runtime || "Feature Film",
          communityScore: omdb.imdbRating
            ? Number((Number(omdb.imdbRating) / 2).toFixed(1))
            : 4.0,
          youtubeTrailerKey: "",
          genres: (omdb.Genre || "")
            .split(",")
            .map((g) => normalizeGenre(g))
            .filter(Boolean)
            .slice(0, 4),
          platforms: ["Theatrical"],
          castCrew: actors.map((name) => ({
            personId: `person:actor-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
            name,
            role: "Cast",
            photoUrl: makeAvatarSvg(name.slice(0, 2), "#3498db"),
          })),
          similarKeys: [],
        };
      }
    } else if (hasTmdb && /^\d+$/.test(externalId)) {
      const detail = await safeFetchJson<Record<string, unknown>>(
        `https://api.themoviedb.org/3/movie/${externalId}?append_to_response=videos,credits,recommendations,similar&api_key=${serverConfig.tmdbApiKey}`,
      );
      if (detail) {
        const videos =
          (detail.videos as { results?: Array<Record<string, string>> })?.results || [];
        const trailer =
          videos.find((v) => v.site === "YouTube" && v.type === "Trailer") ||
          videos.find((v) => v.site === "YouTube");
        const credits =
          (detail.credits as { cast?: Array<Record<string, unknown>>; crew?: Array<Record<string, unknown>> }) ||
          {};
        const castList: CastMember[] = (credits.cast || []).slice(0, 12).map((c) => ({
          personId: `person:${c.id}`,
          name: String(c.name || ""),
          role: String(c.character || "Cast"),
          photoUrl: c.profile_path
            ? `https://image.tmdb.org/t/p/w185${c.profile_path}`
            : "",
        }));
        const director = (credits.crew || []).find((c) => c.job === "Director");
        if (director) {
          castList.unshift({
            personId: `person:${director.id}`,
            name: String(director.name || ""),
            role: "Director",
            photoUrl: director.profile_path
              ? `https://image.tmdb.org/t/p/w185${director.profile_path}`
              : "",
          });
        }
        const rawRecs =
          (detail.recommendations as { results?: Array<Record<string, unknown>> })
            ?.results || [];
        const rawSim =
          (detail.similar as { results?: Array<Record<string, unknown>> })?.results || [];
        const similarItems = dedupeMedia(
          [...rawRecs, ...rawSim].map((s) => mapTmdbSummary(s, "Movie")),
        ).slice(0, 10);

        result = {
          mediaKey: key,
          externalId,
          mediaType: "Movie",
          title: String(detail.title || ""),
          overview: String(detail.overview || ""),
          posterUrl: detail.poster_path
            ? `https://image.tmdb.org/t/p/w500${detail.poster_path}`
            : "",
          backdropUrl: detail.backdrop_path
            ? `https://image.tmdb.org/t/p/w1280${detail.backdrop_path}`
            : "",
          releaseYear: String(detail.release_date || "").slice(0, 4),
          runtimeOrMeta: detail.runtime
            ? `${Math.floor(Number(detail.runtime) / 60)}h ${Number(detail.runtime) % 60}m`
            : "Feature Film",
          communityScore: Number((Number(detail.vote_average || 0) / 2).toFixed(1)),
          youtubeTrailerKey: trailer?.key || "",
          genres: ((detail.genres as Array<{ name: string }>) || [])
            .map((g) => normalizeGenre(g.name))
            .slice(0, 4),
          platforms: ["Theatrical", "Streaming"],
          castCrew: castList,
          similarKeys: similarItems.map((s) => s.mediaKey),
          similarItems,
        };
      }
    }
  } else if (mediaType === "TV-Show") {
    if (hasTmdb && /^\d+$/.test(externalId)) {
      const detail = await safeFetchJson<Record<string, unknown>>(
        `https://api.themoviedb.org/3/tv/${externalId}?append_to_response=videos,credits,recommendations,similar&api_key=${serverConfig.tmdbApiKey}`,
      );
      if (detail) {
        const videos =
          (detail.videos as { results?: Array<Record<string, string>> })?.results || [];
        const trailer =
          videos.find((v) => v.site === "YouTube" && v.type === "Trailer") ||
          videos.find((v) => v.site === "YouTube");
        const credits =
          (detail.credits as { cast?: Array<Record<string, unknown>> })?.cast || [];
        const rawRecs =
          (detail.recommendations as { results?: Array<Record<string, unknown>> })
            ?.results || [];
        const rawSim =
          (detail.similar as { results?: Array<Record<string, unknown>> })?.results || [];
        const similarItems = dedupeMedia(
          [...rawRecs, ...rawSim].map((s) => mapTmdbSummary(s, "TV-Show")),
        ).slice(0, 10);

        result = {
          mediaKey: key,
          externalId,
          mediaType: "TV-Show",
          title: String(detail.name || ""),
          overview: String(detail.overview || ""),
          posterUrl: detail.poster_path
            ? `https://image.tmdb.org/t/p/w500${detail.poster_path}`
            : "",
          backdropUrl: detail.backdrop_path
            ? `https://image.tmdb.org/t/p/w1280${detail.backdrop_path}`
            : "",
          releaseYear: String(detail.first_air_date || "").slice(0, 4),
          runtimeOrMeta: detail.number_of_seasons
            ? `${detail.number_of_seasons} Seasons`
            : "TV Series",
          communityScore: Number((Number(detail.vote_average || 0) / 2).toFixed(1)),
          youtubeTrailerKey: trailer?.key || "",
          genres: ((detail.genres as Array<{ name: string }>) || [])
            .map((g) => normalizeGenre(g.name))
            .slice(0, 4),
          platforms: ["Streaming"],
          castCrew: credits.slice(0, 12).map((c) => ({
            personId: `person:${c.id}`,
            name: String(c.name || ""),
            role: String(c.character || "Cast"),
            photoUrl: c.profile_path
              ? `https://image.tmdb.org/t/p/w185${c.profile_path}`
              : "",
          })),
          similarKeys: similarItems.map((s) => s.mediaKey),
          similarItems,
        };
      }
    }
    if (!result && /^\d+$/.test(externalId)) {
      const show = await safeFetchJson<Record<string, unknown>>(
        `https://api.tvmaze.com/shows/${externalId}?embed[]=cast&embed[]=seasons&embed[]=images`,
      );
      if (show) {
        const mapped = mapTvmazeShow(show);
        const embedded = show._embedded as
          | {
              cast?: Array<{
                person: Record<string, unknown>;
                character: Record<string, unknown>;
              }>;
              seasons?: Array<unknown>;
              images?: Array<{ type: string; resolutions?: { original?: { url: string } } }>;
            }
          | undefined;
        const bgImg = embedded?.images?.find((img) => img.type === "background");
        if (bgImg?.resolutions?.original?.url) {
          mapped.backdropUrl = bgImg.resolutions.original.url;
        }
        if (embedded?.seasons?.length) {
          mapped.runtimeOrMeta = `${embedded.seasons.length} Seasons`;
        }
        if (embedded?.cast?.length) {
          mapped.castCrew = embedded.cast.slice(0, 12).map((c) => {
            const img = c.person.image as Record<string, string> | undefined;
            return {
              personId: `person:tvmaze-${c.person.id}`,
              name: String(c.person.name || ""),
              role: String(c.character?.name || "Cast"),
              photoUrl: img?.medium || "",
            };
          });
        }
        const simShows = await fetchLivePopularTv(1);
        mapped.similarItems = simShows
          .filter(
            (s) =>
              s.mediaKey !== mapped.mediaKey &&
              s.genres.some((g) => mapped.genres.includes(g)),
          )
          .slice(0, 8);
        mapped.similarKeys = mapped.similarItems.map((s) => s.mediaKey);
        result = mapped;
      }
    }
  } else if (mediaType === "Anime" && /^\d+$/.test(externalId)) {
    const [fullRes, charRes, recRes, aniData] = await Promise.all([
      safeFetchJson<{ data?: Record<string, unknown> }>(
        `https://api.jikan.moe/v4/anime/${externalId}/full`,
      ),
      safeFetchJson<{ data?: Array<Record<string, unknown>> }>(
        `https://api.jikan.moe/v4/anime/${externalId}/characters`,
      ),
      safeFetchJson<{ data?: Array<{ entry?: Record<string, unknown> }> }>(
        `https://api.jikan.moe/v4/anime/${externalId}/recommendations`,
      ),
      fetchAnilistGraphQL<{ Media?: Record<string, unknown> }>(
        `query ($malId: Int) {
          Media(idMal: $malId, type: ANIME) {
            id idMal title { english romaji } description(asHtml: false)
            coverImage { extraLarge large } bannerImage seasonYear episodes
            averageScore genres trailer { id site }
            characters(sort: ROLE, perPage: 10) {
              edges {
                role
                node { name { full } }
                voiceActors(language: JAPANESE) {
                  id
                  name { full }
                  image { large }
                }
              }
            }
          }
        }`,
        { malId: Number(externalId) },
      ),
    ]);

    const aniMedia = aniData?.Media ? mapAnilistMedia(aniData.Media) : null;
    if (fullRes?.data || aniMedia) {
      const base = fullRes?.data ? mapJikanAnime(fullRes.data) : aniMedia!;
      if (aniMedia) {
        base.backdropUrl = aniMedia.backdropUrl || base.backdropUrl;
        base.posterUrl = base.posterUrl || aniMedia.posterUrl;
        base.youtubeTrailerKey = base.youtubeTrailerKey || aniMedia.youtubeTrailerKey;
        if (!base.overview) base.overview = aniMedia.overview;
      }
      const cast: CastMember[] = [];
      const studios = (fullRes?.data?.studios as Array<{ name: string }> | undefined) || [];
      studios.slice(0, 2).forEach((st) => {
        cast.push({
          personId: `person:studio-${st.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
          name: st.name,
          role: "Animation Studio",
          photoUrl: makeAvatarSvg(st.name.slice(0, 2), "#9b59b6"),
        });
      });
      charRes?.data?.slice(0, 10).forEach((c) => {
        const vas = c.voice_actors as Array<Record<string, unknown>> | undefined;
        const va =
          vas?.find((v) => v.language === "Japanese")?.person as
            | Record<string, unknown>
            | undefined ||
          (vas?.[0]?.person as Record<string, unknown> | undefined);
        const charObj = c.character as Record<string, unknown> | undefined;
        if (va) {
          const imgs = va.images as Record<string, Record<string, string>> | undefined;
          cast.push({
            personId: `person:jikan-${va.mal_id}`,
            name: String(va.name || ""),
            role: `${String(charObj?.name || "Character")} (Voice)`,
            photoUrl: imgs?.jpg?.image_url || "",
          });
        }
      });
      if (cast.length === 0 && aniData?.Media?.characters) {
        const edges = (
          aniData.Media.characters as {
            edges?: Array<{
              node?: { name?: { full?: string } };
              voiceActors?: Array<{
                id?: number;
                name?: { full?: string };
                image?: { large?: string };
              }>;
            }>;
          }
        ).edges;
        edges?.forEach((edge) => {
          const va = edge.voiceActors?.[0];
          if (va?.name?.full) {
            cast.push({
              personId: `person:anilist-${va.id || va.name.full}`,
              name: va.name.full,
              role: `${edge.node?.name?.full || "Character"} (Voice)`,
              photoUrl: va.image?.large || "",
            });
          }
        });
      }
      base.castCrew = cast;
      const similarItems: MediaItem[] = [];
      recRes?.data?.slice(0, 8).forEach((rec) => {
        const entry = rec.entry;
        if (!entry) return;
        const imgs = entry.images as Record<string, Record<string, string>> | undefined;
        const id = String(entry.mal_id);
        similarItems.push({
          mediaKey: `Anime:${id}`,
          externalId: id,
          mediaType: "Anime",
          title: String(entry.title || "Anime"),
          overview: "",
          posterUrl: imgs?.jpg?.large_image_url || imgs?.jpg?.image_url || "",
          backdropUrl: imgs?.jpg?.large_image_url || imgs?.jpg?.image_url || "",
          releaseYear: "",
          runtimeOrMeta: "Anime",
          communityScore: 0,
          youtubeTrailerKey: "",
          genres: ["Animation"],
          platforms: ["Anime"],
          castCrew: [],
          similarKeys: [],
        });
      });
      base.similarItems = dedupeMedia(similarItems);
      base.similarKeys = base.similarItems.map((s) => s.mediaKey);
      result = base;
    }
  } else if (mediaType === "Game") {
    if (externalId.startsWith("steam-") || (hasRawg === false && /^\d+$/.test(externalId))) {
      const steamId = externalId.replace(/^steam-/, "");
      if (/^\d+$/.test(steamId)) {
        const res = await safeFetchJson<
          Record<string, { success: boolean; data?: Record<string, unknown> }>
        >(
          `https://store.steampowered.com/api/appdetails?appids=${steamId}&l=english`,
        );
        const appData = res?.[steamId]?.data;
        if (res?.[steamId]?.success && appData) {
          const screenshots =
            (appData.screenshots as Array<{ path_full: string }>) || [];
          const devs = (appData.developers as string[]) || [];
          const pubs = (appData.publishers as string[]) || [];
          const genres = ((appData.genres as Array<{ description: string }>) || [])
            .map((g) => normalizeGenre(g.description))
            .slice(0, 4);
          const platObj = (appData.platforms as Record<string, boolean>) || {};
          const platforms: string[] = [];
          if (platObj.windows) platforms.push("PC");
          if (platObj.mac) platforms.push("macOS");
          if (platObj.linux) platforms.push("Linux");
          const metaScore = Number(
            (appData.metacritic as { score?: number } | undefined)?.score || 0,
          );
          const releaseDateStr = String(
            (appData.release_date as { date?: string } | undefined)?.date || "",
          );
          const yearMatch = /\b(19|20)\d{2}\b/.exec(releaseDateStr);
          const castCrew: CastMember[] = [
            ...devs.map((d) => ({
              personId: `person:dev-${d.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
              name: d,
              role: "Developer",
              photoUrl: makeAvatarSvg(d.slice(0, 2), "#2ecc71"),
            })),
            ...pubs
              .filter((p) => !devs.includes(p))
              .map((p) => ({
                personId: `person:pub-${p.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
                name: p,
                role: "Publisher",
                photoUrl: makeAvatarSvg(p.slice(0, 2), "#16a085"),
              })),
          ];

          const simGames = await fetchLiveTopGames(1);
          const similarItems = simGames
            .filter(
              (g) =>
                g.externalId !== externalId &&
                g.externalId !== `steam-${steamId}` &&
                g.title.toLowerCase() !== String(appData.name || "").toLowerCase(),
            )
            .slice(0, 8);

          result = {
            mediaKey: key,
            externalId,
            mediaType: "Game",
            title: String(appData.name || titleHint || "Video Game"),
            overview: stripHtml(String(appData.short_description || appData.about_the_game || "")),
            posterUrl: `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${steamId}/library_600x900_2x.jpg`,
            backdropUrl:
              String(appData.background_raw || "") ||
              screenshots[0]?.path_full ||
              `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${steamId}/header.jpg`,
            releaseYear: yearMatch ? yearMatch[0] : "",
            runtimeOrMeta:
              metaScore > 0
                ? `Metacritic ${metaScore}${devs[0] ? ` • ${devs[0]}` : ""}`
                : devs[0] || "PC Game",
            communityScore: metaScore > 0 ? Number((metaScore / 20).toFixed(1)) : 4.4,
            youtubeTrailerKey: "",
            genres: genres.length ? genres : ["Action"],
            platforms: platforms.length ? platforms : ["PC"],
            castCrew,
            similarKeys: similarItems.map((s) => s.mediaKey),
            similarItems,
          };
        }
      }
    } else if (hasRawg && /^\d+$/.test(externalId)) {
      const [g, series] = await Promise.all([
        safeFetchJson<Record<string, unknown>>(
          `https://api.rawg.io/api/games/${externalId}?key=${serverConfig.rawgApiKey}`,
        ),
        safeFetchJson<{ results?: Array<Record<string, unknown>> }>(
          `https://api.rawg.io/api/games/${externalId}/game-series?page_size=6&key=${serverConfig.rawgApiKey}`,
        ),
      ]);
      if (g) {
        const mapped = mapRawgSummary(g);
        mapped.overview = String(g.description_raw || mapped.overview);
        const devs = ((g.developers as Array<{ name: string }>) || []).map((d) => ({
          personId: `person:dev-${d.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
          name: d.name,
          role: "Developer",
          photoUrl: makeAvatarSvg(d.name.slice(0, 2), "#2ecc71"),
        }));
        const pubs = ((g.publishers as Array<{ name: string }>) || []).map((p) => ({
          personId: `person:pub-${p.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
          name: p.name,
          role: "Publisher",
          photoUrl: makeAvatarSvg(p.name.slice(0, 2), "#16a085"),
        }));
        mapped.castCrew = [...devs, ...pubs];
        if (series?.results?.length) {
          mapped.similarItems = series.results.map(mapRawgSummary).slice(0, 8);
          mapped.similarKeys = mapped.similarItems.map((s) => s.mediaKey);
        }
        result = mapped;
      }
    }
  }

  // Fallback for legacy-* or unresolved IDs using titleHint or curated fallback
  if (!result && externalId.startsWith("legacy-") && titleHint) {
    const found = await searchCatalog(titleHint, mediaType);
    const best =
      found.find((f) => f.title.toLowerCase() === titleHint.toLowerCase()) || found[0];
    if (best && !best.externalId.startsWith("legacy-")) {
      const upgraded = await getMediaDetails(best.mediaType, best.externalId, titleHint);
      if (upgraded) result = upgraded;
    }
  }

  if (!result) {
    const fb =
      FALLBACK_CATALOG.find((m) => m.mediaKey === key) ||
      (titleHint
        ? FALLBACK_CATALOG.find(
            (m) =>
              m.mediaType === mediaType &&
              m.title.toLowerCase() === titleHint.toLowerCase(),
          )
        : undefined);
    if (fb) result = fb;
  }

  if (result) {
    catalogCache.set(`detail:${key}`, result, THIRTY_MIN);
  }
  return result;
}

export async function getPersonDetails(personId: string): Promise<PersonProfile | null> {
  const cached = catalogCache.get(`person:${personId}`) as PersonProfile | null;
  if (cached) return cached;

  let prof: PersonProfile | null = null;

  if (personId.startsWith("person:tvmaze-")) {
    const rawId = personId.replace("person:tvmaze-", "");
    const [p, credits] = await Promise.all([
      safeFetchJson<Record<string, unknown>>(`https://api.tvmaze.com/people/${rawId}`),
      safeFetchJson<Array<{ _embedded?: { show?: Record<string, unknown> } }>>(
        `https://api.tvmaze.com/people/${rawId}/castcredits?embed=show`,
      ),
    ]);
    if (p) {
      const img = p.image as Record<string, string> | undefined;
      const mappedCredits: PersonCredit[] = [];
      credits?.slice(0, 20).forEach((c) => {
        const s = c._embedded?.show;
        if (s) {
          const showItem = mapTvmazeShow(s);
          mappedCredits.push({
            mediaKey: showItem.mediaKey,
            externalId: showItem.externalId,
            mediaType: "TV-Show",
            title: showItem.title,
            posterUrl: showItem.posterUrl,
            releaseYear: showItem.releaseYear,
            popularity: Number(s.weight || 50),
            role: "Cast",
          });
        }
      });
      prof = {
        personId,
        name: String(p.name || "Artist"),
        biography: `Television & screen performer featured in ${mappedCredits.length} credited series.`,
        photoUrl: img?.original || img?.medium || "",
        birthday: String(p.birthday || ""),
        birthplace: String((p.country as Record<string, string> | undefined)?.name || ""),
        department: "Acting",
        credits: mappedCredits,
      };
    }
  } else if (personId.startsWith("person:jikan-")) {
    const rawId = personId.replace("person:jikan-", "");
    const res = await safeFetchJson<{ data?: Record<string, unknown> }>(
      `https://api.jikan.moe/v4/people/${rawId}/full`,
    );
    if (res?.data) {
      const d = res.data;
      const imgs = d.images as Record<string, Record<string, string>> | undefined;
      const voices = (d.voices as Array<Record<string, unknown>>) || [];
      const credits: PersonCredit[] = voices.slice(0, 20).map((v) => {
        const a = v.anime as Record<string, unknown>;
        const ch = v.character as Record<string, unknown>;
        const aImgs = a.images as Record<string, Record<string, string>> | undefined;
        return {
          mediaKey: `Anime:${a.mal_id}`,
          externalId: String(a.mal_id),
          mediaType: "Anime",
          title: String(a.title || ""),
          posterUrl: aImgs?.jpg?.image_url || "",
          releaseYear: "",
          popularity: 80,
          role: `${String(ch?.name || "Character")} (Voice)`,
        };
      });
      prof = {
        personId,
        name: String(d.name || "Voice Actor"),
        biography: String(d.about || "Acclaimed anime & game voice actor."),
        photoUrl: imgs?.jpg?.image_url || "",
        birthday: String(d.birthday || "").slice(0, 10),
        birthplace: "Japan",
        department: "Voice Acting",
        credits,
      };
    }
  } else if (hasTmdb && /^person:\d+$/.test(personId)) {
    const rawId = personId.replace("person:", "");
    const p = await safeFetchJson<Record<string, unknown>>(
      `https://api.themoviedb.org/3/person/${rawId}?append_to_response=combined_credits&api_key=${serverConfig.tmdbApiKey}`,
    );
    if (p) {
      const cast = (
        (p.combined_credits as { cast?: Array<Record<string, unknown>> })?.cast || []
      )
        .filter((c) => c.media_type === "movie" || c.media_type === "tv")
        .slice(0, 24);
      const credits: PersonCredit[] = cast.map((c) => {
        const mt: MediaType = c.media_type === "tv" ? "TV-Show" : "Movie";
        return {
          mediaKey: `${mt}:${c.id}`,
          externalId: String(c.id),
          mediaType: mt,
          title: String(c.title || c.name || ""),
          posterUrl: c.poster_path
            ? `https://image.tmdb.org/t/p/w500${c.poster_path}`
            : "",
          releaseYear: String(c.release_date || c.first_air_date || "").slice(0, 4),
          popularity: Number(c.popularity || 0),
          role: String(c.character || "Cast"),
        };
      });
      prof = {
        personId,
        name: String(p.name || ""),
        biography: String(p.biography || ""),
        photoUrl: p.profile_path
          ? `https://image.tmdb.org/t/p/w185${p.profile_path}`
          : "",
        birthday: String(p.birthday || ""),
        birthplace: String(p.place_of_birth || ""),
        department: String(p.known_for_department || "Acting"),
        credits,
      };
    }
  }

  if (prof) {
    catalogCache.set(`person:${personId}`, prof, THIRTY_MIN);
  }
  return prof;
}
