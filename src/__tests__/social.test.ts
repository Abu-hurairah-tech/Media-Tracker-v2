import { describe, expect, it } from "vitest";
import { CURATED_CATALOG } from "../data/curatedCatalog";
import type { LibraryEntry, WatchPoll } from "../types/models";
import {
  buildRoulettePool,
  calculateTasteMatch,
  pickRouletteCandidate,
  tallyPollVotes,
} from "../utils/tasteMatch";

function makeEntry(overrides: Partial<LibraryEntry>): LibraryEntry {
  return {
    id: "e1",
    userId: "u1",
    mediaKey: "Movie:157336",
    title: "Interstellar",
    mediaType: "Movie",
    status: "Completed",
    liked: true,
    rating: 5.0,
    dateAdded: "01/12/2026",
    statusDate: "01/12/2026",
    imgUrl: "",
    genres: ["Sci-Fi", "Drama"],
    updatedAt: "2026-12-01T00:00:00Z",
    ...overrides,
  };
}

describe("Taste Match, Roulette & Watch Poll Logic", () => {
  it("calculates Taste Compatibility %, Both Love, Biggest Disagreements, and Shared Watchlist", () => {
    const viewerLib: LibraryEntry[] = [
      makeEntry({ mediaKey: "Movie:157336", title: "Interstellar", rating: 5.0 }),
      makeEntry({
        id: "e2",
        mediaKey: "Game:41494",
        title: "Cyberpunk 2077",
        mediaType: "Game",
        rating: 4.5,
        genres: ["RPG", "Sci-Fi"],
      }),
      makeEntry({
        id: "e3",
        mediaKey: "Movie:438631",
        title: "Dune: Part Two",
        status: "Plan to Watch",
        rating: null,
        liked: false,
      }),
    ];

    const friendLib: LibraryEntry[] = [
      makeEntry({ userId: "u2", mediaKey: "Movie:157336", title: "Interstellar", rating: 4.5 }),
      makeEntry({
        id: "f2",
        userId: "u2",
        mediaKey: "Game:41494",
        title: "Cyberpunk 2077",
        mediaType: "Game",
        rating: 2.0,
        genres: ["RPG", "Sci-Fi"],
      }),
      makeEntry({
        id: "f3",
        userId: "u2",
        mediaKey: "Movie:438631",
        title: "Dune: Part Two",
        status: "Plan to Watch",
        rating: null,
        liked: false,
      }),
    ];

    const res = calculateTasteMatch(viewerLib, friendLib);
    expect(res.sharedCount).toBe(3);
    expect(res.bothLove).toHaveLength(1);
    expect(res.bothLove[0].title).toBe("Interstellar");
    expect(res.disagreements).toHaveLength(1);
    expect(res.disagreements[0].title).toBe("Cyberpunk 2077");
    expect(res.sharedWatchlist).toHaveLength(1);
    expect(res.sharedWatchlist[0].title).toBe("Dune: Part Two");
    expect(res.compatibilityPercent).toBeGreaterThan(50);
  });

  it("prioritizes overlapping watchlists in Roulette and tallies 3-Option Poll votes", () => {
    const libA: LibraryEntry[] = [
      makeEntry({
        mediaKey: "Movie:438631",
        title: "Dune: Part Two",
        status: "Plan to Watch",
        rating: null,
      }),
    ];
    const libB: LibraryEntry[] = [
      makeEntry({
        userId: "u2",
        mediaKey: "Movie:438631",
        title: "Dune: Part Two",
        status: "Plan to Watch",
        rating: null,
      }),
    ];

    const pool = buildRoulettePool({
      libraries: [libA, libB],
      catalog: CURATED_CATALOG,
      mediaTypeFilter: "All",
      genreFilter: "All",
    });
    expect(pool).toHaveLength(1);
    expect(pickRouletteCandidate(pool, () => 0)?.mediaKey).toBe("Movie:438631");

    const poll: WatchPoll = {
      id: "poll-1",
      creatorId: "u1",
      title: "Watch Night",
      participantIds: ["u1", "u2", "u3"],
      options: [
        { mediaKey: "Movie:157336", title: "Interstellar", mediaType: "Movie", posterUrl: "" },
        { mediaKey: "Movie:27205", title: "Inception", mediaType: "Movie", posterUrl: "" },
        { mediaKey: "Anime:33", title: "Berserk", mediaType: "Anime", posterUrl: "" },
      ],
      votes: {
        u1: "Movie:157336",
        u2: "Movie:157336",
        u3: "Anime:33",
      },
      createdAt: "2026-12-18T00:00:00Z",
    };

    const tally = tallyPollVotes(poll);
    expect(tally[0].count).toBe(2);
    expect(tally[0].percent).toBe(67);
    expect(tally[2].count).toBe(1);
  });
});
