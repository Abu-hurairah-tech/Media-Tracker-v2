import cors from "cors";
import express, { type Request, type Response } from "express";
import fs from "node:fs";
import path from "node:path";
import { hasOmdb, hasRawg, hasSupabase, hasTmdb } from "./config.js";
import {
  browseCatalog,
  getDiscoveryShelves,
  getMediaDetails,
  getPersonDetails,
  searchCatalog,
  searchPeople,
} from "./services/catalogService.js";
import { StoreService } from "./services/storeService.js";
import type { MediaType, PrivacyLevel, ReactionEmoji } from "../src/types/models.js";

function normalizeMediaType(raw: string): MediaType {
  const val = raw.trim().toLowerCase();
  if (val === "tv-show" || val === "tv" || val === "series") return "TV-Show";
  if (val === "anime") return "Anime";
  if (val === "game" || val === "games") return "Game";
  return "Movie";
}

function getAuthUserId(req: Request, store: StoreService): string | null {
  const header = req.headers.authorization || "";
  if (header.startsWith("Bearer ")) {
    const token = header.slice(7).trim();
    return store.verifyToken(token);
  }
  return null;
}

export interface CreateAppOptions {
  dbFilePath?: string;
}

export function createApp(options: CreateAppOptions = {}) {
  const app = express();
  const store = new StoreService(options.dbFilePath);

  app.use(cors());
  app.use(express.json({ limit: "8mb" }));

  // Health & architecture diagnostics
  app.get("/api/health", (_req, res) => {
    res.json({
      ok: true,
      mode: hasSupabase ? "supabase-cloud" : "server-store",
      lightweightMediaCacheCount: store.getMediaCacheCount(),
      catalogSources: {
        tmdbKeyConfigured: hasTmdb,
        rawgKeyConfigured: hasRawg,
        omdbKeyConfigured: hasOmdb,
        keylessLiveFallbacks: ["Jikan v4", "AniList GraphQL", "TVmaze", "iTunes", "Steam/CheapShark"],
      },
    });
  });

  // Server-Sent Events (SSE) for real-time updates
  app.get("/api/events/stream", (req: Request, res: Response) => {
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders?.();
    res.write(`data: ${JSON.stringify({ type: "connected", ts: Date.now() })}\n\n`);

    const unsubscribe = store.onChange(() => {
      res.write(`data: ${JSON.stringify({ type: "update", ts: Date.now() })}\n\n`);
    });
    const heartbeat = setInterval(() => {
      res.write(": ping\n\n");
    }, 25000);

    req.on("close", () => {
      clearInterval(heartbeat);
      unsubscribe();
    });
  });

  // =========================================================================
  // GLOBAL CATALOG ROUTES (Live external APIs — ZERO writes to database!)
  // =========================================================================
  app.get("/api/catalog/discover", async (_req, res) => {
    try {
      const shelves = await getDiscoveryShelves();
      res.json(shelves);
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : "Failed to load global catalog.",
      });
    }
  });

  app.get("/api/catalog/browse", async (req, res) => {
    try {
      const rawCat = String(req.query.category || "All");
      const category: MediaType | "All" =
        rawCat === "All" ? "All" : normalizeMediaType(rawCat);
      const genre = String(req.query.genre || "All");
      const page = Number(req.query.page || 1);
      const items = await browseCatalog({ category, genre, page });
      res.json({ items, page, category, genre });
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : "Failed to browse global catalog.",
      });
    }
  });

  app.get("/api/catalog/search", async (req, res) => {
    try {
      const q = String(req.query.q || "");
      const rawType = String(req.query.type || "All");
      const filterType: MediaType | "All" =
        rawType === "All" ? "All" : normalizeMediaType(rawType);
      const items = await searchCatalog(q, filterType);
      res.json({ items });
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : "Search failed.",
      });
    }
  });

  app.get("/api/catalog/people/search", async (req, res) => {
    try {
      const q = String(req.query.q || "");
      const people = await searchPeople(q);
      res.json({ people });
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : "People search failed.",
      });
    }
  });

  app.get("/api/catalog/media/:mediaType/:externalId", async (req, res) => {
    try {
      const mediaType = normalizeMediaType(decodeURIComponent(req.params.mediaType));
      const externalId = decodeURIComponent(req.params.externalId);
      const titleHint = req.query.title ? String(req.query.title) : undefined;
      const item = await getMediaDetails(mediaType, externalId, titleHint);
      if (!item) {
        res.status(404).json({ error: "Media title not found." });
        return;
      }
      res.json({ item });
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : "Failed to fetch media details.",
      });
    }
  });

  app.get("/api/catalog/person/:personId", async (req, res) => {
    try {
      const personId = decodeURIComponent(req.params.personId);
      const person = await getPersonDetails(personId);
      if (!person) {
        res.status(404).json({ error: "Person not found." });
        return;
      }
      res.json({ person });
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : "Failed to fetch person details.",
      });
    }
  });

  // =========================================================================
  // AUTH & PROFILES
  // =========================================================================
  app.get("/api/auth/me", (req, res) => {
    const uid = getAuthUserId(req, store);
    if (!uid) {
      res.json({ user: null });
      return;
    }
    res.json({ user: store.getProfileById(uid) });
  });

  app.post("/api/auth/signup", (req, res) => {
    try {
      const result = store.signUp(req.body || {});
      res.status(201).json(result);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : "Signup failed." });
    }
  });

  app.post("/api/auth/signin", (req, res) => {
    try {
      const { emailOrUsername, password } = req.body || {};
      const result = store.signIn(String(emailOrUsername || ""), String(password || ""));
      res.json(result);
    } catch (err) {
      res.status(401).json({ error: err instanceof Error ? err.message : "Sign in failed." });
    }
  });

  app.post("/api/auth/demo", (req, res) => {
    const result = store.signInDemo(req.body?.userId);
    res.json(result);
  });

  app.post("/api/auth/reset", (req, res) => {
    const email = String(req.body?.email || "").trim().toLowerCase();
    const exists = store
      .listProfiles()
      .some((u) => (u.email || "").toLowerCase() === email);
    if (!exists) {
      res.status(404).json({ error: "No account matches that email." });
      return;
    }
    res.json({ ok: true });
  });

  app.get("/api/profiles", (req, res) => {
    const q = req.query.q ? String(req.query.q) : undefined;
    res.json({ profiles: store.listProfiles(q) });
  });

  app.get("/api/profiles/:username", (req, res) => {
    const profile = store.getProfileByUsername(req.params.username);
    if (!profile) {
      res.status(404).json({ error: "Profile not found." });
      return;
    }
    res.json({ profile });
  });

  app.patch("/api/profiles/:userId", (req, res) => {
    const uid = getAuthUserId(req, store);
    if (!uid || uid !== req.params.userId) {
      res.status(403).json({ error: "Forbidden" });
      return;
    }
    try {
      const updated = store.updateProfile(uid, {
        displayName: req.body?.displayName,
        username: req.body?.username,
        bio: req.body?.bio,
        avatarUrl: req.body?.avatarUrl,
        privacyLevel: req.body?.privacyLevel as PrivacyLevel | undefined,
        favoriteFour: req.body?.favoriteFour,
      });
      res.json({ profile: updated });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : "Update failed." });
    }
  });

  // Lightweight media cache endpoint (ONLY 6 fields persisted)
  app.post("/api/media-cache", (req, res) => {
    const items = Array.isArray(req.body?.items) ? req.body.items : [];
    store.cacheLightweightMedia(items);
    res.json({ ok: true, count: store.getMediaCacheCount() });
  });

  app.get("/api/media-cache/:mediaKey", (req, res) => {
    const ref = store.getMediaCacheEntry(decodeURIComponent(req.params.mediaKey));
    if (!ref) {
      res.status(404).json({ error: "Not cached." });
      return;
    }
    res.json({ ref });
  });

  // Friends' personal status/ratings overlay for a media title
  app.get("/api/media-activity/:mediaKey", (req, res) => {
    const viewerId = getAuthUserId(req, store);
    const mediaKey = decodeURIComponent(req.params.mediaKey);
    res.json({ activity: store.getFriendsMediaActivity(mediaKey, viewerId) });
  });

  // =========================================================================
  // PERSONAL LIBRARY (Strictly user-scoped)
  // =========================================================================
  app.get("/api/library/:userId", (req, res) => {
    res.json({ entries: store.getUserLibrary(req.params.userId) });
  });

  app.post("/api/library", (req, res) => {
    const uid = getAuthUserId(req, store);
    if (!uid) {
      res.status(401).json({ error: "Authentication required." });
      return;
    }
    const entry = store.upsertLibraryEntry(uid, req.body);
    res.json({ entry });
  });

  app.post("/api/library/bulk-import", (req, res) => {
    const uid = getAuthUserId(req, store);
    if (!uid) {
      res.status(401).json({ error: "Authentication required." });
      return;
    }
    const rows = Array.isArray(req.body?.rows) ? req.body.rows : [];
    store.bulkImportLibraryEntries(uid, rows);
    res.json({ ok: true, imported: rows.length });
  });

  app.delete("/api/library/:entryId", (req, res) => {
    const uid = getAuthUserId(req, store);
    if (!uid) {
      res.status(401).json({ error: "Authentication required." });
      return;
    }
    store.deleteLibraryEntry(uid, req.params.entryId);
    res.json({ ok: true });
  });

  // =========================================================================
  // DIARY REVIEWS
  // =========================================================================
  app.get("/api/reviews/user/:userId", (req, res) => {
    res.json({ reviews: store.getReviewsForUser(req.params.userId) });
  });

  app.get("/api/reviews/media/:mediaKey", (req, res) => {
    res.json({
      reviews: store.getReviewsForMedia(decodeURIComponent(req.params.mediaKey)),
    });
  });

  app.post("/api/reviews", (req, res) => {
    const uid = getAuthUserId(req, store);
    if (!uid) {
      res.status(401).json({ error: "Authentication required." });
      return;
    }
    const review = store.addDiaryReview(uid, req.body);
    res.status(201).json({ review });
  });

  app.delete("/api/reviews/:reviewId", (req, res) => {
    const uid = getAuthUserId(req, store);
    if (!uid) {
      res.status(401).json({ error: "Authentication required." });
      return;
    }
    store.deleteDiaryReview(uid, req.params.reviewId);
    res.json({ ok: true });
  });

  // =========================================================================
  // LISTS
  // =========================================================================
  app.get("/api/lists", (_req, res) => {
    res.json({ lists: store.getLists() });
  });

  app.get("/api/lists/:listId/items", (req, res) => {
    res.json({ items: store.getListItems(req.params.listId) });
  });

  app.post("/api/lists", (req, res) => {
    const uid = getAuthUserId(req, store);
    if (!uid) {
      res.status(401).json({ error: "Authentication required." });
      return;
    }
    const list = store.createList(uid, req.body);
    res.status(201).json({ list });
  });

  app.delete("/api/lists/:listId", (req, res) => {
    const uid = getAuthUserId(req, store);
    if (!uid) {
      res.status(401).json({ error: "Authentication required." });
      return;
    }
    store.deleteList(uid, req.params.listId);
    res.json({ ok: true });
  });

  app.post("/api/lists/:listId/clone", (req, res) => {
    const uid = getAuthUserId(req, store);
    if (!uid) {
      res.status(401).json({ error: "Authentication required." });
      return;
    }
    try {
      const list = store.cloneList(req.params.listId, uid);
      res.status(201).json({ list });
    } catch (err) {
      res.status(404).json({ error: err instanceof Error ? err.message : "Clone failed." });
    }
  });

  app.post("/api/lists/:listId/items", (req, res) => {
    const uid = getAuthUserId(req, store);
    if (!uid) {
      res.status(401).json({ error: "Authentication required." });
      return;
    }
    store.addItemToList(req.params.listId, req.body.media, uid, req.body.note || "");
    res.status(201).json({ ok: true });
  });

  app.delete("/api/lists/items/:itemId", (req, res) => {
    const uid = getAuthUserId(req, store);
    if (!uid) {
      res.status(401).json({ error: "Authentication required." });
      return;
    }
    store.removeItemFromList(req.params.itemId);
    res.json({ ok: true });
  });

  app.post("/api/lists/items/:itemId/upvote", (req, res) => {
    const uid = getAuthUserId(req, store);
    if (!uid) {
      res.status(401).json({ error: "Authentication required." });
      return;
    }
    store.toggleListItemUpvote(req.params.itemId, uid);
    res.json({ ok: true });
  });

  // =========================================================================
  // FRIENDS, FEED, RECS, POLLS, NOTIFICATIONS
  // =========================================================================
  app.get("/api/friends/:userId", (req, res) => {
    res.json({ friendships: store.getFriendshipsForUser(req.params.userId) });
  });

  app.post("/api/friends/request", (req, res) => {
    const uid = getAuthUserId(req, store);
    if (!uid) {
      res.status(401).json({ error: "Authentication required." });
      return;
    }
    store.sendFriendRequest(uid, String(req.body?.addresseeId || ""));
    res.status(201).json({ ok: true });
  });

  app.post("/api/friends/:friendshipId/respond", (req, res) => {
    const uid = getAuthUserId(req, store);
    if (!uid) {
      res.status(401).json({ error: "Authentication required." });
      return;
    }
    const status = req.body?.status === "accepted" ? "accepted" : "declined";
    store.respondFriendRequest(req.params.friendshipId, status, uid);
    res.json({ ok: true });
  });

  app.get("/api/feed", (req, res) => {
    const viewerId = getAuthUserId(req, store);
    res.json(store.getActivityFeed(viewerId));
  });

  app.post("/api/feed/:eventId/react", (req, res) => {
    const uid = getAuthUserId(req, store);
    if (!uid) {
      res.status(401).json({ error: "Authentication required." });
      return;
    }
    store.toggleReaction(req.params.eventId, uid, req.body?.emoji as ReactionEmoji);
    res.json({ ok: true });
  });

  app.post("/api/feed/:eventId/comments", (req, res) => {
    const uid = getAuthUserId(req, store);
    if (!uid) {
      res.status(401).json({ error: "Authentication required." });
      return;
    }
    store.addActivityComment({
      eventId: req.params.eventId,
      userId: uid,
      parentCommentId: req.body?.parentCommentId || null,
      body: String(req.body?.body || ""),
      hasSpoilers: Boolean(req.body?.hasSpoilers),
    });
    res.status(201).json({ ok: true });
  });

  app.get("/api/recommendations/:userId", (req, res) => {
    res.json({ recommendations: store.getRecommendationsForUser(req.params.userId) });
  });

  app.post("/api/recommendations", (req, res) => {
    const uid = getAuthUserId(req, store);
    if (!uid) {
      res.status(401).json({ error: "Authentication required." });
      return;
    }
    store.sendRecommendation({
      senderId: uid,
      recipientIds: Array.isArray(req.body?.recipientIds) ? req.body.recipientIds : [],
      media: req.body.media,
      note: String(req.body?.note || ""),
    });
    res.status(201).json({ ok: true });
  });

  app.post("/api/recommendations/:recId/respond", (req, res) => {
    const uid = getAuthUserId(req, store);
    if (!uid) {
      res.status(401).json({ error: "Authentication required." });
      return;
    }
    store.respondRecommendation(
      req.params.recId,
      req.body?.status,
      String(req.body?.replyText || ""),
      uid,
    );
    res.json({ ok: true });
  });

  app.get("/api/polls", (_req, res) => {
    res.json({ polls: store.getWatchPolls() });
  });

  app.post("/api/polls", (req, res) => {
    const uid = getAuthUserId(req, store);
    if (!uid) {
      res.status(401).json({ error: "Authentication required." });
      return;
    }
    const poll = store.createWatchPoll({
      creatorId: uid,
      title: String(req.body?.title || "Watch Night Poll"),
      participantIds: Array.isArray(req.body?.participantIds) ? req.body.participantIds : [],
      options: Array.isArray(req.body?.options) ? req.body.options : [],
    });
    res.status(201).json({ poll });
  });

  app.post("/api/polls/:pollId/vote", (req, res) => {
    const uid = getAuthUserId(req, store);
    if (!uid) {
      res.status(401).json({ error: "Authentication required." });
      return;
    }
    store.voteWatchPoll(req.params.pollId, uid, String(req.body?.optionMediaKey || ""));
    res.json({ ok: true });
  });

  app.get("/api/notifications/:userId", (req, res) => {
    const uid = getAuthUserId(req, store);
    if (!uid || uid !== req.params.userId) {
      res.json({ notifications: [] });
      return;
    }
    res.json({ notifications: store.getNotifications(uid) });
  });

  app.post("/api/notifications/read-all", (req, res) => {
    const uid = getAuthUserId(req, store);
    if (!uid) {
      res.status(401).json({ error: "Authentication required." });
      return;
    }
    store.markAllNotificationsRead(uid);
    res.json({ ok: true });
  });

  app.post("/api/notifications/:notifId/read", (req, res) => {
    const uid = getAuthUserId(req, store);
    if (!uid) {
      res.status(401).json({ error: "Authentication required." });
      return;
    }
    store.markNotificationRead(req.params.notifId);
    res.json({ ok: true });
  });

  // Serve built SPA in production
  const distDir = path.resolve(process.cwd(), "dist");
  const indexHtml = path.join(distDir, "index.html");
  if (fs.existsSync(indexHtml)) {
    app.use(express.static(distDir));
    app.get("*", (req, res, next) => {
      if (req.path.startsWith("/api/")) {
        next();
        return;
      }
      res.sendFile(indexHtml);
    });
  }

  return { app, store };
}
