import { beforeEach, describe, expect, it } from "vitest";
import { CURATED_CATALOG } from "../data/curatedCatalog";
import { backend } from "../services/backend";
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

describe("Diary Reviews & Custom Lists Backend Operations", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("deleteDiaryReview deletes only the targeted review", async () => {
    const user = await backend.signUp({
      email: "reviewer@mediavault.local",
      password: "password123",
      username: "rev_tester",
      displayName: "Rev Tester",
    });

    const first = await backend.addDiaryReview(user.id, {
      mediaKey: "Movie:157336",
      mediaTitle: "Interstellar",
      mediaType: "Movie",
      posterUrl: "",
      rating: 5.0,
      reviewText: "Masterpiece.",
      hasSpoilers: false,
      rewatchCount: 1,
      loggedDate: "2026-12-01",
    });
    const second = await backend.addDiaryReview(user.id, {
      mediaKey: "Movie:27205",
      mediaTitle: "Inception",
      mediaType: "Movie",
      posterUrl: "",
      rating: 4.5,
      reviewText: "Wild ending.",
      hasSpoilers: true,
      rewatchCount: 0,
      loggedDate: "2026-12-02",
    });

    await backend.deleteDiaryReview(user.id, first.id);
    const remaining = await backend.getReviewsForUser(user.id);
    expect(remaining).toHaveLength(1);
    expect(remaining[0].id).toBe(second.id);
  });

  it("cloneList copies items with clonedFromId and deleteList removes the list and its items", async () => {
    const owner = await backend.signUp({
      email: "listowner@mediavault.local",
      password: "password123",
      username: "list_owner",
      displayName: "List Owner",
    });
    const cloner = await backend.signUp({
      email: "listcloner@mediavault.local",
      password: "password123",
      username: "list_cloner",
      displayName: "List Cloner",
    });

    const sourceList = await backend.createList(owner.id, {
      title: "Sci-Fi Essentials",
      description: "Best sci-fi picks.",
      isPublic: true,
      isCollaborative: false,
    });
    await backend.addItemToList(sourceList.id, CURATED_CATALOG[0], owner.id, "Must watch");

    const cloned = await backend.cloneList(sourceList.id, cloner.id);
    expect(cloned.clonedFromId).toBe(sourceList.id);
    expect(cloned.ownerId).toBe(cloner.id);
    const clonedItems = await backend.getListItems(cloned.id);
    expect(clonedItems).toHaveLength(1);
    expect(clonedItems[0].mediaKey).toBe(CURATED_CATALOG[0].mediaKey);

    await backend.deleteList(owner.id, sourceList.id);
    const allLists = await backend.getLists();
    expect(allLists.some((l) => l.id === sourceList.id)).toBe(false);
    expect(await backend.getListItems(sourceList.id)).toHaveLength(0);
    // Cloned list remains intact
    expect(allLists.some((l) => l.id === cloned.id)).toBe(true);
  });
});
