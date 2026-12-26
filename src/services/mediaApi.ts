import { CURATED_CATALOG, CURATED_PEOPLE } from "../data/curatedCatalog";
import { backend } from "./backend";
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

const hasTmdb = Boolean(TMDB_KEY) && !TMDB_KEY.includes("your-free-tmdb");
const hasRawg = Boolean(RAWG_KEY) && !RAWG_KEY.includes("your-free-rawg");
const hasOmdb = Boolean(OMDB_KEY) && !OMDB_KEY.includes("your-optional-omdb");

const memoryMediaCache = new Map<string, MediaItem>();
const memoryPersonCache = new Map<string, PersonProfile>();

CURATED_CATALOG.forEach((m) => memoryMediaCache.set(m.mediaKey, m));
Object.values(CURATED_PEOPLE).forEach((p) => memoryPersonCache.set(p.personId, p));

async function safeFetchJson<T>(url: string, timeoutMs = 2200): Promise<T | null> {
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

function cacheAndStore(items: MediaItem[]): MediaItem[] {
  items.forEach((m) => memoryMediaCache.set(m.mediaKey, m));
  void backend.upsertMediaCache(items);
  return items;
}

export const mediaApi = {
  async getDiscoveryShelves(): Promise<{
    featured: MediaItem;
    trending: MediaItem[];
    topRated: MediaItem[];
    popularGames: MediaItem[];
    topAnime: MediaItem[];
    allGenres: string[];
  }> {
    let trending: MediaItem[] = CURATED_CATALOG.slice(0, 8);
    let topRated: MediaItem[] = CURATED_CATALOG.filter(
      (m) => m.mediaType === "Movie" || m.mediaType === "TV-Show",
    );
    let popularGames: MediaItem[] = CURATED_CATALOG.filter(
      (m) => m.mediaType === "Game",
    );
    let topAnime: MediaItem[] = CURATED_CATALOG.filter(
      (m) => m.mediaType === "Anime",
    );

    if (hasTmdb) {
      interface TmdbListRes {
        results?: Array<Record<string, unknown>>;
      }
      const [trendRes, topMoviesRes] = await Promise.all([
        safeFetchJson<TmdbListRes>(
          `https://api.themoviedb.org/3/trending/all/week?api_key=${TMDB_KEY}`,
        ),
        safeFetchJson<TmdbListRes>(
          `https://api.themoviedb.org/3/movie/top_rated?api_key=${TMDB_KEY}`,
        ),
      ]);
      if (trendRes?.results?.length) {
        const mapped = trendRes.results
          .filter((r) => r.media_type === "movie" || r.media_type === "tv")
          .slice(0, 10)
          .map(mapTmdbSummary);
        if (mapped.length) trending = cacheAndStore(mapped);
      }
      if (topMoviesRes?.results?.length) {
        topRated = cacheAndStore(
          topMoviesRes.results.slice(0, 10).map((r) => mapTmdbSummary({ ...r, media_type: "movie" })),
        );
      }
    }

    if (hasRawg) {
      interface RawgRes {
        results?: Array<Record<string, unknown>>;
      }
      const rawgRes = await safeFetchJson<RawgRes>(
        `https://api.rawg.io/api/games?ordering=-rating&page_size=8&key=${RAWG_KEY}`,
      );
      if (rawgRes?.results?.length) {
        popularGames = cacheAndStore(rawgRes.results.map(mapRawgSummary));
      }
    }

    const featured =
      trending[0] || CURATED_CATALOG.find((m) => m.mediaKey === "Movie:157336") || CURATED_CATALOG[0];

    const genreSet = new Set<string>();
    [...CURATED_CATALOG, ...trending, ...topRated, ...popularGames, ...topAnime].forEach(
      (item) => item.genres.forEach((g) => genreSet.add(g)),
    );

    return {
      featured,
      trending,
      topRated,
      popularGames,
      topAnime,
      allGenres: Array.from(genreSet).sort(),
    };
  },

  async searchMedia(
    query: string,
    filterType: MediaType | "All" = "All",
  ): Promise<MediaItem[]> {
    const q = query.trim();
    if (!q) return [];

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
            interface TmdbSearch {
              results?: Array<Record<string, unknown>>;
            }
            const res = await safeFetchJson<TmdbSearch>(
              `https://api.themoviedb.org/3/search/multi?query=${encodeURIComponent(q)}&api_key=${TMDB_KEY}`,
            );
            if (res?.results) {
              res.results
                .filter((r) => r.media_type === "movie" || r.media_type === "tv")
                .slice(0, 6)
                .forEach((r) => {
                  const mapped = mapTmdbSummary(r);
                  if (filterType === "All" || mapped.mediaType === filterType) {
                    results.push(mapped);
                  }
                });
            }
          })(),
        );
      } else {
        if (filterType === "All" || filterType === "TV-Show") {
          tasks.push(
            (async () => {
              const data = await safeFetchJson<Array<{ show: Record<string, unknown> }>>(
                `https://api.tvmaze.com/search/shows?q=${encodeURIComponent(q)}`,
              );
              if (data) {
                data.slice(0, 5).forEach((entry) => {
                  results.push(mapTvmazeShow(entry.show));
                });
              }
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
                  genres: m.primaryGenreName ? [String(m.primaryGenreName)] : ["Cinema"],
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
          const controller = new AbortController();
          const timer = window.setTimeout(() => controller.abort(), 2500);
          try {
            const res = await fetch("https://graphql.anilist.co", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              signal: controller.signal,
              body: JSON.stringify({
                query: `query ($search: String) {
                  Page(perPage: 5) {
                    media(search: $search, type: ANIME, sort: POPULARITY_DESC) {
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
                variables: { search: q },
              }),
            });
            if (res.ok) {
              const json = (await res.json()) as {
                data?: { Page?: { media?: Array<Record<string, unknown>> } };
              };
              json.data?.Page?.media?.forEach((a) => {
                const titleObj = a.title as Record<string, string> | undefined;
                const coverObj = a.coverImage as Record<string, string> | undefined;
                const trailerObj = a.trailer as Record<string, string> | undefined;
                const malOrId = String(a.idMal || a.id);
                results.push({
                  mediaKey: `Anime:${malOrId}`,
                  externalId: malOrId,
                  mediaType: "Anime",
                  title: titleObj?.english || titleObj?.romaji || "Untitled Anime",
                  overview: String(a.description || "").replace(/<[^>]+>/g, ""),
                  posterUrl: coverObj?.extraLarge || coverObj?.large || "",
                  backdropUrl: String(a.bannerImage || coverObj?.extraLarge || ""),
                  releaseYear: a.seasonYear ? String(a.seasonYear) : "",
                  runtimeOrMeta: a.episodes ? `${a.episodes} Episodes` : "Anime Series",
                  communityScore: a.averageScore
                    ? Number((Number(a.averageScore) / 20).toFixed(1))
                    : 4.2,
                  youtubeTrailerKey:
                    trailerObj?.site === "youtube" ? trailerObj.id || "" : "",
                  genres: ((a.genres as string[]) || []).slice(0, 4),
                  platforms: ["Anime"],
                  castCrew: [],
                  similarKeys: [],
                });
              });
            }
          } catch {
            // Fall back silently to curated catalog
          } finally {
            window.clearTimeout(timer);
          }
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
            rawg?.results?.forEach((g) => {
              results.push(mapRawgSummary(g));
            });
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
              const gameId = steamId || `cs-${String(g.gameID || "")}`;
              const poster = steamId
                ? `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${steamId}/library_600x900_2x.jpg`
                : String(g.thumb || "");
              const backdrop = steamId
                ? `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${steamId}/header.jpg`
                : poster;
              results.push({
                mediaKey: `Game:${gameId}`,
                externalId: gameId,
                mediaType: "Game",
                title: String(g.external || "Untitled Game"),
                overview: `${String(g.external || "Video Game")} — PC / Console Game.`,
                posterUrl: poster,
                backdropUrl: backdrop,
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

    // Deduplicate by mediaKey and normalized title+type
    const seen = new Set<string>();
    const deduped: MediaItem[] = [];
    for (const item of results) {
      const sig = `${item.mediaType}:${item.title.trim().toLowerCase()}`;
      if (seen.has(item.mediaKey) || seen.has(sig)) continue;
      seen.add(item.mediaKey);
      seen.add(sig);
      deduped.push(item);
    }

    return cacheAndStore(deduped);
  },

  async searchPeople(query: string): Promise<PersonProfile[]> {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const matches: PersonProfile[] = Object.values(CURATED_PEOPLE).filter((p) =>
      p.name.toLowerCase().includes(q),
    );

    if (hasTmdb) {
      const res = await safeFetchJson<{ results?: Array<Record<string, unknown>> }>(
        `https://api.themoviedb.org/3/search/person?query=${encodeURIComponent(query)}&api_key=${TMDB_KEY}`,
      );
      res?.results?.slice(0, 5).forEach((p) => {
        const pid = `person:${p.id}`;
        if (!matches.some((m) => m.personId === pid)) {
          const profile: PersonProfile = {
            personId: pid,
            name: String(p.name || ""),
            biography: "",
            photoUrl: p.profile_path
              ? `https://image.tmdb.org/t/p/w185${p.profile_path}`
              : "",
            birthday: "",
            birthplace: "",
            department: String(p.known_for_department || "Acting"),
            credits: [],
          };
          memoryPersonCache.set(pid, profile);
          matches.push(profile);
        }
      });
    } else {
      const tvPeople = await safeFetchJson<Array<{ person: Record<string, unknown> }>>(
        `https://api.tvmaze.com/search/people?q=${encodeURIComponent(query)}`,
      );
      tvPeople?.slice(0, 4).forEach((entry) => {
        const p = entry.person;
        const pid = `person:tvmaze-${p.id}`;
        if (!matches.some((m) => m.personId === pid)) {
          const img = p.image as Record<string, string> | undefined;
          const profile: PersonProfile = {
            personId: pid,
            name: String(p.name || ""),
            biography: p.country
              ? `Television & film talent from ${String((p.country as Record<string, string>).name || "")}.`
              : "Television & cinema artist.",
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
    }

    return matches;
  },

  async getMediaDetails(
    mediaType: MediaType,
    externalId: string,
  ): Promise<MediaItem | null> {
    const key = `${mediaType}:${externalId}`;
    const inMem = memoryMediaCache.get(key);
    if (inMem && inMem.overview && inMem.castCrew.length > 0) {
      return inMem;
    }

    const fromDb = await backend.getCachedMedia(key);
    if (fromDb && fromDb.overview && fromDb.castCrew.length > 0) {
      memoryMediaCache.set(key, fromDb);
      return fromDb;
    }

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
        cacheAndStore([item]);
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
        cacheAndStore([item]);
        return item;
      }
    }

    if ((mediaType === "Movie" || mediaType === "TV-Show") && hasTmdb && /^\d+$/.test(externalId)) {
      const tmdbType = mediaType === "Movie" ? "movie" : "tv";
      const detail = await safeFetchJson<Record<string, unknown>>(
        `https://api.themoviedb.org/3/${tmdbType}/${externalId}?append_to_response=videos,credits,similar&api_key=${TMDB_KEY}`,
      );
      if (detail) {
        const videos = (detail.videos as { results?: Array<Record<string, string>> })?.results || [];
        const trailer =
          videos.find((v) => v.site === "YouTube" && v.type === "Trailer") ||
          videos.find((v) => v.site === "YouTube");
        const credits = (detail.credits as { cast?: Array<Record<string, unknown>> })?.cast || [];
        const similar = (detail.similar as { results?: Array<Record<string, unknown>> })?.results || [];
        const simItems = similar.slice(0, 6).map((s) => mapTmdbSummary({ ...s, media_type: tmdbType }));
        if (simItems.length) cacheAndStore(simItems);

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
        };
        cacheAndStore([item]);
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
        cacheAndStore([mapped]);
        return mapped;
      }
    }

    const existing = inMem || fromDb;
    if (externalId.startsWith("legacy-") && existing) {
      const found = await this.searchMedia(existing.title, mediaType);
      const best =
        found.find((f) => f.title.toLowerCase() === existing.title.toLowerCase()) ||
        found[0];
      if (best && !best.externalId.startsWith("legacy-")) {
        const detailed =
          (await this.getMediaDetails(best.mediaType, best.externalId)) || best;
        const upgraded: MediaItem = {
          ...detailed,
          mediaKey: key,
          externalId,
          posterUrl: existing.posterUrl || detailed.posterUrl,
          backdropUrl:
            detailed.backdropUrl ||
            detailed.posterUrl ||
            existing.backdropUrl ||
            existing.posterUrl,
        };
        cacheAndStore([upgraded]);
        return upgraded;
      }
    }

    return existing || null;
  },

  async getPersonDetails(personId: string): Promise<PersonProfile | null> {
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
            cacheAndStore([showItem]);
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
          biography: `Television & screen performer featured in ${mappedCredits.length} tracked series.`,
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

    if (personId.startsWith("person:jikan-")) {
      const rawId = personId.replace("person:jikan-", "");
      const res = await safeFetchJson<{ data?: Record<string, unknown> }>(
        `https://api.jikan.moe/v4/people/${rawId}/full`,
      );
      if (res?.data) {
        const d = res.data;
        const imgs = d.images as Record<string, Record<string, string>> | undefined;
        const voices = (d.voices as Array<Record<string, unknown>>) || [];
        const credits: PersonCredit[] = voices.slice(0, 16).map((v) => {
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
        const prof: PersonProfile = {
          personId,
          name: String(d.name || "Voice Actor"),
          biography: String(d.about || "Acclaimed Japanese anime & game voice actor."),
          photoUrl: imgs?.jpg?.image_url || "",
          birthday: String(d.birthday || "").slice(0, 10),
          birthplace: "Japan",
          department: "Voice Acting",
          credits,
        };
        memoryPersonCache.set(personId, prof);
        return prof;
      }
    }

    if (hasTmdb && /^person:\d+$/.test(personId)) {
      const rawId = personId.replace("person:", "");
      const p = await safeFetchJson<Record<string, unknown>>(
        `https://api.themoviedb.org/3/person/${rawId}?append_to_response=combined_credits&api_key=${TMDB_KEY}`,
      );
      if (p) {
        const cast = ((p.combined_credits as { cast?: Array<Record<string, unknown>> })?.cast || [])
          .filter((c) => c.media_type === "movie" || c.media_type === "tv")
          .slice(0, 24);
        const credits: PersonCredit[] = cast.map((c) => {
          const mt: MediaType = c.media_type === "tv" ? "TV-Show" : "Movie";
          return {
            mediaKey: `${mt}:${c.id}`,
            externalId: String(c.id),
            mediaType: mt,
            title: String(c.title || c.name || ""),
            posterUrl: c.poster_path ? `https://image.tmdb.org/t/p/w500${c.poster_path}` : "",
            releaseYear: String(c.release_date || c.first_air_date || "").slice(0, 4),
            popularity: Number(c.popularity || 0),
            role: String(c.character || "Cast"),
          };
        });
        const prof: PersonProfile = {
          personId,
          name: String(p.name || ""),
          biography: String(p.biography || ""),
          photoUrl: p.profile_path ? `https://image.tmdb.org/t/p/w185${p.profile_path}` : "",
          birthday: String(p.birthday || ""),
          birthplace: String(p.place_of_birth || ""),
          department: String(p.known_for_department || "Acting"),
          credits,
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

    // 1. Fast check in curated catalog & memory cache first
    const curated = CURATED_CATALOG.find(
      (c) =>
        c.mediaType === params.mediaType &&
        c.title.toLowerCase() === normLower,
    );
    if (curated) {
      return {
        ...curated,
        posterUrl: curated.posterUrl || params.imgUrl || "",
      };
    }

    // 2. Live API search & detail enrichment (skipped during large >20 bulk imports; runs on-demand when viewing Details)
    if (!params.skipNetwork) {
      const found = await this.searchMedia(cleanTitle, params.mediaType);
      const best =
        found.find((f) => f.title.toLowerCase() === normLower) || found[0];
      if (best) {
        const detailed = await this.getMediaDetails(best.mediaType, best.externalId);
        const merged = detailed || best;
        const finalItem: MediaItem = {
          ...merged,
          posterUrl: merged.posterUrl || params.imgUrl || "",
          backdropUrl: merged.backdropUrl || merged.posterUrl || params.imgUrl || "",
        };
        cacheAndStore([finalItem]);
        return finalItem;
      }
    }

    // 3. Fallback preserved record
    const slug = normLower.replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "item";
    const fallback: MediaItem = {
      mediaKey: `${params.mediaType}:legacy-${slug}`,
      externalId: `legacy-${slug}`,
      mediaType: params.mediaType,
      title: cleanTitle,
      overview: `Imported ${params.mediaType} entry from MediaVault v1. Click Details or open this card online to load full cast & trailer metadata.`,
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
    if (!params.skipNetwork) {
      cacheAndStore([fallback]);
    } else {
      memoryMediaCache.set(fallback.mediaKey, fallback);
    }
    return fallback;
  },

  getSimilarMedia(item: MediaItem): MediaItem[] {
    const out: MediaItem[] = [];
    for (const key of item.similarKeys) {
      const found = memoryMediaCache.get(key) || CURATED_CATALOG.find((c) => c.mediaKey === key);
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
    return Array.from(memoryMediaCache.values());
  },
};

function mapTmdbSummary(r: Record<string, unknown>): MediaItem {
  const mt: MediaType = r.media_type === "tv" ? "TV-Show" : "Movie";
  const id = String(r.id);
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
    genres: [],
    platforms: ["Streaming"],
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
    genres: genres.length ? genres : ["Anime"],
    platforms: ["Crunchyroll"],
    castCrew: [],
    similarKeys: [],
  };
}

function mapRawgSummary(g: Record<string, unknown>): MediaItem {
  const id = String(g.id);
  const genres = ((g.genres as Array<{ name: string }>) || []).map((x) => x.name);
  const platforms = ((g.platforms as Array<{ platform: { name: string } }>) || []).map(
    (p) => p.platform?.name,
  ).filter(Boolean);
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
