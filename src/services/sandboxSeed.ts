import type {
  ActivityComment,
  ActivityEvent,
  ActivityReaction,
  AppNotification,
  CustomList,
  DiaryReview,
  DirectRecommendation,
  Friendship,
  LibraryEntry,
  LightweightMediaRef,
  ListItem,
  MediaItem,
  UserProfile,
  WatchPoll,
} from "../types/models";
import { toLightweightMediaRef } from "../types/models";

export function makeAvatarSvg(initials: string, bg: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 120 120"><rect width="120" height="120" rx="60" fill="${bg}"/><text x="60" y="68" text-anchor="middle" font-family="Segoe UI, sans-serif" font-size="44" font-weight="700" fill="#ffffff">${initials}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export function makeSeedPosterSvg(
  title: string,
  mediaType: "Movie" | "TV-Show" | "Anime" | "Game",
  subtitle = "",
): string {
  const safeTitle = title.replace(/[<>&"']/g, "").slice(0, 26);
  const safeSub = subtitle.replace(/[<>&"']/g, "").slice(0, 24);
  const accent =
    mediaType === "Movie"
      ? "#ff4757"
      : mediaType === "TV-Show"
        ? "#3498db"
        : mediaType === "Anime"
          ? "#9b59b6"
          : "#2ecc71";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="600" viewBox="0 0 400 600"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#252529"/><stop offset="100%" stop-color="#111114"/></linearGradient><radialGradient id="s" cx="50%" cy="35%" r="55%"><stop offset="0%" stop-color="${accent}" stop-opacity="0.34"/><stop offset="100%" stop-color="${accent}" stop-opacity="0"/></radialGradient></defs><rect width="400" height="600" fill="url(#g)"/><rect width="400" height="600" fill="url(#s)"/><circle cx="200" cy="210" r="64" fill="none" stroke="${accent}" stroke-opacity="0.45" stroke-width="2"/><rect x="0" y="586" width="400" height="14" fill="${accent}"/><text x="200" y="216" text-anchor="middle" font-family="Segoe UI, sans-serif" font-size="16" font-weight="800" letter-spacing="2" fill="${accent}">${mediaType.toUpperCase()}</text><text x="200" y="325" text-anchor="middle" font-family="Segoe UI, sans-serif" font-size="25" font-weight="800" fill="#ffffff">${safeTitle}</text>${safeSub ? `<text x="200" y="362" text-anchor="middle" font-family="Segoe UI, sans-serif" font-size="14" font-weight="600" fill="#a0a0a0">${safeSub}</text>` : ""}</svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export const PRESET_AVATARS: Array<{ label: string; url: string }> = [
  { label: "Crimson Film", url: makeAvatarSvg("MV", "#ff4757") },
  { label: "Electric Cyan", url: makeAvatarSvg("CC", "#3498db") },
  { label: "Emerald Vault", url: makeAvatarSvg("EV", "#2ecc71") },
  { label: "Golden Reel", url: makeAvatarSvg("GR", "#e67e22") },
  { label: "Midnight Violet", url: makeAvatarSvg("NV", "#8e44ad") },
  { label: "Cyber Teal", url: makeAvatarSvg("CT", "#16a085") },
];

export interface SandboxDatabase {
  users: Array<UserProfile & { password?: string }>;
  activeUserId: string | null;
  /** Lightweight metadata only — never duplicates full global catalog */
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

export const SEED_MEDIA_ITEMS: MediaItem[] = [
  {
    mediaKey: "Movie:157336",
    externalId: "157336",
    mediaType: "Movie",
    title: "Interstellar",
    overview:
      "When Earth becomes uninhabitable in the future, a farmer and ex-NASA pilot is tasked to pilot a spacecraft, along with a team of researchers, to find a new planet for humans.",
    posterUrl:
      "https://image.tmdb.org/t/p/w500/gEU2QniE6E77NI6lCU6MxlNBvIx.jpg",
    backdropUrl:
      "https://image.tmdb.org/t/p/w1280/rAiYTfKGqDCRIIqo664sY9XZIvQ.jpg",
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
        photoUrl:
          "https://image.tmdb.org/t/p/w185/sY2mwpafcwqyYS1sOySu1MENDse.jpg",
      },
      {
        personId: "person:1813",
        name: "Anne Hathaway",
        role: "Amelia Brand",
        photoUrl:
          "https://image.tmdb.org/t/p/w185/tLelKoPNiyJCSEtQTz1FGv4TLGc.jpg",
      },
    ],
    similarKeys: ["Movie:27205", "Movie:438631"],
  },
  {
    mediaKey: "Movie:27205",
    externalId: "27205",
    mediaType: "Movie",
    title: "Inception",
    overview:
      "Cobb, a skilled thief who commits corporate espionage by infiltrating the subconscious of his targets is offered a chance to regain his old life as payment for a task considered to be impossible.",
    posterUrl:
      "https://image.tmdb.org/t/p/w500/oYuLEt3zVCKq57qu2F8dT7NIa6f.jpg",
    backdropUrl:
      "https://image.tmdb.org/t/p/w1280/8ZTVqvKDQ8emSGUEMjsS4yHAwrp.jpg",
    releaseYear: "2010",
    runtimeOrMeta: "2h 28m",
    communityScore: 4.5,
    youtubeTrailerKey: "YoHD9XEInc0",
    genres: ["Sci-Fi", "Action", "Thriller"],
    platforms: ["Theatrical", "IMAX"],
    castCrew: [
      {
        personId: "person:6193",
        name: "Leonardo DiCaprio",
        role: "Dom Cobb",
        photoUrl:
          "https://image.tmdb.org/t/p/w185/wo2hJpn04vbtmh0B9utCFdsQhxM.jpg",
      },
    ],
    similarKeys: ["Movie:157336", "Movie:438631"],
  },
  {
    mediaKey: "Movie:438631",
    externalId: "438631",
    mediaType: "Movie",
    title: "Dune: Part Two",
    overview:
      "Follow the mythic journey of Paul Atreides as he unites with Chani and the Fremen while on a warpath of revenge against the conspirators who destroyed his family.",
    posterUrl:
      "https://image.tmdb.org/t/p/w500/1pdfLvkbY9ohJlCjQH2CZjjYVvJ.jpg",
    backdropUrl:
      "https://image.tmdb.org/t/p/w1280/xOMo8BRK7PfcJv9JCnx7s5hj0PX.jpg",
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
        photoUrl:
          "https://image.tmdb.org/t/p/w185/BE2sdjpgsa2rNTFa66f7upkaOP.jpg",
      },
    ],
    similarKeys: ["Movie:157336", "Movie:27205"],
  },
  {
    mediaKey: "Anime:33",
    externalId: "33",
    mediaType: "Anime",
    title: "Berserk",
    overview:
      "Guts, a wandering mercenary known as the Black Swordsman, crosses paths with Griffith and the Band of the Hawk in a brutal dark-fantasy medieval saga.",
    posterUrl:
      "https://s4.anilist.co/file/anilistcdn/media/anime/cover/large/bx33-PSwfE5B0gejI.jpg",
    backdropUrl:
      "https://s4.anilist.co/file/anilistcdn/media/anime/banner/33-g7HwYRVm0ZkN.jpg",
    releaseYear: "1997",
    runtimeOrMeta: "25 Episodes",
    communityScore: 4.8,
    youtubeTrailerKey: "IXL5r3n862U",
    genres: ["Action", "Fantasy", "Drama"],
    platforms: ["Anime Series"],
    castCrew: [
      {
        personId: "person:jikan-11",
        name: "Nobutoshi Canna",
        role: "Guts (Voice)",
        photoUrl: makeAvatarSvg("NC", "#9b59b6"),
      },
    ],
    similarKeys: ["Anime:41467", "Anime:52991"],
  },
  {
    mediaKey: "Anime:52991",
    externalId: "52991",
    mediaType: "Anime",
    title: "Frieren: Beyond Journey's End",
    overview:
      "After a ten-year quest to defeat the Demon King, elven mage Frieren embarks on a quiet, heartfelt journey to understand human connection and memory.",
    posterUrl:
      "https://s4.anilist.co/file/anilistcdn/media/anime/cover/large/bx154587-qQTzQnEJJ3oB.jpg",
    backdropUrl:
      "https://s4.anilist.co/file/anilistcdn/media/anime/banner/154587-ivXNJ23SM1xB.jpg",
    releaseYear: "2023",
    runtimeOrMeta: "28 Episodes",
    communityScore: 4.9,
    youtubeTrailerKey: "ZEkwCGJ3o7M",
    genres: ["Adventure", "Fantasy", "Drama"],
    platforms: ["Crunchyroll", "Anime Series"],
    castCrew: [
      {
        personId: "person:jikan-17215",
        name: "Atsumi Tanezaki",
        role: "Frieren (Voice)",
        photoUrl: makeAvatarSvg("AT", "#9b59b6"),
      },
    ],
    similarKeys: ["Anime:33", "Anime:41467"],
  },
  {
    mediaKey: "Anime:41467",
    externalId: "41467",
    mediaType: "Anime",
    title: "Bleach: Thousand-Year Blood War",
    overview:
      "The peace of the Soul Society is shattered as the Wandenreich launches an all-out war, forcing Ichigo Kurosaki to uncover his deepest origins.",
    posterUrl:
      "https://s4.anilist.co/file/anilistcdn/media/anime/cover/large/bx116674-p3zK4PUX2Aag.jpg",
    backdropUrl:
      "https://s4.anilist.co/file/anilistcdn/media/anime/banner/116674-l2YlIyJzvGSV.jpg",
    releaseYear: "2022",
    runtimeOrMeta: "40+ Episodes",
    communityScore: 4.7,
    youtubeTrailerKey: "1sygUhb8Q2Y",
    genres: ["Action", "Fantasy", "Animation"],
    platforms: ["Hulu", "Disney+"],
    castCrew: [
      {
        personId: "person:jikan-11",
        name: "Masakazu Morita",
        role: "Ichigo Kurosaki (Voice)",
        photoUrl: makeAvatarSvg("MM", "#9b59b6"),
      },
    ],
    similarKeys: ["Anime:33", "Anime:52991"],
  },
  {
    mediaKey: "TV-Show:169",
    externalId: "169",
    mediaType: "TV-Show",
    title: "Breaking Bad",
    overview:
      "A chemistry teacher diagnosed with inoperable lung cancer turns to manufacturing and selling methamphetamine with a former student to secure his family's future.",
    posterUrl:
      "https://static.tvmaze.com/uploads/images/original_untouched/501/1253519.jpg",
    backdropUrl:
      "https://static.tvmaze.com/uploads/images/original_untouched/501/1253519.jpg",
    releaseYear: "2008",
    runtimeOrMeta: "5 Seasons • 62 Eps",
    communityScore: 4.9,
    youtubeTrailerKey: "HhesaQXLuRY",
    genres: ["Drama", "Thriller", "Crime"],
    platforms: ["Netflix", "AMC"],
    castCrew: [
      {
        personId: "person:tvmaze-17419",
        name: "Bryan Cranston",
        role: "Walter White",
        photoUrl:
          "https://static.tvmaze.com/uploads/images/medium_portrait/195/488839.jpg",
      },
    ],
    similarKeys: ["TV-Show:95396", "Movie:27205"],
  },
  {
    mediaKey: "TV-Show:44933",
    externalId: "44933",
    mediaType: "TV-Show",
    title: "Severance",
    overview:
      "Mark leads a team of office workers whose memories have been surgically divided between their work and personal lives.",
    posterUrl:
      "https://static.tvmaze.com/uploads/images/original_untouched/548/1371406.jpg",
    backdropUrl:
      "https://static.tvmaze.com/uploads/images/original_untouched/548/1371406.jpg",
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
        photoUrl:
          "https://static.tvmaze.com/uploads/images/medium_portrait/35/89408.jpg",
      },
    ],
    similarKeys: ["TV-Show:169", "Movie:27205"],
  },
  {
    mediaKey: "Game:326243",
    externalId: "326243",
    mediaType: "Game",
    title: "Elden Ring",
    overview:
      "Rise, Tarnished, and be guided by grace to brandish the power of the Elden Ring and become an Elden Lord in the Lands Between.",
    posterUrl:
      "https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/1245620/library_600x900_2x.jpg",
    backdropUrl:
      "https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/1245620/header.jpg",
    releaseYear: "2022",
    runtimeOrMeta: "FromSoftware • 80h+",
    communityScore: 4.8,
    youtubeTrailerKey: "E3Huy2cdih0",
    genres: ["RPG", "Action", "Fantasy"],
    platforms: ["PC", "PS5", "Xbox Series X/S"],
    castCrew: [
      {
        personId: "person:game-101",
        name: "Hidetaka Miyazaki",
        role: "Director (FromSoftware)",
        photoUrl: makeAvatarSvg("HM", "#c0392b"),
      },
      {
        personId: "person:10297",
        name: "Matthew McConaughey",
        role: "Guest Narrator Tribute",
        photoUrl:
          "https://image.tmdb.org/t/p/w185/sY2mwpafcwqyYS1sOySu1MENDse.jpg",
      },
    ],
    similarKeys: ["Game:41494", "Game:3328"],
  },
  {
    mediaKey: "Game:41494",
    externalId: "41494",
    mediaType: "Game",
    title: "Cyberpunk 2077",
    overview:
      "An open-world, action-adventure RPG set in Night City, a megalopolis obsessed with power, glamour, and body modification.",
    posterUrl:
      "https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/1091500/library_600x900_2x.jpg",
    backdropUrl:
      "https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/1091500/header.jpg",
    releaseYear: "2020",
    runtimeOrMeta: "CD PROJEKT RED • 50h+",
    communityScore: 4.4,
    youtubeTrailerKey: "8X2kIfS6fb8",
    genres: ["RPG", "Sci-Fi", "Action"],
    platforms: ["PC", "PS5", "Xbox Series X/S"],
    castCrew: [
      {
        personId: "person:6384",
        name: "Keanu Reeves",
        role: "Johnny Silverhand (Voice & Motion)",
        photoUrl:
          "https://image.tmdb.org/t/p/w185/4D0PpNI0kmP58hgrwGC3wCjxhnm.jpg",
      },
    ],
    similarKeys: ["Game:326243", "Game:3328"],
  },
  {
    mediaKey: "Game:3328",
    externalId: "3328",
    mediaType: "Game",
    title: "The Witcher 3: Wild Hunt",
    overview:
      "You are Geralt of Rivia, mercenary monster slayer, searching for Ciri across a war-torn continent of dark fantasy choices.",
    posterUrl:
      "https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/292030/library_600x900_2x.jpg",
    backdropUrl:
      "https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/292030/header.jpg",
    releaseYear: "2015",
    runtimeOrMeta: "CD PROJEKT RED • 100h+",
    communityScore: 4.9,
    youtubeTrailerKey: "c0i88t0Kacs",
    genres: ["RPG", "Fantasy", "Adventure"],
    platforms: ["PC", "PS5", "Switch", "Xbox"],
    castCrew: [
      {
        personId: "person:game-102",
        name: "Doug Cockle",
        role: "Geralt of Rivia (Voice)",
        photoUrl: makeAvatarSvg("DC", "#7f8c8d"),
      },
    ],
    similarKeys: ["Game:326243", "Game:41494"],
  },
];

export function createInitialSandboxDb(): SandboxDatabase {
  const mediaCache: Record<string, LightweightMediaRef> = {};
  SEED_MEDIA_ITEMS.forEach((m) => {
    mediaCache[m.mediaKey] = toLightweightMediaRef(m);
  });

  const users: Array<UserProfile & { password?: string }> = [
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
          mediaKey: "Game:326243",
          mediaType: "Game",
          title: "Elden Ring",
          posterUrl: mediaCache["Game:326243"].posterUrl,
        },
        {
          mediaKey: "TV-Show:44933",
          mediaType: "TV-Show",
          title: "Severance",
          posterUrl: mediaCache["TV-Show:44933"].posterUrl,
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
          mediaKey: "Game:3328",
          mediaType: "Game",
          title: "The Witcher 3: Wild Hunt",
          posterUrl: mediaCache["Game:3328"].posterUrl,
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
          mediaKey: "Game:41494",
          mediaType: "Game",
          title: "Cyberpunk 2077",
          posterUrl: mediaCache["Game:41494"].posterUrl,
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
      genres: ["Adventure", "Fantasy", "Drama"],
      updatedAt: "2026-11-22T20:00:00Z",
    },
    {
      id: "lib-anya-3",
      userId: "user-anya",
      mediaKey: "Game:326243",
      title: "Elden Ring",
      mediaType: "Game",
      status: "Completed",
      liked: true,
      rating: 4.5,
      dateAdded: "01/12/2026",
      statusDate: "05/12/2026",
      imgUrl: mediaCache["Game:326243"].posterUrl,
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
      genres: ["Sci-Fi", "Adventure", "Action"],
      updatedAt: "2026-12-10T20:00:00Z",
    },
    {
      id: "lib-anya-5",
      userId: "user-anya",
      mediaKey: "Game:41494",
      title: "Cyberpunk 2077",
      mediaType: "Game",
      status: "Plan to Watch",
      liked: false,
      rating: 2.0,
      dateAdded: "12/12/2026",
      statusDate: "12/12/2026",
      imgUrl: mediaCache["Game:41494"].posterUrl,
      genres: ["RPG", "Sci-Fi", "Action"],
      updatedAt: "2026-12-12T20:00:00Z",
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
      genres: ["Sci-Fi", "Drama", "Adventure"],
      updatedAt: "2026-11-20T20:00:00Z",
    },
    {
      id: "lib-kenji-4",
      userId: "user-kenji",
      mediaKey: "TV-Show:44933",
      title: "Severance",
      mediaType: "TV-Show",
      status: "Plan to Watch",
      liked: false,
      rating: null,
      dateAdded: "09/12/2026",
      statusDate: "09/12/2026",
      imgUrl: mediaCache["TV-Show:44933"].posterUrl,
      genres: ["Sci-Fi", "Thriller", "Drama"],
      updatedAt: "2026-12-09T20:00:00Z",
    },
    {
      id: "lib-sara-1",
      userId: "user-sara",
      mediaKey: "Game:41494",
      title: "Cyberpunk 2077",
      mediaType: "Game",
      status: "Completed",
      liked: true,
      rating: 4.5,
      dateAdded: "03/12/2026",
      statusDate: "11/12/2026",
      imgUrl: mediaCache["Game:41494"].posterUrl,
      genres: ["RPG", "Sci-Fi", "Action"],
      updatedAt: "2026-12-11T20:00:00Z",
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
        "Hans Zimmer's organ score during the docking sequence is peak cinema. When Cooper enters the tesseract inside Gargantua to send quantum data via the watch, it breaks me every single rewatch.",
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
      mediaKey: "TV-Show:44933",
      addedBy: "user-kenji",
      note: "Season 2 cliffhangers are wild.",
      position: 1,
      upvoteUserIds: ["user-kenji"],
      createdAt: "2026-11-29T19:00:00Z",
    },
    {
      id: "li-3",
      listId: "list-rpg-backlog",
      mediaKey: "Game:326243",
      addedBy: "user-sara",
      note: "Shadow of the Erdtree awaits.",
      position: 0,
      upvoteUserIds: ["user-sara", "user-anya"],
      createdAt: "2026-12-02T14:10:00Z",
    },
    {
      id: "li-4",
      listId: "list-rpg-backlog",
      mediaKey: "Game:3328",
      addedBy: "user-sara",
      note: "Still the gold standard for side quests.",
      position: 1,
      upvoteUserIds: ["user-sara"],
      createdAt: "2026-12-02T14:15:00Z",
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
      summary:
        "Logged a 5.0★ rewatch (3rd time) — Cooper's tesseract scene still hits harder than anything else.",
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
      mediaKey: "Game:41494",
      mediaTitle: "Cyberpunk 2077",
      mediaType: "Game",
      posterUrl: mediaCache["Game:41494"].posterUrl,
      rating: 4.5,
      summary: "Completed Phantom Liberty ending and rated 4.5★!",
      hasSpoilers: false,
      createdAt: "2026-12-15T16:40:00Z",
    },
  ];

  const reactions: ActivityReaction[] = [
    { eventId: "act-1", userId: "user-kenji", emoji: "🔥" },
    { eventId: "act-1", userId: "user-sara", emoji: "❤️" },
    { eventId: "act-2", userId: "user-anya", emoji: "🤯" },
  ];

  const comments: ActivityComment[] = [
    {
      id: "com-1",
      eventId: "act-1",
      userId: "user-kenji",
      parentCommentId: null,
      body: "That docking sequence in IMAX is untouchable!",
      hasSpoilers: false,
      createdAt: "2026-12-17T20:00:00Z",
    },
    {
      id: "com-2",
      eventId: "act-1",
      userId: "user-sara",
      parentCommentId: "com-1",
      body: "Also the plot twist about Mann's planet beacon being faked gave me chills.",
      hasSpoilers: true,
      createdAt: "2026-12-17T20:15:00Z",
    },
  ];

  return {
    users,
    activeUserId: null,
    mediaCache,
    library,
    reviews,
    lists,
    listItems,
    friendships: [
      {
        id: "fr-anya-kenji",
        requesterId: "user-anya",
        addresseeId: "user-kenji",
        status: "accepted",
        createdAt: "2026-10-10T10:00:00Z",
      },
      {
        id: "fr-anya-sara",
        requesterId: "user-sara",
        addresseeId: "user-anya",
        status: "accepted",
        createdAt: "2026-10-14T10:00:00Z",
      },
    ],
    activityEvents,
    reactions,
    comments,
    recommendations: [],
    polls: [
      {
        id: "poll-weekend",
        creatorId: "user-anya",
        title: "Saturday Watch Night — Pick One!",
        participantIds: ["user-anya", "user-kenji", "user-sara"],
        options: [
          {
            mediaKey: "Movie:438631",
            title: "Dune: Part Two",
            mediaType: "Movie",
            posterUrl: mediaCache["Movie:438631"].posterUrl,
          },
          {
            mediaKey: "TV-Show:44933",
            title: "Severance",
            mediaType: "TV-Show",
            posterUrl: mediaCache["TV-Show:44933"].posterUrl,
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
          "user-kenji": "TV-Show:44933",
        },
        createdAt: "2026-12-16T18:00:00Z",
      },
    ],
    notifications: [],
  };
}
