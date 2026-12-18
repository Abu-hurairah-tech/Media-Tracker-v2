import type { MediaItem, MediaType, PersonProfile } from "../types/models";
import { makeAvatarSvg, SEED_MEDIA_ITEMS } from "../services/sandboxSeed";

export function makePosterFallbackSvg(title: string, mediaType: MediaType): string {
  const safeTitle = title.replace(/[<>&"']/g, "").slice(0, 28);
  const accent =
    mediaType === "Movie"
      ? "#ff4757"
      : mediaType === "TV-Show"
        ? "#3498db"
        : mediaType === "Anime"
          ? "#9b59b6"
          : "#2ecc71";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="600" viewBox="0 0 400 600"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#1e1e1e"/><stop offset="100%" stop-color="#121212"/></linearGradient></defs><rect width="400" height="600" fill="url(#g)"/><rect x="0" y="586" width="400" height="14" fill="${accent}"/><text x="200" y="270" text-anchor="middle" font-family="Segoe UI, sans-serif" font-size="18" font-weight="700" fill="${accent}">${mediaType.toUpperCase()}</text><text x="200" y="315" text-anchor="middle" font-family="Segoe UI, sans-serif" font-size="24" font-weight="700" fill="#ffffff">${safeTitle}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export const EXTRA_CURATED_MEDIA: MediaItem[] = [
  {
    mediaKey: "Movie:603",
    externalId: "603",
    mediaType: "Movie",
    title: "The Matrix",
    overview:
      "Set in the 22nd century, The Matrix tells the story of a computer hacker who joins a group of underground insurgents fighting the vast and powerful computers who now rule the earth.",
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
    similarKeys: ["Movie:27205", "Game:41494"],
  },
  {
    mediaKey: "Movie:155",
    externalId: "155",
    mediaType: "Movie",
    title: "The Dark Knight",
    overview:
      "Batman raises the stakes in his war on crime. With the help of Lt. Jim Gordon and District Attorney Harvey Dent, Batman sets out to dismantle the remaining criminal organizations that plague the streets.",
    posterUrl: "https://image.tmdb.org/t/p/w500/qJ2tW6WMUDux911r6m7haRef0WH.jpg",
    backdropUrl: "https://image.tmdb.org/t/p/w1280/hkBaDkMWbLaf8B1lsWsKX7Ew3Xq.jpg",
    releaseYear: "2008",
    runtimeOrMeta: "2h 32m",
    communityScore: 4.8,
    youtubeTrailerKey: "EXeTwQWrcwY",
    genres: ["Action", "Crime", "Drama"],
    platforms: ["IMAX", "Streaming"],
    castCrew: [
      {
        personId: "person:3894",
        name: "Christian Bale",
        role: "Bruce Wayne / Batman",
        photoUrl: "https://image.tmdb.org/t/p/w185/qCpZn2e3dimwbryLnqxZuI88PTi.jpg",
      },
    ],
    similarKeys: ["Movie:27205", "TV-Show:169"],
  },
  {
    mediaKey: "Movie:569094",
    externalId: "569094",
    mediaType: "Movie",
    title: "Spider-Man: Across the Spider-Verse",
    overview:
      "After reuniting with Gwen Stacy, Brooklyn's full-time, friendly neighborhood Spider-Man is catapulted across the Multiverse, where he encounters the Spider Society.",
    posterUrl: "https://image.tmdb.org/t/p/w500/8Vt6mWEReuy4Of61Lnj5Xj704m8.jpg",
    backdropUrl: "https://image.tmdb.org/t/p/w1280/4HodYYKEIsGOdinkGi2Ucz6X9i0.jpg",
    releaseYear: "2023",
    runtimeOrMeta: "2h 20m",
    communityScore: 4.7,
    youtubeTrailerKey: "cqGjhVJWtEg",
    genres: ["Animation", "Action", "Adventure"],
    platforms: ["Theatrical", "Streaming"],
    castCrew: [
      {
        personId: "person:10297",
        name: "Shameik Moore",
        role: "Miles Morales (Voice)",
        photoUrl: makeAvatarSvg("SM", "#ff4757"),
      },
    ],
    similarKeys: ["Anime:52991", "Movie:27205"],
  },
  {
    mediaKey: "TV-Show:82",
    externalId: "82",
    mediaType: "TV-Show",
    title: "Game of Thrones",
    overview:
      "Nine noble families fight for control over the lands of Westeros, while an ancient enemy returns after being dormant for millennia.",
    posterUrl: "https://static.tvmaze.com/uploads/images/original_untouched/498/1245274.jpg",
    backdropUrl: "https://static.tvmaze.com/uploads/images/original_untouched/498/1245274.jpg",
    releaseYear: "2011",
    runtimeOrMeta: "8 Seasons • 73 Eps",
    communityScore: 4.4,
    youtubeTrailerKey: "KPLWWIOCOOQ",
    genres: ["Fantasy", "Drama", "Adventure"],
    platforms: ["Max", "HBO"],
    castCrew: [
      {
        personId: "person:tvmaze-17419",
        name: "Peter Dinklage",
        role: "Tyrion Lannister",
        photoUrl: makeAvatarSvg("PD", "#e67e22"),
      },
    ],
    similarKeys: ["Anime:33", "Game:326243"],
  },
  {
    mediaKey: "TV-Show:53647",
    externalId: "53647",
    mediaType: "TV-Show",
    title: "Arcane",
    overview:
      "Amid the stark discord of twin cities Piltover and Zaun, two sisters fight on rival sides of a war between magic technologies and clashing convictions.",
    posterUrl: "https://static.tvmaze.com/uploads/images/original_untouched/542/1356137.jpg",
    backdropUrl: "https://static.tvmaze.com/uploads/images/original_untouched/542/1356137.jpg",
    releaseYear: "2021",
    runtimeOrMeta: "2 Seasons • 18 Eps",
    communityScore: 4.8,
    youtubeTrailerKey: "fXmAurh012s",
    genres: ["Animation", "Action", "Sci-Fi"],
    platforms: ["Netflix"],
    castCrew: [
      {
        personId: "person:tvmaze-21772",
        name: "Hailee Steinfeld",
        role: "Vi (Voice)",
        photoUrl: makeAvatarSvg("HS", "#ff4757"),
      },
    ],
    similarKeys: ["Anime:41467", "Game:41494"],
  },
  {
    mediaKey: "Anime:16498",
    externalId: "16498",
    mediaType: "Anime",
    title: "Attack on Titan",
    overview:
      "Centuries ago, mankind was slaughtered to near extinction by monstrous humanoid creatures called Titans, forcing humans to hide behind enormous concentric walls.",
    posterUrl: "https://cdn.myanimelist.net/images/anime/10/47347l.jpg",
    backdropUrl: "https://cdn.myanimelist.net/images/anime/10/47347l.jpg",
    releaseYear: "2013",
    runtimeOrMeta: "89 Episodes",
    communityScore: 4.8,
    youtubeTrailerKey: "MGRm4IzK1SQ",
    genres: ["Action", "Drama", "Fantasy"],
    platforms: ["Crunchyroll", "Hulu"],
    castCrew: [
      {
        personId: "person:jikan-672",
        name: "Yuki Kaji",
        role: "Eren Yeager (Voice)",
        photoUrl: makeAvatarSvg("YK", "#3498db"),
      },
    ],
    similarKeys: ["Anime:33", "Anime:41467"],
  },
  {
    mediaKey: "Anime:38000",
    externalId: "38000",
    mediaType: "Anime",
    title: "Demon Slayer: Kimetsu no Yaiba",
    overview:
      "Ever since the death of his father, Tanjiro Kamado sets out to become a demon slayer to avenge his family and cure his sister Nezuko.",
    posterUrl: "https://cdn.myanimelist.net/images/anime/1286/99889l.jpg",
    backdropUrl: "https://cdn.myanimelist.net/images/anime/1286/99889l.jpg",
    releaseYear: "2019",
    runtimeOrMeta: "55+ Episodes",
    communityScore: 4.6,
    youtubeTrailerKey: "VQGCKyvzIM4",
    genres: ["Action", "Fantasy", "Animation"],
    platforms: ["Crunchyroll", "Netflix"],
    castCrew: [
      {
        personId: "person:jikan-16635",
        name: "Natsuki Hanae",
        role: "Tanjiro Kamado (Voice)",
        photoUrl: makeAvatarSvg("NH", "#2ecc71"),
      },
    ],
    similarKeys: ["Anime:41467", "Anime:16498"],
  },
  {
    mediaKey: "Game:28",
    externalId: "28",
    mediaType: "Game",
    title: "Red Dead Redemption 2",
    overview:
      "America, 1899. Arthur Morgan and the Van der Linde gang are outlaws on the run, forced to rob, steal, and fight their way across the rugged heartland.",
    posterUrl: "https://media.rawg.io/media/games/511/5118aff5091cb3efec399c808f8c598f.jpg",
    backdropUrl: "https://media.rawg.io/media/games/511/5118aff5091cb3efec399c808f8c598f.jpg",
    releaseYear: "2018",
    runtimeOrMeta: "Rockstar Games • 70h+",
    communityScore: 4.9,
    youtubeTrailerKey: "gmA6MrX81z4",
    genres: ["Action", "Adventure", "Drama"],
    platforms: ["PC", "PS5", "Xbox"],
    castCrew: [
      {
        personId: "person:game-103",
        name: "Roger Clark",
        role: "Arthur Morgan (Voice & Motion)",
        photoUrl: makeAvatarSvg("RC", "#c0392b"),
      },
    ],
    similarKeys: ["Game:3328", "Game:326243"],
  },
  {
    mediaKey: "Game:4291",
    externalId: "4291",
    mediaType: "Game",
    title: "Hollow Knight",
    overview:
      "Forge your own path in Hollow Knight! An epic action adventure through a vast ruined kingdom of insects and heroes.",
    posterUrl: "https://media.rawg.io/media/games/4cf/4cfc6b7f1850590a4634b08bfab308ab.jpg",
    backdropUrl: "https://media.rawg.io/media/games/4cf/4cfc6b7f1850590a4634b08bfab308ab.jpg",
    releaseYear: "2017",
    runtimeOrMeta: "Team Cherry • 40h+",
    communityScore: 4.8,
    youtubeTrailerKey: "UAO2urG23S4",
    genres: ["Action", "Adventure", "Fantasy"],
    platforms: ["PC", "Switch", "PS5", "Xbox"],
    castCrew: [
      {
        personId: "person:game-101",
        name: "Ari Gibson",
        role: "Co-Director (Team Cherry)",
        photoUrl: makeAvatarSvg("AG", "#3498db"),
      },
    ],
    similarKeys: ["Game:326243", "Game:3328"],
  },
  {
    mediaKey: "Game:58175",
    externalId: "58175",
    mediaType: "Game",
    title: "God of War Ragnarök",
    overview:
      "Kratos and Atreus must journey to each of the Nine Realms in search of answers as Asgardian forces prepare for a prophesied battle that will end the world.",
    posterUrl: "https://media.rawg.io/media/games/1c3/1c305096502c475c00276c827f0fd697.jpg",
    backdropUrl: "https://media.rawg.io/media/games/1c3/1c305096502c475c00276c827f0fd697.jpg",
    releaseYear: "2022",
    runtimeOrMeta: "Santa Monica Studio • 45h+",
    communityScore: 4.7,
    youtubeTrailerKey: "EE-4GvjKcfs",
    genres: ["Action", "Adventure", "Fantasy"],
    platforms: ["PS5", "PC"],
    castCrew: [
      {
        personId: "person:game-104",
        name: "Christopher Judge",
        role: "Kratos (Voice & Motion)",
        photoUrl: makeAvatarSvg("CJ", "#8e44ad"),
      },
    ],
    similarKeys: ["Game:326243", "Game:28"],
  },
];

export const CURATED_CATALOG: MediaItem[] = [
  ...SEED_MEDIA_ITEMS,
  ...EXTRA_CURATED_MEDIA,
];

export const CURATED_PEOPLE: Record<string, PersonProfile> = {
  "person:6384": {
    personId: "person:6384",
    name: "Keanu Reeves",
    biography:
      "Keanu Charles Reeves is a Canadian actor and musician renowned for iconic roles in science fiction, action cinema, and interactive storytelling—spanning The Matrix, John Wick, and Cyberpunk 2077.",
    photoUrl: "https://image.tmdb.org/t/p/w185/4D0PpNI0kmP58hgrwGC3wCjxhnm.jpg",
    birthday: "1964-09-02",
    birthplace: "Beirut, Lebanon",
    department: "Acting & Game Voice Capture",
    credits: [
      {
        mediaKey: "Movie:603",
        externalId: "603",
        mediaType: "Movie",
        title: "The Matrix",
        posterUrl: "https://image.tmdb.org/t/p/w500/f89U3ADr1oiB1s9GkdPOEpXUk5H.jpg",
        releaseYear: "1999",
        popularity: 96,
        role: "Neo / Thomas Anderson",
      },
      {
        mediaKey: "Game:41494",
        externalId: "41494",
        mediaType: "Game",
        title: "Cyberpunk 2077",
        posterUrl: "https://media.rawg.io/media/games/26d/26d4437715bee60138dab4a7c8c59c92.jpg",
        releaseYear: "2020",
        popularity: 94,
        role: "Johnny Silverhand (Voice & Motion)",
      },
    ],
  },
  "person:10297": {
    personId: "person:10297",
    name: "Matthew McConaughey",
    biography:
      "Academy Award-winning American actor celebrated for Interstellar, True Detective, Dallas Buyers Club, and dramatic vocal performances across film and television.",
    photoUrl: "https://image.tmdb.org/t/p/w185/sY2mwpafcwqyYS1sOySu1MENDse.jpg",
    birthday: "1969-11-04",
    birthplace: "Uvalde, Texas, USA",
    department: "Acting",
    credits: [
      {
        mediaKey: "Movie:157336",
        externalId: "157336",
        mediaType: "Movie",
        title: "Interstellar",
        posterUrl: "https://image.tmdb.org/t/p/w500/gEU2QniE6E77NI6lCU6MxlNBvIx.jpg",
        releaseYear: "2014",
        popularity: 99,
        role: "Joseph Cooper",
      },
      {
        mediaKey: "Game:326243",
        externalId: "326243",
        mediaType: "Game",
        title: "Elden Ring",
        posterUrl: "https://media.rawg.io/media/games/b29/b294fdd866dcdb643e7bab370a55ce85.jpg",
        releaseYear: "2022",
        popularity: 90,
        role: "Guest Narrator Tribute",
      },
    ],
  },
  "person:6193": {
    personId: "person:6193",
    name: "Leonardo DiCaprio",
    biography:
      "Academy Award-winning actor and film producer known for Inception, The Departed, The Revenant, and collaborations with Martin Scorsese and Christopher Nolan.",
    photoUrl: "https://image.tmdb.org/t/p/w185/wo2hJpn04vbtmh0B9utCFdsQhxM.jpg",
    birthday: "1974-11-11",
    birthplace: "Los Angeles, California, USA",
    department: "Acting",
    credits: [
      {
        mediaKey: "Movie:27205",
        externalId: "27205",
        mediaType: "Movie",
        title: "Inception",
        posterUrl: "https://image.tmdb.org/t/p/w500/oYuLEt3zVCKq57qu2F8dT7NIa6f.jpg",
        releaseYear: "2010",
        popularity: 98,
        role: "Dom Cobb",
      },
    ],
  },
  "person:tvmaze-17419": {
    personId: "person:tvmaze-17419",
    name: "Bryan Cranston",
    biography:
      "Emmy and Tony Award-winning American actor famous for portraying Walter White in Breaking Bad and Hal in Malcolm in the Middle, plus voice roles in animated films and games.",
    photoUrl: "https://static.tvmaze.com/uploads/images/medium_portrait/195/488839.jpg",
    birthday: "1956-03-07",
    birthplace: "Hollywood, California, USA",
    department: "Acting",
    credits: [
      {
        mediaKey: "TV-Show:169",
        externalId: "169",
        mediaType: "TV-Show",
        title: "Breaking Bad",
        posterUrl: "https://static.tvmaze.com/uploads/images/original_untouched/501/1253519.jpg",
        releaseYear: "2008",
        popularity: 99,
        role: "Walter White",
      },
    ],
  },
  "person:jikan-17215": {
    personId: "person:jikan-17215",
    name: "Atsumi Tanezaki",
    biography:
      "Japanese voice actress acclaimed for voicing Frieren in Frieren: Beyond Journey's End, Anya Forger in Spy x Family, and Chise Hatori in The Ancient Magus' Bride.",
    photoUrl: "https://cdn.myanimelist.net/images/voiceactors/3/77190.jpg",
    birthday: "1990-09-27",
    birthplace: "Oita Prefecture, Japan",
    department: "Voice Acting",
    credits: [
      {
        mediaKey: "Anime:52991",
        externalId: "52991",
        mediaType: "Anime",
        title: "Frieren: Beyond Journey's End",
        posterUrl: "https://cdn.myanimelist.net/images/anime/1015/138006l.jpg",
        releaseYear: "2023",
        popularity: 98,
        role: "Frieren (Voice)",
      },
    ],
  },
};
