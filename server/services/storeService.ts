import {
  createHmac,
  randomBytes,
  randomUUID,
  scryptSync,
  timingSafeEqual,
} from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { serverConfig } from "../config.js";
import type {
  ActivityComment,
  ActivityEvent,
  ActivityReaction,
  AppNotification,
  CustomList,
  DiaryReview,
  DirectRecommendation,
  FriendMediaActivity,
  Friendship,
  LibraryEntry,
  LightweightMediaRef,
  ListItem,
  MediaStatus,
  MediaType,
  ReactionEmoji,
  UserProfile,
  WatchPoll,
  WatchPollOption,
} from "../../src/types/models.js";
import { splitMediaKey, toLightweightMediaRef } from "../../src/types/models.js";

interface StoredUser extends UserProfile {
  passwordHash?: string;
}

export interface ServerDatabase {
  users: StoredUser[];
  /** STRICTLY lightweight metadata (mediaKey, externalId, mediaType, title, posterUrl, releaseYear) */
  mediaCache: Record<string, LightweightMediaRef>;
  library: LibraryEntry[];
  reviews: DiaryReview[];
  lists: CustomList[];
  listItems: ListItem[];
  friendships: Friendship[];
  activityEvents: ActivityEvent[];
  reactions: ActivityReaction[];
  comments: ActivityComment[];
  recommendations: DirectRecommendation[];
  polls: WatchPoll[];
  notifications: AppNotification[];
}

function makeAvatarSvg(initials: string, bg: string): string {
  const safe = initials.replace(/[<>&"']/g, "").slice(0, 2).toUpperCase() || "MV";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 120 120"><rect width="120" height="120" rx="60" fill="${bg}"/><text x="60" y="68" text-anchor="middle" font-family="Segoe UI, sans-serif" font-size="44" font-weight="700" fill="#ffffff">${safe}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

function newId(prefix: string): string {
  return `${prefix}-${randomUUID().slice(0, 8)}`;
}

function formatTodayDDMMYYYY(): string {
  const today = new Date();
  const dd = String(today.getDate()).padStart(2, "0");
  const mm = String(today.getMonth() + 1).padStart(2, "0");
  const yyyy = today.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

function sanitizeUsername(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/^@/, "")
    .replace(/[^a-z0-9_]/g, "");
}

function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, stored?: string): boolean {
  if (!stored) return true; // seeded demo account
  const [salt, keyHex] = stored.split(":");
  if (!salt || !keyHex) return false;
  const keyBuf = Buffer.from(keyHex, "hex");
  const derived = scryptSync(password, salt, 64);
  if (keyBuf.length !== derived.length) return false;
  return timingSafeEqual(keyBuf, derived);
}

function stripPassword(user: StoredUser): UserProfile {
  const { passwordHash: _pw, ...safe } = user;
  return safe;
}

function createSeedMediaRefs(): Record<string, LightweightMediaRef> {
  const refs: LightweightMediaRef[] = [
    {
      mediaKey: "Movie:157336",
      externalId: "157336",
      mediaType: "Movie",
      title: "Interstellar",
      posterUrl: "https://image.tmdb.org/t/p/w500/gEU2QniE6E77NI6lCU6MxlNBvIx.jpg",
      releaseYear: "2014",
    },
    {
      mediaKey: "Movie:27205",
      externalId: "27205",
      mediaType: "Movie",
      title: "Inception",
      posterUrl: "https://image.tmdb.org/t/p/w500/oYuLEt3zVCKq57qu2F8dT7NIa6f.jpg",
      releaseYear: "2010",
    },
    {
      mediaKey: "Movie:438631",
      externalId: "438631",
      mediaType: "Movie",
      title: "Dune: Part Two",
      posterUrl: "https://image.tmdb.org/t/p/w500/1pdfLvkbY9ohJlCjQH2CZjjYVvJ.jpg",
      releaseYear: "2024",
    },
    {
      mediaKey: "Anime:33",
      externalId: "33",
      mediaType: "Anime",
      title: "Berserk",
      posterUrl:
        "https://s4.anilist.co/file/anilistcdn/media/anime/cover/large/bx33-PSwfE5B0gejI.jpg",
      releaseYear: "1997",
    },
    {
      mediaKey: "Anime:52991",
      externalId: "52991",
      mediaType: "Anime",
      title: "Frieren: Beyond Journey's End",
      posterUrl:
        "https://s4.anilist.co/file/anilistcdn/media/anime/cover/large/bx154587-qQTzQnEJJ3oB.jpg",
      releaseYear: "2023",
    },
    {
      mediaKey: "TV-Show:169",
      externalId: "169",
      mediaType: "TV-Show",
      title: "Breaking Bad",
      posterUrl:
        "https://static.tvmaze.com/uploads/images/original_untouched/501/1253519.jpg",
      releaseYear: "2008",
    },
    {
      mediaKey: "TV-Show:95396",
      externalId: "95396",
      mediaType: "TV-Show",
      title: "Severance",
      posterUrl:
        "https://static.tvmaze.com/uploads/images/original_untouched/546/1366213.jpg",
      releaseYear: "2022",
    },
    {
      mediaKey: "Game:steam-1245620",
      externalId: "steam-1245620",
      mediaType: "Game",
      title: "Elden Ring",
      posterUrl:
        "https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/1245620/library_600x900_2x.jpg",
      releaseYear: "2022",
    },
    {
      mediaKey: "Game:steam-1091500",
      externalId: "steam-1091500",
      mediaType: "Game",
      title: "Cyberpunk 2077",
      posterUrl:
        "https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/1091500/library_600x900_2x.jpg",
      releaseYear: "2020",
    },
    {
      mediaKey: "Game:steam-292030",
      externalId: "steam-292030",
      mediaType: "Game",
      title: "The Witcher 3: Wild Hunt",
      posterUrl:
        "https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/292030/library_600x900_2x.jpg",
      releaseYear: "2015",
    },
  ];
  const map: Record<string, LightweightMediaRef> = {};
  for (const r of refs) map[r.mediaKey] = r;
  return map;
}

function createInitialDb(): ServerDatabase {
  const mediaCache = createSeedMediaRefs();
  const users: StoredUser[] = [
    {
      id: "user-anya",
      username: "anya_forger",
      displayName: "Anya Forger",
      email: "anya@mediavault.local",
      avatarUrl: makeAvatarSvg("AF", "#ff4757"),
      bio: "Sci-fi cinema, peak anime arcs, and late-night co-op RPGs.",
      privacyLevel: "public",
      inviteCode: "ANYA2026",
      createdAt: "2026-10-01T10:00:00Z",
      favoriteFour: [
        {
          mediaKey: "Movie:157336",
          mediaType: "Movie",
          title: "Interstellar",
          posterUrl: mediaCache["Movie:157336"].posterUrl,
        },
        {
          mediaKey: "Anime:52991",
          mediaType: "Anime",
          title: "Frieren: Beyond Journey's End",
          posterUrl: mediaCache["Anime:52991"].posterUrl,
        },
        {
          mediaKey: "Game:steam-1245620",
          mediaType: "Game",
          title: "Elden Ring",
          posterUrl: mediaCache["Game:steam-1245620"].posterUrl,
        },
        {
          mediaKey: "TV-Show:95396",
          mediaType: "TV-Show",
          title: "Severance",
          posterUrl: mediaCache["TV-Show:95396"].posterUrl,
        },
      ],
    },
    {
      id: "user-kenji",
      username: "kenji_cinema",
      displayName: "Kenji Sato",
      email: "kenji@mediavault.local",
      avatarUrl: makeAvatarSvg("KS", "#3498db"),
      bio: "90s anime purist and gritty crime thriller enthusiast.",
      privacyLevel: "public",
      inviteCode: "KENJI77",
      createdAt: "2026-10-04T12:00:00Z",
      favoriteFour: [
        {
          mediaKey: "Anime:33",
          mediaType: "Anime",
          title: "Berserk",
          posterUrl: mediaCache["Anime:33"].posterUrl,
        },
        {
          mediaKey: "TV-Show:169",
          mediaType: "TV-Show",
          title: "Breaking Bad",
          posterUrl: mediaCache["TV-Show:169"].posterUrl,
        },
        {
          mediaKey: "Movie:27205",
          mediaType: "Movie",
          title: "Inception",
          posterUrl: mediaCache["Movie:27205"].posterUrl,
        },
        {
          mediaKey: "Game:steam-292030",
          mediaType: "Game",
          title: "The Witcher 3: Wild Hunt",
          posterUrl: mediaCache["Game:steam-292030"].posterUrl,
        },
      ],
    },
    {
      id: "user-sara",
      username: "sara_plays",
      displayName: "Sara Vance",
      email: "sara@mediavault.local",
      avatarUrl: makeAvatarSvg("SV", "#2ecc71"),
      bio: "Completionist gamer & weekend watch-party host.",
      privacyLevel: "public",
      inviteCode: "SARA99",
      createdAt: "2026-10-12T15:30:00Z",
      favoriteFour: [
        {
          mediaKey: "Game:steam-1091500",
          mediaType: "Game",
          title: "Cyberpunk 2077",
          posterUrl: mediaCache["Game:steam-1091500"].posterUrl,
        },
        {
          mediaKey: "Movie:438631",
          mediaType: "Movie",
          title: "Dune: Part Two",
          posterUrl: mediaCache["Movie:438631"].posterUrl,
        },
      ],
    },
    {
      id: "user-ghost",
      username: "ghost_critic",
      displayName: "Midnight Critic",
      email: "ghost@mediavault.local",
      avatarUrl: makeAvatarSvg("MC", "#8e44ad"),
      bio: "Friends-only film vault.",
      privacyLevel: "friends_only",
      inviteCode: "GHOST00",
      createdAt: "2026-10-15T18:00:00Z",
      favoriteFour: [],
    },
  ];

  const library: LibraryEntry[] = [
    {
      id: "lib-anya-1",
      userId: "user-anya",
      mediaKey: "Movie:157336",
      title: "Interstellar",
      mediaType: "Movie",
      status: "Completed",
      liked: true,
      rating: 5.0,
      dateAdded: "10/11/2026",
      statusDate: "10/11/2026",
      imgUrl: mediaCache["Movie:157336"].posterUrl,
      releaseYear: "2014",
      genres: ["Sci-Fi", "Drama", "Adventure"],
      updatedAt: "2026-11-10T20:00:00Z",
    },
    {
      id: "lib-anya-2",
      userId: "user-anya",
      mediaKey: "Anime:52991",
      title: "Frieren: Beyond Journey's End",
      mediaType: "Anime",
      status: "Completed",
      liked: true,
      rating: 5.0,
      dateAdded: "18/11/2026",
      statusDate: "22/11/2026",
      imgUrl: mediaCache["Anime:52991"].posterUrl,
      releaseYear: "2023",
      genres: ["Adventure", "Fantasy", "Drama"],
      updatedAt: "2026-11-22T20:00:00Z",
    },
    {
      id: "lib-anya-3",
      userId: "user-anya",
      mediaKey: "Game:steam-1245620",
      title: "Elden Ring",
      mediaType: "Game",
      status: "Completed",
      liked: true,
      rating: 4.5,
      dateAdded: "01/12/2026",
      statusDate: "05/12/2026",
      imgUrl: mediaCache["Game:steam-1245620"].posterUrl,
      releaseYear: "2022",
      genres: ["RPG", "Action", "Fantasy"],
      updatedAt: "2026-12-05T20:00:00Z",
    },
    {
      id: "lib-anya-4",
      userId: "user-anya",
      mediaKey: "Movie:438631",
      title: "Dune: Part Two",
      mediaType: "Movie",
      status: "Plan to Watch",
      liked: false,
      rating: null,
      dateAdded: "10/12/2026",
      statusDate: "10/12/2026",
      imgUrl: mediaCache["Movie:438631"].posterUrl,
      releaseYear: "2024",
      genres: ["Sci-Fi", "Adventure", "Action"],
      updatedAt: "2026-12-10T20:00:00Z",
    },
    {
      id: "lib-kenji-1",
      userId: "user-kenji",
      mediaKey: "Anime:33",
      title: "Berserk",
      mediaType: "Anime",
      status: "Completed",
      liked: true,
      rating: 5.0,
      dateAdded: "02/11/2026",
      statusDate: "04/11/2026",
      imgUrl: mediaCache["Anime:33"].posterUrl,
      releaseYear: "1997",
      genres: ["Action", "Fantasy", "Drama"],
      updatedAt: "2026-11-04T20:00:00Z",
    },
    {
      id: "lib-kenji-2",
      userId: "user-kenji",
      mediaKey: "TV-Show:169",
      title: "Breaking Bad",
      mediaType: "TV-Show",
      status: "Completed",
      liked: true,
      rating: 5.0,
      dateAdded: "14/11/2026",
      statusDate: "14/11/2026",
      imgUrl: mediaCache["TV-Show:169"].posterUrl,
      releaseYear: "2008",
      genres: ["Drama", "Thriller", "Crime"],
      updatedAt: "2026-11-14T20:00:00Z",
    },
    {
      id: "lib-kenji-3",
      userId: "user-kenji",
      mediaKey: "Movie:157336",
      title: "Interstellar",
      mediaType: "Movie",
      status: "Completed",
      liked: true,
      rating: 4.5,
      dateAdded: "20/11/2026",
      statusDate: "20/11/2026",
      imgUrl: mediaCache["Movie:157336"].posterUrl,
      releaseYear: "2014",
      genres: ["Sci-Fi", "Drama", "Adventure"],
      updatedAt: "2026-11-20T20:00:00Z",
    },
    {
      id: "lib-sara-1",
      userId: "user-sara",
      mediaKey: "Game:steam-1091500",
      title: "Cyberpunk 2077",
      mediaType: "Game",
      status: "Completed",
      liked: true,
      rating: 4.5,
      dateAdded: "03/12/2026",
      statusDate: "11/12/2026",
      imgUrl: mediaCache["Game:steam-1091500"].posterUrl,
      releaseYear: "2020",
      genres: ["RPG", "Sci-Fi", "Action"],
      updatedAt: "2026-12-11T20:00:00Z",
    },
    {
      id: "lib-sara-2",
      userId: "user-sara",
      mediaKey: "Anime:52991",
      title: "Frieren: Beyond Journey's End",
      mediaType: "Anime",
      status: "Watching",
      liked: true,
      rating: 4.5,
      dateAdded: "08/12/2026",
      statusDate: "08/12/2026",
      imgUrl: mediaCache["Anime:52991"].posterUrl,
      releaseYear: "2023",
      genres: ["Adventure", "Fantasy"],
      updatedAt: "2026-12-08T20:00:00Z",
    },
  ];

  const reviews: DiaryReview[] = [
    {
      id: "rev-1",
      userId: "user-anya",
      mediaKey: "Movie:157336",
      mediaTitle: "Interstellar",
      mediaType: "Movie",
      posterUrl: mediaCache["Movie:157336"].posterUrl,
      rating: 5.0,
      reviewText:
        "Hans Zimmer's organ score during the docking sequence is peak cinema. Cooper's tesseract sequence hits harder every rewatch.",
      hasSpoilers: true,
      rewatchCount: 3,
      loggedDate: "2026-11-10",
      createdAt: "2026-11-10T21:00:00Z",
    },
    {
      id: "rev-2",
      userId: "user-kenji",
      mediaKey: "Anime:33",
      mediaTitle: "Berserk",
      mediaType: "Anime",
      posterUrl: mediaCache["Anime:33"].posterUrl,
      rating: 5.0,
      reviewText:
        "Nothing matches the atmosphere, hand-painted backgrounds, and tragic Brotherhood of the Golden Age arc.",
      hasSpoilers: false,
      rewatchCount: 2,
      loggedDate: "2026-11-04",
      createdAt: "2026-11-04T22:00:00Z",
    },
  ];

  const lists: CustomList[] = [
    {
      id: "list-friday-thrillers",
      ownerId: "user-anya",
      title: "Friday Night Mind-Benders",
      description:
        "Collaborative queue for high-stakes sci-fi & psychological thrillers. Upvote your pick for Friday!",
      isPublic: true,
      isCollaborative: true,
      collaboratorIds: ["user-kenji", "user-sara"],
      createdAt: "2026-11-28T18:00:00Z",
    },
    {
      id: "list-rpg-backlog",
      ownerId: "user-sara",
      title: "Co-Op & Solo RPG Legends",
      description: "Must-play action RPG worlds with unforgettable lore.",
      isPublic: true,
      isCollaborative: false,
      collaboratorIds: [],
      createdAt: "2026-12-02T14:00:00Z",
    },
  ];

  const listItems: ListItem[] = [
    {
      id: "li-1",
      listId: "list-friday-thrillers",
      mediaKey: "Movie:27205",
      addedBy: "user-anya",
      note: "Zero skips on the soundtrack.",
      position: 0,
      upvoteUserIds: ["user-anya", "user-kenji"],
      createdAt: "2026-11-28T18:05:00Z",
    },
    {
      id: "li-2",
      listId: "list-friday-thrillers",
      mediaKey: "TV-Show:95396",
      addedBy: "user-kenji",
      note: "Season 2 cliffhangers are wild.",
      position: 1,
      upvoteUserIds: ["user-kenji"],
      createdAt: "2026-11-29T19:00:00Z",
    },
    {
      id: "li-3",
      listId: "list-rpg-backlog",
      mediaKey: "Game:steam-1245620",
      addedBy: "user-sara",
      note: "Shadow of the Erdtree awaits.",
      position: 0,
      upvoteUserIds: ["user-sara", "user-anya"],
      createdAt: "2026-12-02T14:10:00Z",
    },
  ];

  const friendships: Friendship[] = [
    {
      id: "fr-anya-kenji",
      requesterId: "user-anya",
      addresseeId: "user-kenji",
      status: "accepted",
      createdAt: "2026-10-20T10:00:00Z",
    },
    {
      id: "fr-anya-sara",
      requesterId: "user-anya",
      addresseeId: "user-sara",
      status: "accepted",
      createdAt: "2026-10-22T10:00:00Z",
    },
  ];

  const activityEvents: ActivityEvent[] = [
    {
      id: "act-1",
      userId: "user-anya",
      eventType: "reviewed",
      mediaKey: "Movie:157336",
      mediaTitle: "Interstellar",
      mediaType: "Movie",
      posterUrl: mediaCache["Movie:157336"].posterUrl,
      rating: 5.0,
      summary: "Logged a 5.0★ rewatch (3rd time) — Cooper's tesseract scene hits harder than ever.",
      hasSpoilers: false,
      createdAt: "2026-12-17T19:30:00Z",
    },
    {
      id: "act-2",
      userId: "user-kenji",
      eventType: "rated",
      mediaKey: "Anime:33",
      mediaTitle: "Berserk",
      mediaType: "Anime",
      posterUrl: mediaCache["Anime:33"].posterUrl,
      rating: 5.0,
      summary: "Rated Berserk (1997) 5.0★ and added to Favorite 4.",
      hasSpoilers: false,
      createdAt: "2026-12-16T21:15:00Z",
    },
    {
      id: "act-3",
      userId: "user-sara",
      eventType: "logged",
      mediaKey: "Game:steam-1091500",
      mediaTitle: "Cyberpunk 2077",
      mediaType: "Game",
      posterUrl: mediaCache["Game:steam-1091500"].posterUrl,
      rating: 4.5,
      summary: "Completed Phantom Liberty ending and rated 4.5★!",
      hasSpoilers: false,
      createdAt: "2026-12-15T16:40:00Z",
    },
  ];

  const polls: WatchPoll[] = [
    {
      id: "poll-weekend",
      creatorId: "user-anya",
      title: "Weekend Watch Night Poll",
      participantIds: ["user-anya", "user-kenji", "user-sara"],
      options: [
        {
          mediaKey: "Movie:438631",
          title: "Dune: Part Two",
          mediaType: "Movie",
          posterUrl: mediaCache["Movie:438631"].posterUrl,
        },
        {
          mediaKey: "TV-Show:95396",
          title: "Severance",
          mediaType: "TV-Show",
          posterUrl: mediaCache["TV-Show:95396"].posterUrl,
        },
        {
          mediaKey: "Anime:52991",
          title: "Frieren: Beyond Journey's End",
          mediaType: "Anime",
          posterUrl: mediaCache["Anime:52991"].posterUrl,
        },
      ],
      votes: {
        "user-anya": "Movie:438631",
        "user-kenji": "TV-Show:95396",
      },
      createdAt: "2026-12-17T10:00:00Z",
    },
  ];

  return {
    users,
    mediaCache,
    library,
    reviews,
    lists,
    listItems,
    friendships,
    activityEvents,
    reactions: [],
    comments: [],
    recommendations: [],
    polls,
    notifications: [],
  };
}

export class StoreService {
  private readonly dbFilePath: string;
  private db: ServerDatabase;
  private readonly changeListeners = new Set<() => void>();

  constructor(dbFilePath?: string) {
    this.dbFilePath =
      dbFilePath ||
      process.env.MEDIAVAULT_DB_PATH ||
      path.resolve(process.cwd(), "server", "data", "mediavault-db.json");
    this.db = this.loadFromDisk();
  }

  private loadFromDisk(): ServerDatabase {
    try {
      if (fs.existsSync(this.dbFilePath)) {
        const raw = fs.readFileSync(this.dbFilePath, "utf8");
        return JSON.parse(raw) as ServerDatabase;
      }
    } catch {
      // fall through to seed
    }
    const seeded = createInitialDb();
    this.writeToDisk(seeded);
    return seeded;
  }

  private writeToDisk(data: ServerDatabase): void {
    try {
      const dir = path.dirname(this.dbFilePath);
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(this.dbFilePath, JSON.stringify(data, null, 2), "utf8");
    } catch {
      // Serverless read-only fs fallback: keep in-memory state alive
    }
  }

  private save(): void {
    this.writeToDisk(this.db);
    this.changeListeners.forEach((fn) => fn());
  }

  onChange(listener: () => void): () => void {
    this.changeListeners.add(listener);
    return () => this.changeListeners.delete(listener);
  }

  // Diagnostic helpers for tests & health checks
  getMediaCacheCount(): number {
    return Object.keys(this.db.mediaCache).length;
  }

  getMediaCacheEntry(mediaKey: string): LightweightMediaRef | null {
    return this.db.mediaCache[mediaKey] || null;
  }

  /** STRICTLY lightweight upsert: discards overview, backdrop, cast, trailers, etc. */
  cacheLightweightMedia(
    items: Array<
      Pick<LightweightMediaRef, "mediaKey" | "title"> &
        Partial<Pick<LightweightMediaRef, "externalId" | "mediaType" | "posterUrl" | "releaseYear">>
    >,
  ): void {
    if (!items.length) return;
    let changed = false;
    for (const raw of items) {
      if (!raw?.mediaKey || !raw?.title) continue;
      const parsed = splitMediaKey(raw.mediaKey);
      const ref: LightweightMediaRef = toLightweightMediaRef({
        mediaKey: raw.mediaKey,
        externalId: raw.externalId || parsed.externalId,
        mediaType: raw.mediaType || parsed.mediaType,
        title: raw.title,
        posterUrl: raw.posterUrl || this.db.mediaCache[raw.mediaKey]?.posterUrl || "",
        releaseYear: raw.releaseYear || this.db.mediaCache[raw.mediaKey]?.releaseYear || "",
      });
      this.db.mediaCache[ref.mediaKey] = ref;
      changed = true;
    }
    if (changed) this.save();
  }

  // =========================================================================
  // Auth Tokens
  // =========================================================================
  signToken(userId: string): string {
    const payload = Buffer.from(
      JSON.stringify({ sub: userId, iat: Date.now() }),
      "utf8",
    ).toString("base64url");
    const sig = createHmac("sha256", serverConfig.authSecret)
      .update(payload)
      .digest("base64url");
    return `${payload}.${sig}`;
  }

  verifyToken(token: string | undefined): string | null {
    if (!token) return null;
    const parts = token.split(".");
    if (parts.length !== 2) return null;
    const [payload, sig] = parts;
    const expected = createHmac("sha256", serverConfig.authSecret)
      .update(payload)
      .digest("base64url");
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
    try {
      const decoded = JSON.parse(
        Buffer.from(payload, "base64url").toString("utf8"),
      ) as { sub?: string };
      return decoded.sub || null;
    } catch {
      return null;
    }
  }

  // =========================================================================
  // Users & Profiles
  // =========================================================================
  getProfileById(userId: string): UserProfile | null {
    const u = this.db.users.find((x) => x.id === userId);
    return u ? stripPassword(u) : null;
  }

  getProfileByUsername(username: string): UserProfile | null {
    const clean = sanitizeUsername(username);
    const u = this.db.users.find((x) => x.username.toLowerCase() === clean);
    return u ? stripPassword(u) : null;
  }

  listProfiles(query?: string): UserProfile[] {
    const q = (query || "").trim().toLowerCase().replace(/^@/, "");
    return this.db.users
      .filter(
        (u) =>
          !q ||
          u.username.toLowerCase().includes(q) ||
          u.displayName.toLowerCase().includes(q),
      )
      .map(stripPassword);
  }

  signUp(params: {
    email: string;
    password: string;
    username: string;
    displayName: string;
  }): { user: UserProfile; token: string } {
    const cleanUsername = sanitizeUsername(params.username);
    if (cleanUsername.length < 3) {
      throw new Error("Username must be at least 3 letters, numbers, or underscores.");
    }
    const emailLower = params.email.trim().toLowerCase();
    if (!emailLower) throw new Error("Email is required.");
    if (!params.password || params.password.length < 6) {
      throw new Error("Password must be at least 6 characters.");
    }
    if (this.db.users.some((u) => u.username.toLowerCase() === cleanUsername)) {
      throw new Error(`@${cleanUsername} is already taken.`);
    }
    if (this.db.users.some((u) => (u.email || "").toLowerCase() === emailLower)) {
      throw new Error("An account with this email already exists.");
    }

    const now = new Date().toISOString();
    const newUser: StoredUser = {
      id: newId("user"),
      username: cleanUsername,
      displayName: params.displayName.trim() || cleanUsername,
      email: emailLower,
      passwordHash: hashPassword(params.password),
      avatarUrl: makeAvatarSvg(
        (params.displayName.trim() || cleanUsername).slice(0, 2).toUpperCase(),
        "#ff4757",
      ),
      bio: "Tracking cinema, anime, series & games on MediaVault v2.",
      privacyLevel: "public",
      favoriteFour: [],
      inviteCode: randomBytes(3).toString("hex").toUpperCase(),
      createdAt: now,
    };

    this.db.users.push(newUser);
    // Starter friend connection + incoming request
    this.db.friendships.push(
      {
        id: newId("fr"),
        requesterId: "user-anya",
        addresseeId: newUser.id,
        status: "accepted",
        createdAt: now,
      },
      {
        id: newId("fr"),
        requesterId: "user-kenji",
        addresseeId: newUser.id,
        status: "pending",
        createdAt: now,
      },
    );
    this.save();
    return { user: stripPassword(newUser), token: this.signToken(newUser.id) };
  }

  signIn(emailOrUsername: string, password: string): { user: UserProfile; token: string } {
    const needle = emailOrUsername.trim().toLowerCase().replace(/^@/, "");
    const found = this.db.users.find(
      (u) =>
        (u.email || "").toLowerCase() === needle ||
        u.username.toLowerCase() === needle,
    );
    if (!found) {
      throw new Error("Account not found. Try signing up or using a demo account.");
    }
    if (!verifyPassword(password, found.passwordHash)) {
      throw new Error("Incorrect password.");
    }
    return { user: stripPassword(found), token: this.signToken(found.id) };
  }

  signInDemo(userId = "user-anya"): { user: UserProfile; token: string } {
    const target = this.db.users.find((u) => u.id === userId) || this.db.users[0];
    return { user: stripPassword(target), token: this.signToken(target.id) };
  }

  updateProfile(
    userId: string,
    updates: Partial<
      Pick<
        UserProfile,
        "displayName" | "bio" | "avatarUrl" | "privacyLevel" | "favoriteFour" | "username"
      >
    >,
  ): UserProfile {
    const idx = this.db.users.findIndex((u) => u.id === userId);
    if (idx === -1) throw new Error("Profile not found.");
    const nextUsername = updates.username
      ? sanitizeUsername(updates.username)
      : undefined;
    if (
      nextUsername &&
      this.db.users.some((u) => u.id !== userId && u.username.toLowerCase() === nextUsername)
    ) {
      throw new Error(`@${nextUsername} is already taken.`);
    }
    if (updates.favoriteFour?.length) {
      this.cacheLightweightMedia(
        updates.favoriteFour.map((f) => ({
          mediaKey: f.mediaKey,
          mediaType: f.mediaType,
          title: f.title,
          posterUrl: f.posterUrl,
        })),
      );
    }
    this.db.users[idx] = {
      ...this.db.users[idx],
      ...updates,
      ...(nextUsername ? { username: nextUsername } : {}),
    };
    this.save();
    return stripPassword(this.db.users[idx]);
  }

  // =========================================================================
  // Library & Friends Media Overlay
  // =========================================================================
  private canViewProfile(viewerId: string | null, targetId: string): boolean {
    if (viewerId && viewerId === targetId) return true;
    const target = this.db.users.find((u) => u.id === targetId);
    if (!target) return false;
    if (target.privacyLevel === "public") return true;
    if (!viewerId) return false;
    return this.db.friendships.some(
      (f) =>
        f.status === "accepted" &&
        ((f.requesterId === viewerId && f.addresseeId === targetId) ||
          (f.requesterId === targetId && f.addresseeId === viewerId)),
    );
  }

  getUserLibrary(userId: string): LibraryEntry[] {
    return this.db.library
      .filter((e) => e.userId === userId)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  getFriendsMediaActivity(mediaKey: string, viewerId: string | null): FriendMediaActivity[] {
    const entries = this.db.library
      .filter((e) => e.mediaKey === mediaKey)
      .filter((e) => e.userId !== viewerId && this.canViewProfile(viewerId, e.userId))
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

    const out: FriendMediaActivity[] = [];
    for (const e of entries) {
      const user = this.getProfileById(e.userId);
      if (!user) continue;
      out.push({
        user,
        status: e.status,
        liked: e.liked,
        rating: e.rating,
        statusDate: e.statusDate,
        updatedAt: e.updatedAt,
      });
    }
    return out;
  }

  upsertLibraryEntry(
    userId: string,
    payload: {
      mediaKey: string;
      title: string;
      mediaType: MediaType;
      status: MediaStatus;
      liked?: boolean;
      rating?: number | null;
      dateAdded?: string;
      statusDate?: string;
      imgUrl?: string;
      releaseYear?: string;
      genres?: string[];
      skipFeedEvent?: boolean;
    },
  ): LibraryEntry {
    const today = formatTodayDDMMYYYY();
    const now = new Date().toISOString();

    // STRICTLY lightweight reference in mediaCache
    this.cacheLightweightMedia([
      {
        mediaKey: payload.mediaKey,
        mediaType: payload.mediaType,
        title: payload.title,
        posterUrl: payload.imgUrl || "",
        releaseYear: payload.releaseYear || "",
      },
    ]);

    const idx = this.db.library.findIndex(
      (e) => e.userId === userId && e.mediaKey === payload.mediaKey,
    );
    const prev = idx >= 0 ? this.db.library[idx] : undefined;
    const entry: LibraryEntry = {
      id: prev?.id || newId("lib"),
      userId,
      mediaKey: payload.mediaKey,
      title: payload.title,
      mediaType: payload.mediaType,
      status: payload.status,
      liked: payload.liked ?? prev?.liked ?? false,
      rating: payload.rating !== undefined ? payload.rating : (prev?.rating ?? null),
      dateAdded: payload.dateAdded || prev?.dateAdded || today,
      statusDate: payload.statusDate || prev?.statusDate || today,
      imgUrl: payload.imgUrl ?? prev?.imgUrl ?? "",
      releaseYear: payload.releaseYear ?? prev?.releaseYear ?? "",
      genres: payload.genres ?? prev?.genres ?? [],
      updatedAt: now,
    };

    if (idx >= 0) this.db.library[idx] = entry;
    else this.db.library.unshift(entry);

    if (!payload.skipFeedEvent) {
      this.db.activityEvents.unshift({
        id: newId("act"),
        userId,
        eventType: entry.rating ? "rated" : entry.liked ? "liked" : "logged",
        mediaKey: entry.mediaKey,
        mediaTitle: entry.title,
        mediaType: entry.mediaType,
        posterUrl: entry.imgUrl,
        rating: entry.rating,
        summary: entry.rating
          ? `Rated ${entry.title} ${entry.rating.toFixed(1)}★ (${entry.status})`
          : `${entry.status} — ${entry.title}`,
        hasSpoilers: false,
        createdAt: now,
      });
    }

    this.save();
    return entry;
  }

  bulkImportLibraryEntries(
    userId: string,
    rows: Array<{
      mediaKey: string;
      externalId?: string;
      title: string;
      mediaType: MediaType;
      status: MediaStatus;
      rating: number | null;
      dateAdded: string;
      statusDate: string;
      imgUrl: string;
      releaseYear?: string;
      genres: string[];
    }>,
  ): void {
    if (!rows.length) return;
    const today = formatTodayDDMMYYYY();
    const now = new Date().toISOString();

    const refs: LightweightMediaRef[] = rows.map((r) =>
      toLightweightMediaRef({
        mediaKey: r.mediaKey,
        externalId: r.externalId,
        mediaType: r.mediaType,
        title: r.title,
        posterUrl: r.imgUrl,
        releaseYear: r.releaseYear || "",
      }),
    );
    refs.forEach((ref) => {
      this.db.mediaCache[ref.mediaKey] = ref;
    });

    const existingIdxByKey = new Map<string, number>();
    this.db.library.forEach((e, idx) => {
      if (e.userId === userId) existingIdxByKey.set(e.mediaKey, idx);
    });

    const newEntries: LibraryEntry[] = [];
    const newIdxByKey = new Map<string, number>();

    rows.forEach((r) => {
      const entry: LibraryEntry = {
        id: newId("lib"),
        userId,
        mediaKey: r.mediaKey,
        title: r.title,
        mediaType: r.mediaType,
        status: r.status,
        liked: false,
        rating: r.rating,
        dateAdded: r.dateAdded || today,
        statusDate: r.statusDate || r.dateAdded || today,
        imgUrl: r.imgUrl || "",
        releaseYear: r.releaseYear || "",
        genres: r.genres || [],
        updatedAt: now,
      };
      const existingIdx = existingIdxByKey.get(r.mediaKey);
      if (existingIdx !== undefined) {
        this.db.library[existingIdx] = {
          ...this.db.library[existingIdx],
          ...entry,
          id: this.db.library[existingIdx].id,
        };
      } else {
        const pendingIdx = newIdxByKey.get(r.mediaKey);
        if (pendingIdx !== undefined) {
          newEntries[pendingIdx] = {
            ...newEntries[pendingIdx],
            ...entry,
            id: newEntries[pendingIdx].id,
          };
        } else {
          newIdxByKey.set(r.mediaKey, newEntries.length);
          newEntries.push(entry);
        }
      }
    });

    if (newEntries.length) {
      this.db.library = [...newEntries, ...this.db.library];
    }

    this.db.activityEvents.unshift({
      id: newId("act"),
      userId,
      eventType: "logged",
      mediaKey: rows[0].mediaKey,
      mediaTitle: rows[0].title,
      mediaType: rows[0].mediaType,
      posterUrl: rows[0].imgUrl,
      rating: null,
      summary: `Imported ${rows.length} titles into personal Vault from backup.`,
      hasSpoilers: false,
      createdAt: now,
    });

    this.save();
  }

  deleteLibraryEntry(userId: string, entryId: string): void {
    this.db.library = this.db.library.filter(
      (e) => !(e.id === entryId && e.userId === userId),
    );
    this.save();
  }

  // =========================================================================
  // Diary Reviews
  // =========================================================================
  getReviewsForUser(userId: string): DiaryReview[] {
    return this.db.reviews
      .filter((r) => r.userId === userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  getReviewsForMedia(mediaKey: string): DiaryReview[] {
    return this.db.reviews
      .filter((r) => r.mediaKey === mediaKey)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  addDiaryReview(
    userId: string,
    payload: {
      mediaKey: string;
      mediaTitle: string;
      mediaType: MediaType;
      posterUrl: string;
      releaseYear?: string;
      rating: number | null;
      reviewText: string;
      hasSpoilers: boolean;
      rewatchCount: number;
      loggedDate: string;
      genres?: string[];
    },
  ): DiaryReview {
    const now = new Date().toISOString();
    const parts = payload.loggedDate.split("-");
    const formattedDate =
      parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : formatTodayDDMMYYYY();

    this.upsertLibraryEntry(userId, {
      mediaKey: payload.mediaKey,
      title: payload.mediaTitle,
      mediaType: payload.mediaType,
      status: "Completed",
      rating: payload.rating,
      statusDate: formattedDate,
      imgUrl: payload.posterUrl,
      releaseYear: payload.releaseYear,
      genres: payload.genres || [],
      skipFeedEvent: true,
    });

    const review: DiaryReview = {
      id: newId("rev"),
      userId,
      mediaKey: payload.mediaKey,
      mediaTitle: payload.mediaTitle,
      mediaType: payload.mediaType,
      posterUrl: payload.posterUrl,
      rating: payload.rating,
      reviewText: payload.reviewText,
      hasSpoilers: payload.hasSpoilers,
      rewatchCount: payload.rewatchCount,
      loggedDate: payload.loggedDate,
      createdAt: now,
    };
    this.db.reviews.unshift(review);
    this.db.activityEvents.unshift({
      id: newId("act"),
      userId,
      eventType: "reviewed",
      mediaKey: payload.mediaKey,
      mediaTitle: payload.mediaTitle,
      mediaType: payload.mediaType,
      posterUrl: payload.posterUrl,
      rating: payload.rating,
      summary:
        payload.reviewText.trim() ||
        `Logged ${payload.mediaTitle}${payload.rating ? ` (${payload.rating.toFixed(1)}★)` : ""}`,
      hasSpoilers: payload.hasSpoilers,
      createdAt: now,
    });
    this.save();
    return review;
  }

  deleteDiaryReview(userId: string, reviewId: string): void {
    this.db.reviews = this.db.reviews.filter(
      (r) => !(r.id === reviewId && r.userId === userId),
    );
    this.save();
  }

  // =========================================================================
  // Lists & Collaborative Playlists
  // =========================================================================
  getLists(): CustomList[] {
    return [...this.db.lists].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  getListItems(listId: string): ListItem[] {
    return this.db.listItems
      .filter((i) => i.listId === listId)
      .sort((a, b) => b.upvoteUserIds.length - a.upvoteUserIds.length);
  }

  createList(
    ownerId: string,
    payload: {
      title: string;
      description: string;
      isPublic: boolean;
      isCollaborative: boolean;
      collaboratorIds?: string[];
      clonedFromId?: string;
    },
  ): CustomList {
    const now = new Date().toISOString();
    const list: CustomList = {
      id: newId("list"),
      ownerId,
      title: payload.title.trim(),
      description: payload.description.trim(),
      isPublic: payload.isPublic,
      isCollaborative: payload.isCollaborative,
      collaboratorIds: payload.collaboratorIds || [],
      clonedFromId: payload.clonedFromId,
      createdAt: now,
    };
    this.db.lists.unshift(list);
    (payload.collaboratorIds || []).forEach((cid) => {
      this.db.notifications.unshift({
        id: newId("notif"),
        userId: cid,
        actorId: ownerId,
        notifType: "list_invite",
        title: `Invited to collaborative playlist "${list.title}"`,
        body: "Add titles and upvote picks together.",
        link: `/lists/${list.id}`,
        isRead: false,
        createdAt: now,
      });
    });
    this.save();
    return list;
  }

  addItemToList(
    listId: string,
    media: LightweightMediaRef,
    addedBy: string,
    note = "",
  ): void {
    this.cacheLightweightMedia([media]);
    if (this.db.listItems.some((i) => i.listId === listId && i.mediaKey === media.mediaKey)) {
      return;
    }
    this.db.listItems.push({
      id: newId("li"),
      listId,
      mediaKey: media.mediaKey,
      addedBy,
      note,
      position: this.db.listItems.filter((i) => i.listId === listId).length,
      upvoteUserIds: [addedBy],
      createdAt: new Date().toISOString(),
    });
    this.save();
  }

  removeItemFromList(listItemId: string): void {
    this.db.listItems = this.db.listItems.filter((i) => i.id !== listItemId);
    this.save();
  }

  toggleListItemUpvote(listItemId: string, userId: string): void {
    const item = this.db.listItems.find((i) => i.id === listItemId);
    if (!item) return;
    if (item.upvoteUserIds.includes(userId)) {
      item.upvoteUserIds = item.upvoteUserIds.filter((id) => id !== userId);
    } else {
      item.upvoteUserIds.push(userId);
    }
    this.save();
  }

  deleteList(userId: string, listId: string): void {
    const owned = this.db.lists.some((l) => l.id === listId && l.ownerId === userId);
    if (!owned) return;
    this.db.lists = this.db.lists.filter((l) => !(l.id === listId && l.ownerId === userId));
    this.db.listItems = this.db.listItems.filter((i) => i.listId !== listId);
    this.save();
  }

  cloneList(sourceListId: string, newOwnerId: string): CustomList {
    const source = this.db.lists.find((l) => l.id === sourceListId);
    if (!source) throw new Error("Source playlist not found.");
    const items = this.getListItems(sourceListId);
    const created = this.createList(newOwnerId, {
      title: `${source.title} (Cloned)`,
      description: source.description,
      isPublic: true,
      isCollaborative: false,
      clonedFromId: source.id,
    });
    for (const item of items) {
      const ref = this.db.mediaCache[item.mediaKey];
      if (ref) {
        this.addItemToList(created.id, ref, newOwnerId, item.note);
      }
    }
    return created;
  }

  // =========================================================================
  // Friendships, Feed, Reactions, Comments, Recs, Polls, Notifications
  // =========================================================================
  getFriendshipsForUser(userId: string): Friendship[] {
    return this.db.friendships.filter(
      (f) => f.requesterId === userId || f.addresseeId === userId,
    );
  }

  sendFriendRequest(requesterId: string, addresseeId: string): void {
    if (requesterId === addresseeId) return;
    const now = new Date().toISOString();
    const existing = this.db.friendships.find(
      (f) =>
        (f.requesterId === requesterId && f.addresseeId === addresseeId) ||
        (f.requesterId === addresseeId && f.addresseeId === requesterId),
    );
    if (existing) {
      if (existing.status === "declined") {
        existing.status = "pending";
        existing.requesterId = requesterId;
        existing.addresseeId = addresseeId;
        this.save();
      }
      return;
    }
    this.db.friendships.push({
      id: newId("fr"),
      requesterId,
      addresseeId,
      status: "pending",
      createdAt: now,
    });
    const reqUser = this.db.users.find((u) => u.id === requesterId);
    this.db.notifications.unshift({
      id: newId("notif"),
      userId: addresseeId,
      actorId: requesterId,
      notifType: "friend_request",
      title: `@${reqUser?.username || "someone"} sent you a friend request`,
      body: "Visit Friends to accept or decline.",
      link: "/friends",
      isRead: false,
      createdAt: now,
    });
    this.save();
  }

  respondFriendRequest(
    friendshipId: string,
    status: "accepted" | "declined",
    responderId: string,
  ): void {
    const f = this.db.friendships.find((item) => item.id === friendshipId);
    if (!f) return;
    f.status = status;
    if (status === "accepted") {
      const responder = this.db.users.find((u) => u.id === responderId);
      this.db.notifications.unshift({
        id: newId("notif"),
        userId: f.requesterId,
        actorId: responderId,
        notifType: "friend_accept",
        title: `@${responder?.username || "friend"} accepted your friend request`,
        body: "Check out their Favorite 4 and Taste Match %!",
        link: responder ? `/u/${responder.username}` : "/friends",
        isRead: false,
        createdAt: new Date().toISOString(),
      });
    }
    this.save();
  }

  getActivityFeed(viewerId: string | null): {
    events: ActivityEvent[];
    reactions: ActivityReaction[];
    comments: ActivityComment[];
  } {
    const visibleEvents = this.db.activityEvents
      .filter((e) => this.canViewProfile(viewerId, e.userId))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return {
      events: visibleEvents,
      reactions: [...this.db.reactions],
      comments: [...this.db.comments].sort((a, b) =>
        a.createdAt.localeCompare(b.createdAt),
      ),
    };
  }

  toggleReaction(eventId: string, userId: string, emoji: ReactionEmoji): void {
    const idx = this.db.reactions.findIndex(
      (r) => r.eventId === eventId && r.userId === userId && r.emoji === emoji,
    );
    if (idx >= 0) {
      this.db.reactions.splice(idx, 1);
    } else {
      this.db.reactions.push({ eventId, userId, emoji });
      const ev = this.db.activityEvents.find((e) => e.id === eventId);
      const actor = this.db.users.find((u) => u.id === userId);
      if (ev && ev.userId !== userId) {
        this.db.notifications.unshift({
          id: newId("notif"),
          userId: ev.userId,
          actorId: userId,
          notifType: "reaction",
          title: `@${actor?.username || "friend"} reacted ${emoji} to your activity`,
          body: ev.mediaTitle,
          link: "/friends?tab=feed",
          isRead: false,
          createdAt: new Date().toISOString(),
        });
      }
    }
    this.save();
  }

  addActivityComment(params: {
    eventId: string;
    userId: string;
    parentCommentId: string | null;
    body: string;
    hasSpoilers: boolean;
  }): void {
    this.db.comments.push({
      id: newId("com"),
      eventId: params.eventId,
      userId: params.userId,
      parentCommentId: params.parentCommentId,
      body: params.body.trim(),
      hasSpoilers: params.hasSpoilers,
      createdAt: new Date().toISOString(),
    });
    const ev = this.db.activityEvents.find((e) => e.id === params.eventId);
    const actor = this.db.users.find((u) => u.id === params.userId);
    if (ev && ev.userId !== params.userId) {
      this.db.notifications.unshift({
        id: newId("notif"),
        userId: ev.userId,
        actorId: params.userId,
        notifType: "comment",
        title: `@${actor?.username || "friend"} commented on your ${ev.mediaTitle} log`,
        body: params.hasSpoilers ? "Contains spoiler (tap to reveal)" : params.body,
        link: "/friends?tab=feed",
        isRead: false,
        createdAt: new Date().toISOString(),
      });
    }
    this.save();
  }

  sendRecommendation(params: {
    senderId: string;
    recipientIds: string[];
    media: LightweightMediaRef;
    note: string;
  }): void {
    this.cacheLightweightMedia([params.media]);
    const now = new Date().toISOString();
    const sender = this.db.users.find((u) => u.id === params.senderId);
    params.recipientIds.forEach((rid) => {
      this.db.recommendations.unshift({
        id: newId("rec"),
        senderId: params.senderId,
        recipientId: rid,
        mediaKey: params.media.mediaKey,
        mediaTitle: params.media.title,
        mediaType: params.media.mediaType,
        posterUrl: params.media.posterUrl,
        note: params.note.trim(),
        status: "pending",
        replyText: "",
        createdAt: now,
      });
      this.db.notifications.unshift({
        id: newId("notif"),
        userId: rid,
        actorId: params.senderId,
        notifType: "recommendation",
        title: `@${sender?.username || "friend"} suggested ${params.media.title}`,
        body: params.note.trim() || "Open Recommendations Inbox to respond.",
        link: "/friends?tab=inbox",
        isRead: false,
        createdAt: now,
      });
    });
    this.save();
  }

  getRecommendationsForUser(userId: string): DirectRecommendation[] {
    return this.db.recommendations
      .filter((r) => r.recipientId === userId || r.senderId === userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  respondRecommendation(
    recId: string,
    status: "watchlisted" | "already_seen" | "replied",
    replyText: string,
    userId: string,
  ): void {
    const rec = this.db.recommendations.find((r) => r.id === recId);
    if (!rec) return;
    if (status === "watchlisted") {
      const ref = this.db.mediaCache[rec.mediaKey];
      this.upsertLibraryEntry(userId, {
        mediaKey: rec.mediaKey,
        title: rec.mediaTitle,
        mediaType: rec.mediaType,
        status: "Plan to Watch",
        imgUrl: rec.posterUrl,
        releaseYear: ref?.releaseYear || "",
        genres: [],
      });
    }
    rec.status = status;
    if (replyText.trim()) rec.replyText = replyText.trim();
    this.save();
  }

  getWatchPolls(): WatchPoll[] {
    return [...this.db.polls].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  createWatchPoll(params: {
    creatorId: string;
    title: string;
    participantIds: string[];
    options: WatchPollOption[];
  }): WatchPoll {
    const now = new Date().toISOString();
    const poll: WatchPoll = {
      id: newId("poll"),
      creatorId: params.creatorId,
      title: params.title.trim() || "Watch Night Poll",
      participantIds: params.participantIds,
      options: params.options,
      votes: {},
      createdAt: now,
    };
    this.db.polls.unshift(poll);
    const creator = this.db.users.find((u) => u.id === params.creatorId);
    params.participantIds
      .filter((pid) => pid !== params.creatorId)
      .forEach((pid) => {
        this.db.notifications.unshift({
          id: newId("notif"),
          userId: pid,
          actorId: params.creatorId,
          notifType: "watch_poll",
          title: `@${creator?.username || "friend"} started a 3-Option Watch Poll`,
          body: poll.title,
          link: "/picker",
          isRead: false,
          createdAt: now,
        });
      });
    this.save();
    return poll;
  }

  voteWatchPoll(pollId: string, userId: string, optionMediaKey: string): void {
    const poll = this.db.polls.find((p) => p.id === pollId);
    if (!poll) return;
    poll.votes[userId] = optionMediaKey;
    this.save();
  }

  getNotifications(userId: string): AppNotification[] {
    return this.db.notifications
      .filter((n) => n.userId === userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  markAllNotificationsRead(userId: string): void {
    this.db.notifications.forEach((n) => {
      if (n.userId === userId) n.isRead = true;
    });
    this.save();
  }

  markNotificationRead(notifId: string): void {
    const target = this.db.notifications.find((n) => n.id === notifId);
    if (target) target.isRead = true;
    this.save();
  }
}
