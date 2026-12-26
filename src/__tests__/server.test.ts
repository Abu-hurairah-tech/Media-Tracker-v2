// @vitest-environment node
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../../server/app.js";

describe("Express Backend API — Global Catalog vs. Personal Vault & Lightweight Cache", () => {
  let tmpDir: string;
  let dbFilePath: string;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "mediavault-test-"));
    dbFilePath = path.join(tmpDir, "test-db.json");
    // Mock global fetch so unit tests are deterministic & instant
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: string | URL | Request) => {
        const url = String(input);
        if (url.includes("itunes.apple.com/us/rss/topmovies")) {
          return new Response(
            JSON.stringify({
              feed: {
                entry: [
                  {
                    id: { attributes: { "im:id": "999001" } },
                    "im:name": { label: "Global Test Movie" },
                    summary: { label: "A global movie from iTunes RSS." },
                    "im:image": [
                      { label: "https://example.com/100x100bb.jpg" },
                      { label: "https://example.com/200x200bb.jpg" },
                    ],
                    category: { attributes: { label: "Sci-Fi" } },
                    "im:releaseDate": { label: "2025-05-01T00:00:00Z" },
                  },
                ],
              },
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          );
        }
        if (url.includes("api.tvmaze.com/shows?page=")) {
          return new Response(
            JSON.stringify([
              {
                id: 888001,
                name: "Global Test Series",
                weight: 99,
                rating: { average: 9.1 },
                genres: ["Drama", "Thriller"],
                premiered: "2024-03-10",
                summary: "<p>Global TV series.</p>",
                image: { original: "https://example.com/tv.jpg" },
              },
            ]),
            { status: 200, headers: { "Content-Type": "application/json" } },
          );
        }
        if (url.includes("api.jikan.moe/v4/top/anime") || url.includes("api.jikan.moe/v4/anime")) {
          return new Response(
            JSON.stringify({
              data: [
                {
                  mal_id: 777001,
                  title: "Global Test Anime",
                  title_english: "Global Test Anime",
                  synopsis: "Global anime synopsis.",
                  year: 2025,
                  episodes: 24,
                  score: 8.9,
                  genres: [{ name: "Action" }],
                  images: { jpg: { large_image_url: "https://example.com/anime.jpg" } },
                  trailer: { youtube_id: "abc123yt" },
                },
              ],
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          );
        }
        if (url.includes("cheapshark.com/api/1.0/deals")) {
          return new Response(
            JSON.stringify([
              {
                steamAppID: "666001",
                title: "Global Test Game",
                metacriticScore: "94",
                releaseDate: 1735689600,
              },
            ]),
            { status: 200, headers: { "Content-Type": "application/json" } },
          );
        }
        return new Response(JSON.stringify({}), { status: 404 });
      }),
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("GET /api/health reports ok and lightweight cache count", async () => {
    const { app } = createApp({ dbFilePath });
    const res = await request(app).get("/api/health");
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    expect(typeof res.body.lightweightMediaCacheCount).toBe("number");
  });

  it("global catalog endpoints return live shelves and write ZERO rows to mediaCache", async () => {
    const { app, store } = createApp({ dbFilePath });
    const beforeCount = store.getMediaCacheCount();

    const discoverRes = await request(app).get("/api/catalog/discover");
    expect(discoverRes.status).toBe(200);
    expect(discoverRes.body.trending.length).toBeGreaterThan(0);
    expect(discoverRes.body.topRatedMovies.length).toBeGreaterThan(0);
    expect(discoverRes.body.popularTv.length).toBeGreaterThan(0);
    expect(discoverRes.body.topGames.length).toBeGreaterThan(0);
    expect(discoverRes.body.popularAnime.length).toBeGreaterThan(0);

    const browseRes = await request(app).get(
      "/api/catalog/browse?category=Anime&genre=Action&page=1",
    );
    expect(browseRes.status).toBe(200);
    expect(browseRes.body.items.length).toBeGreaterThan(0);

    const searchRes = await request(app).get(
      "/api/catalog/search?q=Global&type=All",
    );
    expect(searchRes.status).toBe(200);

    // Crucial Database Efficiency assertion: zero catalog duplication into DB
    expect(store.getMediaCacheCount()).toBe(beforeCount);
  });

  it("persists strictly lightweight metadata on user interactions, isolates personal imports from global catalog, and returns friends overlay", async () => {
    const { app, store } = createApp({ dbFilePath });

    // Sign up user 1 and user 2
    const signupA = await request(app).post("/api/auth/signup").send({
      email: "alice@example.com",
      password: "password123",
      username: "alice_vault",
      displayName: "Alice",
    });
    expect(signupA.status).toBe(201);
    const tokenA = signupA.body.token as string;
    const userA = signupA.body.user;

    const signupB = await request(app).post("/api/auth/signup").send({
      email: "bob@example.com",
      password: "password123",
      username: "bob_critic",
      displayName: "Bob",
    });
    expect(signupB.status).toBe(201);
    const tokenB = signupB.body.token as string;

    // Alice logs a movie with heavy extra fields — backend must strip heavy fields from mediaCache
    const logRes = await request(app)
      .post("/api/library")
      .set("Authorization", `Bearer ${tokenA}`)
      .send({
        mediaKey: "Movie:itunes-555111",
        title: "Light Cache Film",
        mediaType: "Movie",
        status: "Completed",
        liked: true,
        rating: 4.5,
        imgUrl: "https://example.com/poster-555.jpg",
        releaseYear: "2025",
        genres: ["Sci-Fi"],
        overview: "Should NOT be duplicated in mediaCache",
        backdropUrl: "https://example.com/heavy-backdrop.jpg",
        castCrew: [{ personId: "p1", name: "Star", role: "Lead", photoUrl: "" }],
        similarKeys: ["Movie:157336"],
      });
    expect(logRes.status).toBe(200);

    const cachedRef = store.getMediaCacheEntry(
      "Movie:itunes-555111",
    ) as unknown as Record<string, unknown>;
    expect(cachedRef).toBeTruthy();
    expect(Object.keys(cachedRef).sort()).toEqual([
      "externalId",
      "mediaKey",
      "mediaType",
      "posterUrl",
      "releaseYear",
      "title",
    ]);
    expect(cachedRef.overview).toBeUndefined();
    expect(cachedRef.backdropUrl).toBeUndefined();
    expect(cachedRef.castCrew).toBeUndefined();
    expect(cachedRef.similarKeys).toBeUndefined();

    // Alice bulk-imports a private backup item
    const importRes = await request(app)
      .post("/api/library/bulk-import")
      .set("Authorization", `Bearer ${tokenA}`)
      .send({
        rows: [
          {
            mediaKey: "Movie:legacy-private-tape",
            externalId: "legacy-private-tape",
            title: "My Private Imported Tape",
            mediaType: "Movie",
            status: "Completed",
            rating: 5.0,
            dateAdded: "01/06/2026",
            statusDate: "02/06/2026",
            imgUrl: "",
            releaseYear: "1999",
            genres: ["Drama"],
          },
        ],
      });
    expect(importRes.status).toBe(200);

    // Personal imported item stays inside Alice's library
    const aliceLib = await request(app).get(`/api/library/${userA.id}`);
    expect(aliceLib.body.entries.some((e: { title: string }) => e.title === "My Private Imported Tape")).toBe(true);

    // Global Discover & Browse must NOT include Alice's personal imported item
    const discover = await request(app).get("/api/catalog/discover");
    const allDiscoverTitles = [
      ...discover.body.trending,
      ...discover.body.topRatedMovies,
      ...discover.body.popularTv,
      ...discover.body.topGames,
      ...discover.body.popularAnime,
    ].map((m: { title: string }) => m.title);
    expect(allDiscoverTitles).not.toContain("My Private Imported Tape");

    // Bob views media activity overlay for Light Cache Film and sees Alice's public rating
    const overlay = await request(app)
      .get(`/api/media-activity/${encodeURIComponent("Movie:itunes-555111")}`)
      .set("Authorization", `Bearer ${tokenB}`);
    expect(overlay.status).toBe(200);
    expect(overlay.body.activity).toHaveLength(1);
    expect(overlay.body.activity[0].user.username).toBe("alice_vault");
    expect(overlay.body.activity[0].rating).toBe(4.5);
    expect(overlay.body.activity[0].liked).toBe(true);
  });
});
