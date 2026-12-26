import { CURATED_CATALOG, CURATED_PEOPLE } from "../data/curatedCatalog";
import type {
  CastMember,
  MediaItem,
  MediaType,
  PersonCredit,
  PersonProfile,
} from "../types/models";

const TMDB_KEY = (import.meta.env.VITE_TMDB_API_KEY ?? "").trim();
const RAWG_KEY = (import.meta.env.VITE_RAWG_API_KEY ?? "").trim();
const OMDB_KEY = (import.meta.env.VITE_OMDB_API_KEY ?? "").trim();

const hasTmdb = Boolean(TMDB_KEY) && !TMDB_KEY.includes("your-");
const hasRawg = Boolean(RAWG_KEY) && !RAWG_KEY.includes("your-");
const hasOmdb = Boolean(OMDB_KEY) && !OMDB_KEY.includes("your-");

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
  27: "Horror",
  9648: "Mystery",
  10749: "Romance",
  878: "Sci-Fi",
  53: "Thriller",
  10759: "Action",
  10765: "Sci-Fi",
};

const GLOBAL_GENRES = [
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

// Ephemeral in-memory session cache for the global catalog ONLY.
// Never contains personal legacy-* backup entries and NEVER writes to Supabase/DB.
const globalCatalogMemory = new Map<string, MediaItem>();
const memoryPersonCache = new Map<string, PersonProfile>();

CURATED_CATALOG.forEach((m) => globalCatalogMemory.set(m.mediaKey, m));
Object.values(CURATED_PEOPLE).forEach((p) => memoryPersonCache.set(p.personId, p));

function rememberGlobal(items: MediaItem[]): MediaItem[] {
  for (const item of items) {
    if (!item || !item.mediaKey || item.externalId.startsWith("legacy-")) continue;
    globalCatalogMemory.set(item.mediaKey, item);
  }
  return items;
}

function dedupeMedia(items: MediaItem[]): MediaItem[] {
  const seenKey = new Set<string>();
  const seenSig = new Set<string>();
  const out: MediaItem[] = [];
  for (const item of items) {
    if (!item || !item.title) continue;
    const sig = `${item.mediaType}:${item.title.trim().toLowerCase()}`;
    if (seenKey.has(item.mediaKey) || seenSig.has(sig)) continue;
    seenKey.add(item.mediaKey);
    seenSig.add(sig);
    out.push(item);
  }
  return out;
}

async function safeFetchJson<T>(url: string, timeoutMs = 4500): Promise<T | null> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  } finally {
    window.clearTimeout(timer);
  }
}

export function normalizeMediaType(raw: string): MediaType {
  const val = raw.trim().toLowerCase();
  if (val === "movie" || val === "movies") return "Movie";
  if (val === "tv-show" || val === "tv" || val === "tv show" || val === "series") {
    return "TV-Show";
  }
  if (val === "anime") return "Anime";
  if (val === "game" || val === "games" || val === "video game") return "Game";
  return "Movie";
}

function isBrowserHttp(): boolean {
  return typeof window !== "undefined" && /^https?:$/i.test(window.location.protocol);
}

export interface DiscoveryShelves {
  featured: MediaItem;
  spotlights: MediaItem[];
  trending: MediaItem[];
  topRatedMovies: MediaItem[];
  popularTv: MediaItem[];
  topGames: MediaItem[];
  popularAnime: MediaItem[];
  allGenres: string[];
}

export const mediaApi = {
  async getDiscoveryShelves(): Promise<DiscoveryShelves> {
    // 1. Prefer the backend Express global catalog aggregator (zero DB writes)
    if (isBrowserHttp()) {
      const serverData = await safeFetchJson<DiscoveryShelves>(
        "/api/catalog/discover",
        8000,
      );
      if (serverData && serverData.featured) {
        rememberGlobal([
          ...(serverData.spotlights || []),
          ...(serverData.trending || []),
          ...(serverData.topRatedMovies || []),
          ...(serverData.popularTv || []),
          ...(serverData.topGames || []),
          ...(serverData.popularAnime || []),
        ]);
        return {
          ...serverData,
          spotlights: serverData.spotlights?.length
            ? serverData.spotlights
            : [serverData.featured],
          allGenres: serverData.allGenres?.length ? serverData.allGenres : GLOBAL_GENRES,
        };
      }
    }

    // 2. Fallback: live direct public API calls (for static hosting without Express)
    let topRatedMovies: MediaItem[] = [];
    let popularTv: MediaItem[] = [];
    let topGames: MediaItem[] = [];
    let popularAnime: MediaItem[] = [];
    let trending: MediaItem[] = [];

    const tasks: Array<Promise<void>> = [
      (async () => {
        if (hasTmdb) {
          const [trendRes, topRes, tvRes] = await Promise.all([
            safeFetchJson<{ results?: Array<Record<string, unknown>> }>(
              `https://api.themoviedb.org/3/trending/all/week?api_key=${TMDB_KEY}`,
            ),
            safeFetchJson<{ results?: Array<Record<string, unknown>> }>(
              `https://api.themoviedb.org/3/movie/top_rated?api_key=${TMDB_KEY}`,
            ),
            safeFetchJson<{ results?: Array<Record<string, unknown>> }>(
              `https://api.themoviedb.org/3/tv/popular?api_key=${TMDB_KEY}`,
            ),
          ]);
          if (trendRes?.results?.length) {
            trending = trendRes.results
              .filter((r) => r.media_type === "movie" || r.media_type === "tv")
              .slice(0, 14)
              .map(mapTmdbSummary);
          }
          if (topRes?.results?.length) {
            topRatedMovies = topRes.results
              .slice(0, 16)
              .map((r) => mapTmdbSummary({ ...r, media_type: "movie" }));
          }
          if (tvRes?.results?.length) {
            popularTv = tvRes.results
              .slice(0, 16)
              .map((r) => mapTmdbSummary({ ...r, media_type: "tv" }));
          }
        } else {
          const [rss, tvShows] = await Promise.all([
            safeFetchJson<{ feed?: { entry?: Array<Record<string, unknown>> } }>(
              "https://itunes.apple.com/us/rss/topmovies/limit=18/json",
            ),
            safeFetchJson<Array<Record<string, unknown>>>(
              "https://api.tvmaze.com/shows?page=0",
            ),
          ]);
          if (rss?.feed?.entry?.length) {
            topRatedMovies = rss.feed.entry.slice(0, 16).map(mapItunesRssEntry);
          }
          if (tvShows?.length) {
            popularTv = [...tvShows]
              .sort((a, b) => Number(b.weight || 0) - Number(a.weight || 0))
              .slice(0, 16)
              .map(mapTvmazeShow);
          }
        }
      })(),
      (async () => {
        const jikan = await safeFetchJson<{ data?: Array<Record<string, unknown>> }>(
          "https://api.jikan.moe/v4/top/anime?filter=bypopularity&sfw=true&limit=16",
        );
        if (jikan?.data?.length) {
          popularAnime = jikan.data.map(mapJikanAnime);
        }
      })(),
      (async () => {
        if (hasRawg) {
          const rawg = await safeFetchJson<{ results?: Array<Record<string, unknown>> }>(
            `https://api.rawg.io/api/games?ordering=-added&metacritic=80,100&page_size=16&key=${RAWG_KEY}`,
          );
          if (rawg?.results?.length) {
            topGames = rawg.results.map(mapRawgSummary);
          }
        } else {
          const deals = await safeFetchJson<Array<Record<string, unknown>>>(
            "https://www.cheapshark.com/api/1.0/deals?storeID=1&metacritic=80&sortBy=Metacritic&pageSize=22",
          );
          if (deals?.length) {
            topGames = dedupeMedia(
              deals
                .filter((d) => d.steamAppID && String(d.steamAppID) !== "null")
                .map((d) => {
                  const sid = String(d.steamAppID);
                  const meta = Number(d.metacriticScore || 0);
                  return {
                    mediaKey: `Game:steam-${sid}`,
                    externalId: `steam-${sid}`,
                    mediaType: "Game" as MediaType,
                    title: String(d.title || "Game"),
                    overview: `${String(d.title || "Game")} — PC / Console Game.`,
                    posterUrl: `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${sid}/library_600x900_2x.jpg`,
                    backdropUrl: `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${sid}/header.jpg`,
                    releaseYear: "",
                    runtimeOrMeta: meta > 0 ? `Metacritic ${meta}` : "PC Game",
                    communityScore: meta > 0 ? Number((meta / 20).toFixed(1)) : 4.4,
                    youtubeTrailerKey: "",
                    genres: ["Action"],
                    platforms: ["PC"],
                    castCrew: [],
                    similarKeys: [],
                  };
                }),
            ).slice(0, 16);
          }
        }
      })(),
    ];

    await Promise.all(tasks);

    if (!topRatedMovies.length) {
      topRatedMovies = CURATED_CATALOG.filter((m) => m.mediaType === "Movie");
    }
    if (!popularTv.length) {
      popularTv = CURATED_CATALOG.filter((m) => m.mediaType === "TV-Show");
    }
    if (!topGames.length) {
      topGames = CURATED_CATALOG.filter((m) => m.mediaType === "Game");
    }
    if (!popularAnime.length) {
      popularAnime = CURATED_CATALOG.filter((m) => m.mediaType === "Anime");
    }
    if (!trending.length) {
      trending = dedupeMedia([
        ...topRatedMovies.slice(0, 4),
        ...popularAnime.slice(0, 4),
        ...popularTv.slice(0, 4),
        ...topGames.slice(0, 4),
      ]);
    }

    rememberGlobal([
      ...trending,
      ...topRatedMovies,
      ...popularTv,
      ...topGames,
      ...popularAnime,
    ]);

    const spotlights = dedupeMedia([
      ...popularAnime.filter((a) => a.youtubeTrailerKey).slice(0, 2),
      ...trending,
    ]).slice(0, 5);
    const featured = spotlights[0] || CURATED_CATALOG[0];

    const genreSet = new Set<string>(GLOBAL_GENRES);
    [...trending, ...topRatedMovies, ...popularTv, ...topGames, ...popularAnime].forEach(
      (item) => item.genres.forEach((g) => genreSet.add(g)),
    );

    return {
      featured,
      spotlights: spotlights.length ? spotlights : [featured],
      trending,
      topRatedMovies,
      popularTv,
      topGames,
      popularAnime,
      allGenres: Array.from(genreSet).sort(),
    };
  },

  async browseGlobalCatalog(params: {
    category: MediaType | "All";
    genre: string;
    page?: number;
  }): Promise<MediaItem[]> {
    const page = Math.max(1, params.page || 1);
    if (isBrowserHttp()) {
      const qs = new URLSearchParams({
        category: params.category,
        genre: params.genre,
        page: String(page),
      });
      const res = await safeFetchJson<{ items?: MediaItem[] }>(
        `/api/catalog/browse?${qs.toString()}`,
        8000,
      );
      if (res?.items) {
        return rememberGlobal(res.items);
      }
    }

    // Fallback: filter session global catalog memory + curated catalog
    const pool = Array.from(globalCatalogMemory.values());
    const filtered = pool.filter((item) => {
      const catOk = params.category === "All" || item.mediaType === params.category;
      const genOk = params.genre === "All" || item.genres.includes(params.genre);
      return catOk && genOk;
    });
    return filtered.slice((page - 1) * 20, page * 20);
  },

  async searchMedia(
    query: string,
    filterType: MediaType | "All" = "All",
  ): Promise<MediaItem[]> {
    const q = query.trim();
    if (!q) return [];

    if (isBrowserHttp()) {
      const qs = new URLSearchParams({ q, type: filterType });
      const res = await safeFetchJson<{ items?: MediaItem[] }>(
        `/api/catalog/search?${qs.toString()}`,
        7000,
      );
      if (res?.items && res.items.length > 0) {
        return rememberGlobal(res.items);
      }
    }

    const lower = q.toLowerCase();
    const localMatches = CURATED_CATALOG.filter(
      (item) =>
        (filterType === "All" || item.mediaType === filterType) &&
        (item.title.toLowerCase().includes(lower) ||
          item.genres.some((g) => g.toLowerCase().includes(lower)) ||
          item.castCrew.some((c) => c.name.toLowerCase().includes(lower))),
    );

    const results: MediaItem[] = [...localMatches];
    const tasks: Array<Promise<void>> = [];

    if (filterType === "All" || filterType === "Movie" || filterType === "TV-Show") {
      if (hasTmdb) {
        tasks.push(
          (async () => {
            const res = await safeFetchJson<{ results?: Array<Record<string, unknown>> }>(
              `https://api.themoviedb.org/3/search/multi?query=${encodeURIComponent(q)}&api_key=${TMDB_KEY}`,
            );
            res?.results
              ?.filter((r) => r.media_type === "movie" || r.media_type === "tv")
              .slice(0, 6)
              .forEach((r) => {
                const mapped = mapTmdbSummary(r);
                if (filterType === "All" || mapped.mediaType === filterType) {
                  results.push(mapped);
                }
              });
          })(),
        );
      } else {
        if (filterType === "All" || filterType === "TV-Show") {
          tasks.push(
            (async () => {
              const data = await safeFetchJson<Array<{ show: Record<string, unknown> }>>(
                `https://api.tvmaze.com/search/shows?q=${encodeURIComponent(q)}`,
              );
              data?.slice(0, 5).forEach((entry) => {
                results.push(mapTvmazeShow(entry.show));
              });
            })(),
          );
        }
        if (filterType === "All" || filterType === "Movie") {
          tasks.push(
            (async () => {
              if (hasOmdb) {
                const omdb = await safeFetchJson<{ Search?: Array<Record<string, string>> }>(
                  `https://www.omdbapi.com/?s=${encodeURIComponent(q)}&type=movie&apikey=${OMDB_KEY}`,
                );
                omdb?.Search?.slice(0, 4).forEach((m) => {
                  results.push({
                    mediaKey: `Movie:${m.imdbID}`,
                    externalId: m.imdbID,
                    mediaType: "Movie",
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
                  });
                });
                return;
              }
              const itunes = await safeFetchJson<{ results?: Array<Record<string, unknown>> }>(
                `https://itunes.apple.com/search?term=${encodeURIComponent(q)}&media=movie&entity=movie&limit=5`,
              );
              itunes?.results?.forEach((m) => {
                const id = String(m.trackId || "");
                const art = String(m.artworkUrl100 || "").replace("100x100bb", "600x900bb");
                results.push({
                  mediaKey: `Movie:itunes-${id}`,
                  externalId: `itunes-${id}`,
                  mediaType: "Movie",
                  title: String(m.trackName || q),
                  overview: String(m.longDescription || m.shortDescription || ""),
                  posterUrl: art,
                  backdropUrl: art,
                  releaseYear: String(m.releaseDate || "").slice(0, 4),
                  runtimeOrMeta: m.trackTimeMillis
                    ? `${Math.round(Number(m.trackTimeMillis) / 60000)}m`
                    : "Feature Film",
                  communityScore: 4.1,
                  youtubeTrailerKey: "",
                  genres: m.primaryGenreName ? [String(m.primaryGenreName)] : ["Drama"],
                  platforms: ["Digital"],
                  castCrew: [],
                  similarKeys: [],
                });
              });
            })(),
          );
        }
      }
    }

    if (filterType === "All" || filterType === "Anime") {
      tasks.push(
        (async () => {
          const jikan = await safeFetchJson<{ data?: Array<Record<string, unknown>> }>(
            `https://api.jikan.moe/v4/anime?q=${encodeURIComponent(q)}&sfw=true&limit=5`,
          );
          jikan?.data?.forEach((a) => results.push(mapJikanAnime(a)));
        })(),
      );
    }

    if (filterType === "All" || filterType === "Game") {
      if (hasRawg) {
        tasks.push(
          (async () => {
            const rawg = await safeFetchJson<{ results?: Array<Record<string, unknown>> }>(
              `https://api.rawg.io/api/games?search=${encodeURIComponent(q)}&page_size=5&key=${RAWG_KEY}`,
            );
            rawg?.results?.forEach((g) => results.push(mapRawgSummary(g)));
          })(),
        );
      } else {
        tasks.push(
          (async () => {
            const games = await safeFetchJson<Array<Record<string, unknown>>>(
              `https://www.cheapshark.com/api/1.0/games?title=${encodeURIComponent(q)}&limit=5`,
            );
            games?.forEach((g) => {
              const steamId = g.steamAppID ? String(g.steamAppID) : "";
              const gameId = steamId ? `steam-${steamId}` : `cs-${String(g.gameID || "")}`;
              const poster = steamId
                ? `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${steamId}/library_600x900_2x.jpg`
                : String(g.thumb || "");
              results.push({
                mediaKey: `Game:${gameId}`,
                externalId: gameId,
                mediaType: "Game",
                title: String(g.external || "Untitled Game"),
                overview: `${String(g.external || "Video Game")} — PC / Console Game.`,
                posterUrl: poster,
                backdropUrl: steamId
                  ? `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${steamId}/header.jpg`
                  : poster,
                releaseYear: "",
                runtimeOrMeta: "Video Game",
                communityScore: 4.2,
                youtubeTrailerKey: "",
                genres: ["Action"],
                platforms: ["PC"],
                castCrew: [],
                similarKeys: [],
              });
            });
          })(),
        );
      }
    }

    await Promise.all(tasks);
    return rememberGlobal(dedupeMedia(results));
  },

  async searchPeople(query: string): Promise<PersonProfile[]> {
    const q = query.trim();
    if (!q) return [];

    if (isBrowserHttp()) {
      const res = await safeFetchJson<{ people?: PersonProfile[] }>(
        `/api/catalog/people/search?q=${encodeURIComponent(q)}`,
        6000,
      );
      if (res?.people && res.people.length > 0) {
        res.people.forEach((p) => memoryPersonCache.set(p.personId, p));
        return res.people;
      }
    }

    const low = q.toLowerCase();
    const matches: PersonProfile[] = Object.values(CURATED_PEOPLE).filter((p) =>
      p.name.toLowerCase().includes(low),
    );
    const tvPeople = await safeFetchJson<Array<{ person: Record<string, unknown> }>>(
      `https://api.tvmaze.com/search/people?q=${encodeURIComponent(q)}`,
    );
    tvPeople?.slice(0, 4).forEach((entry) => {
      const p = entry.person;
      const pid = `person:tvmaze-${p.id}`;
      if (!matches.some((m) => m.personId === pid)) {
        const img = p.image as Record<string, string> | undefined;
        const profile: PersonProfile = {
          personId: pid,
          name: String(p.name || ""),
          biography: "",
          photoUrl: img?.medium || img?.original || "",
          birthday: String(p.birthday || ""),
          birthplace: String((p.country as Record<string, string> | undefined)?.name || ""),
          department: "Acting",
          credits: [],
        };
        memoryPersonCache.set(pid, profile);
        matches.push(profile);
      }
    });
    return matches;
  },

  async getMediaDetails(
    mediaType: MediaType,
    externalId: string,
    titleHint?: string,
  ): Promise<MediaItem | null> {
    const key = `${mediaType}:${externalId}`;

    // 1. Live full details from the Express API backend (never writes to DB)
    if (isBrowserHttp()) {
      const qs = titleHint ? `?title=${encodeURIComponent(titleHint)}` : "";
      const serverRes = await safeFetchJson<{ item?: MediaItem }>(
        `/api/catalog/media/${encodeURIComponent(mediaType)}/${encodeURIComponent(externalId)}${qs}`,
        9000,
      );
      if (serverRes?.item) {
        rememberGlobal([serverRes.item, ...(serverRes.item.similarItems || [])]);
        return serverRes.item;
      }
    }

    // 2. Session memory cache check (only if already fully hydrated)
    const inMem = globalCatalogMemory.get(key);
    if (inMem && inMem.overview && (inMem.castCrew.length > 0 || inMem.similarItems?.length)) {
      return inMem;
    }

    // 3. Direct public API fallback when running without the Express server
    if (mediaType === "Anime" && /^\d+$/.test(externalId)) {
      const [fullRes, charRes] = await Promise.all([
        safeFetchJson<{ data?: Record<string, unknown> }>(
          `https://api.jikan.moe/v4/anime/${externalId}/full`,
        ),
        safeFetchJson<{ data?: Array<Record<string, unknown>> }>(
          `https://api.jikan.moe/v4/anime/${externalId}/characters`,
        ),
      ]);
      if (fullRes?.data) {
        const item = mapJikanAnime(fullRes.data);
        const cast: CastMember[] = [];
        charRes?.data?.slice(0, 10).forEach((c) => {
          const vas = c.voice_actors as Array<Record<string, unknown>> | undefined;
          const va = vas?.[0]?.person as Record<string, unknown> | undefined;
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
        if (cast.length) item.castCrew = cast;
        rememberGlobal([item]);
        return item;
      }
    }

    if (mediaType === "TV-Show" && /^\d+$/.test(externalId) && !hasTmdb) {
      const show = await safeFetchJson<Record<string, unknown>>(
        `https://api.tvmaze.com/shows/${externalId}?embed[]=cast&embed[]=seasons`,
      );
      if (show) {
        const item = mapTvmazeShow(show);
        const embedded = show._embedded as
          | {
              cast?: Array<{
                person: Record<string, unknown>;
                character: Record<string, unknown>;
              }>;
              seasons?: Array<unknown>;
            }
          | undefined;
        if (embedded?.seasons) {
          item.runtimeOrMeta = `${embedded.seasons.length} Seasons`;
        }
        if (embedded?.cast) {
          item.castCrew = embedded.cast.slice(0, 10).map((c) => {
            const img = c.person.image as Record<string, string> | undefined;
            return {
              personId: `person:tvmaze-${c.person.id}`,
              name: String(c.person.name || ""),
              role: String(c.character?.name || "Cast"),
              photoUrl: img?.medium || "",
            };
          });
        }
        rememberGlobal([item]);
        return item;
      }
    }

    if (
      (mediaType === "Movie" || mediaType === "TV-Show") &&
      hasTmdb &&
      /^\d+$/.test(externalId)
    ) {
      const tmdbType = mediaType === "Movie" ? "movie" : "tv";
      const detail = await safeFetchJson<Record<string, unknown>>(
        `https://api.themoviedb.org/3/${tmdbType}/${externalId}?append_to_response=videos,credits,similar&api_key=${TMDB_KEY}`,
      );
      if (detail) {
        const videos =
          (detail.videos as { results?: Array<Record<string, string>> })?.results || [];
        const trailer =
          videos.find((v) => v.site === "YouTube" && v.type === "Trailer") ||
          videos.find((v) => v.site === "YouTube");
        const credits =
          (detail.credits as { cast?: Array<Record<string, unknown>> })?.cast || [];
        const similar =
          (detail.similar as { results?: Array<Record<string, unknown>> })?.results || [];
        const simItems = similar
          .slice(0, 8)
          .map((s) => mapTmdbSummary({ ...s, media_type: tmdbType }));
        rememberGlobal(simItems);

        const item: MediaItem = {
          mediaKey: key,
          externalId,
          mediaType,
          title: String(detail.title || detail.name || ""),
          overview: String(detail.overview || ""),
          posterUrl: detail.poster_path
            ? `https://image.tmdb.org/t/p/w500${detail.poster_path}`
            : "",
          backdropUrl: detail.backdrop_path
            ? `https://image.tmdb.org/t/p/w1280${detail.backdrop_path}`
            : "",
          releaseYear: String(detail.release_date || detail.first_air_date || "").slice(0, 4),
          runtimeOrMeta:
            mediaType === "Movie" && detail.runtime
              ? `${Math.floor(Number(detail.runtime) / 60)}h ${Number(detail.runtime) % 60}m`
              : detail.number_of_seasons
                ? `${detail.number_of_seasons} Seasons`
                : mediaType,
          communityScore: Number((Number(detail.vote_average || 0) / 2).toFixed(1)),
          youtubeTrailerKey: trailer?.key || "",
          genres: ((detail.genres as Array<{ name: string }>) || []).map((g) => g.name),
          platforms: ["Streaming"],
          castCrew: credits.slice(0, 12).map((c) => ({
            personId: `person:${c.id}`,
            name: String(c.name || ""),
            role: String(c.character || "Cast"),
            photoUrl: c.profile_path
              ? `https://image.tmdb.org/t/p/w185${c.profile_path}`
              : "",
          })),
          similarKeys: simItems.map((s) => s.mediaKey),
          similarItems: simItems,
        };
        rememberGlobal([item]);
        return item;
      }
    }

    if (mediaType === "Game" && hasRawg && /^\d+$/.test(externalId)) {
      const g = await safeFetchJson<Record<string, unknown>>(
        `https://api.rawg.io/api/games/${externalId}?key=${RAWG_KEY}`,
      );
      if (g) {
        const mapped = mapRawgSummary(g);
        mapped.overview = String(g.description_raw || mapped.overview);
        rememberGlobal([mapped]);
        return mapped;
      }
    }

    if (externalId.startsWith("legacy-") && titleHint) {
      const found = await this.searchMedia(titleHint, mediaType);
      const best =
        found.find((f) => f.title.toLowerCase() === titleHint.toLowerCase()) || found[0];
      if (best && !best.externalId.startsWith("legacy-")) {
        return this.getMediaDetails(best.mediaType, best.externalId, titleHint);
      }
    }

    return inMem || CURATED_CATALOG.find((c) => c.mediaKey === key) || null;
  },

  async getPersonDetails(personId: string): Promise<PersonProfile | null> {
    if (isBrowserHttp()) {
      const serverRes = await safeFetchJson<{ person?: PersonProfile }>(
        `/api/catalog/person/${encodeURIComponent(personId)}`,
        8000,
      );
      if (serverRes?.person) {
        memoryPersonCache.set(personId, serverRes.person);
        return serverRes.person;
      }
    }

    const curated = CURATED_PEOPLE[personId];
    if (curated) return curated;
    const cached = memoryPersonCache.get(personId);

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
        credits?.slice(0, 16).forEach((c) => {
          const s = c._embedded?.show;
          if (s) {
            const showItem = mapTvmazeShow(s);
            rememberGlobal([showItem]);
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
        const prof: PersonProfile = {
          personId,
          name: String(p.name || cached?.name || "Artist"),
          biography: `Television & screen performer featured in ${mappedCredits.length} credited series.`,
          photoUrl: img?.original || img?.medium || cached?.photoUrl || "",
          birthday: String(p.birthday || ""),
          birthplace: String((p.country as Record<string, string> | undefined)?.name || ""),
          department: "Acting",
          credits: mappedCredits,
        };
        memoryPersonCache.set(personId, prof);
        return prof;
      }
    }

    return cached || null;
  },

  async enrichLegacyItem(params: {
    title: string;
    mediaType: MediaType;
    imgUrl?: string;
    skipNetwork?: boolean;
  }): Promise<MediaItem> {
    const cleanTitle = params.title.trim();
    const normLower = cleanTitle.toLowerCase();

    const curated = CURATED_CATALOG.find(
      (c) =>
        c.mediaType === params.mediaType && c.title.toLowerCase() === normLower,
    );
    if (curated) {
      return {
        ...curated,
        posterUrl: curated.posterUrl || params.imgUrl || "",
      };
    }

    if (!params.skipNetwork) {
      const found = await this.searchMedia(cleanTitle, params.mediaType);
      const best =
        found.find((f) => f.title.toLowerCase() === normLower) || found[0];
      if (best) {
        const detailed = await this.getMediaDetails(
          best.mediaType,
          best.externalId,
          cleanTitle,
        );
        const merged = detailed || best;
        return {
          ...merged,
          posterUrl: merged.posterUrl || params.imgUrl || "",
          backdropUrl:
            merged.backdropUrl || merged.posterUrl || params.imgUrl || "",
        };
      }
    }

    const slug =
      normLower.replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "item";
    return {
      mediaKey: `${params.mediaType}:legacy-${slug}`,
      externalId: `legacy-${slug}`,
      mediaType: params.mediaType,
      title: cleanTitle,
      overview: `Imported ${params.mediaType} entry from MediaVault v1. Open Details to load live metadata.`,
      posterUrl: params.imgUrl || "",
      backdropUrl: params.imgUrl || "",
      releaseYear: "",
      runtimeOrMeta: params.mediaType,
      communityScore: 0,
      youtubeTrailerKey: "",
      genres: [params.mediaType],
      platforms: [],
      castCrew: [],
      similarKeys: [],
    };
  },

  getSimilarMedia(item: MediaItem): MediaItem[] {
    if (item.similarItems && item.similarItems.length > 0) {
      return item.similarItems;
    }
    const out: MediaItem[] = [];
    for (const key of item.similarKeys) {
      const found =
        globalCatalogMemory.get(key) ||
        CURATED_CATALOG.find((c) => c.mediaKey === key);
      if (found) out.push(found);
    }
    if (out.length < 4) {
      CURATED_CATALOG.filter(
        (c) =>
          c.mediaKey !== item.mediaKey &&
          (c.mediaType === item.mediaType ||
            c.genres.some((g) => item.genres.includes(g))),
      )
        .slice(0, 6 - out.length)
        .forEach((c) => {
          if (!out.some((o) => o.mediaKey === c.mediaKey)) out.push(c);
        });
    }
    return out;
  },

  getAllKnownMedia(): MediaItem[] {
    return Array.from(globalCatalogMemory.values());
  },
};

function mapTmdbSummary(r: Record<string, unknown>): MediaItem {
  const mt: MediaType = r.media_type === "tv" ? "TV-Show" : "Movie";
  const id = String(r.id);
  const genreIds = Array.isArray(r.genre_ids) ? (r.genre_ids as number[]) : [];
  const genres = Array.from(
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
      : "",
    releaseYear: String(r.release_date || r.first_air_date || "").slice(0, 4),
    runtimeOrMeta: mt,
    communityScore: Number((Number(r.vote_average || 0) / 2).toFixed(1)),
    youtubeTrailerKey: "",
    genres: genres.length ? genres.slice(0, 4) : ["Drama"],
    platforms: ["Streaming"],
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
    (entry["im:name"] as Record<string, string> | undefined)?.label || "Movie",
  );
  const summary = String(
    (entry.summary as Record<string, string> | undefined)?.label || "",
  );
  const images = (entry["im:image"] as Array<Record<string, string>>) || [];
  const largest = images[images.length - 1]?.label || "";
  const poster = largest ? largest.replace(/\d+x\d+bb/, "600x900bb") : "";
  const catAttr = (entry.category as Record<string, unknown> | undefined)?.attributes as
    | Record<string, string>
    | undefined;
  const relDate = String(
    (entry["im:releaseDate"] as Record<string, string> | undefined)?.label || "",
  );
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
    genres: [catAttr?.label || "Drama"],
    platforms: ["Digital"],
    castCrew: [],
    similarKeys: [],
  };
}

function mapTvmazeShow(show: Record<string, unknown>): MediaItem {
  const id = String(show.id);
  const img = show.image as Record<string, string> | undefined;
  const rating = (show.rating as Record<string, number> | undefined)?.average || 0;
  const rawSummary = String(show.summary || "").replace(/<[^>]+>/g, "");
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
    genres: (show.genres as string[]) || ["Drama"],
    platforms: ["TV"],
    castCrew: [],
    similarKeys: [],
  };
}

function mapJikanAnime(a: Record<string, unknown>): MediaItem {
  const id = String(a.mal_id);
  const imgs = a.images as Record<string, Record<string, string>> | undefined;
  const trailer = a.trailer as Record<string, string> | undefined;
  const genres = ((a.genres as Array<{ name: string }>) || []).map((g) => g.name);
  return {
    mediaKey: `Anime:${id}`,
    externalId: id,
    mediaType: "Anime",
    title: String(a.title_english || a.title || "Untitled Anime"),
    overview: String(a.synopsis || ""),
    posterUrl: imgs?.jpg?.large_image_url || imgs?.jpg?.image_url || "",
    backdropUrl: imgs?.jpg?.large_image_url || imgs?.jpg?.image_url || "",
    releaseYear: a.year ? String(a.year) : "",
    runtimeOrMeta: a.episodes ? `${a.episodes} Episodes` : "Anime Series",
    communityScore: a.score ? Number((Number(a.score) / 2).toFixed(1)) : 4.2,
    youtubeTrailerKey: trailer?.youtube_id || "",
    genres: genres.length ? genres.slice(0, 4) : ["Animation"],
    platforms: ["Crunchyroll"],
    castCrew: [],
    similarKeys: [],
  };
}

function mapRawgSummary(g: Record<string, unknown>): MediaItem {
  const id = String(g.id);
  const genres = ((g.genres as Array<{ name: string }>) || []).map((x) => x.name);
  const platforms = ((g.platforms as Array<{ platform: { name: string } }>) || [])
    .map((p) => p.platform?.name)
    .filter(Boolean);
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
    genres: genres.length ? genres.slice(0, 4) : ["Action"],
    platforms: platforms.length ? platforms : ["PC"],
    castCrew: [],
    similarKeys: [],
  };
}
