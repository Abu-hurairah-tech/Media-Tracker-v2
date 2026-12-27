import { isSupabaseConfigured, supabase } from "../lib/supabase";
import type {
  ActivityComment,
  ActivityEvent,
  ActivityReaction,
  AppNotification,
  CustomList,
  DiaryReview,
  DirectRecommendation,
  FavoriteSlot,
  FriendMediaActivity,
  Friendship,
  LibraryEntry,
  LightweightMediaRef,
  ListItem,
  MediaItem,
  MediaStatus,
  MediaType,
  PrivacyLevel,
  ReactionEmoji,
  UserProfile,
  WatchPoll,
  WatchPollOption,
} from "../types/models";
import { splitMediaKey, toLightweightMediaRef } from "../types/models";
import {
  createInitialSandboxDb,
  makeAvatarSvg,
  type SandboxDatabase,
} from "./sandboxSeed";

const SANDBOX_DB_KEY = "mediavault_v2_sandbox_db";
const AUTH_TOKEN_KEY = "mediavault_v2_auth_token";
const REALTIME_CHANNEL = "mediavault_v2_realtime";

const listeners = new Set<() => void>();
let bc: BroadcastChannel | null = null;
let serverAvailable: boolean | null = null;
let sharedEventSource: EventSource | null = null;

function ensureSharedEventSource() {
  if (
    sharedEventSource ||
    isSupabaseConfigured ||
    !isBrowserHttp() ||
    typeof EventSource === "undefined" ||
    serverAvailable === false
  ) {
    return;
  }
  try {
    const es = new EventSource("/api/events/stream");
    es.onmessage = (evt) => {
      if (evt.data && evt.data.includes('"update"')) {
        listeners.forEach((fn) => fn());
      }
    };
    es.onerror = () => {
      es.close();
      if (sharedEventSource === es) sharedEventSource = null;
    };
    sharedEventSource = es;
  } catch {
    sharedEventSource = null;
  }
}

if (typeof window !== "undefined" && "BroadcastChannel" in window) {
  try {
    bc = new BroadcastChannel(REALTIME_CHANNEL);
    bc.onmessage = () => {
      listeners.forEach((fn) => fn());
    };
  } catch {
    bc = null;
  }
}

function getAuthToken(): string | null {
  try {
    return localStorage.getItem(AUTH_TOKEN_KEY);
  } catch {
    return null;
  }
}

function setAuthToken(token: string | null): void {
  try {
    if (token) localStorage.setItem(AUTH_TOKEN_KEY, token);
    else localStorage.removeItem(AUTH_TOKEN_KEY);
  } catch {
    // ignore
  }
}

function isBrowserHttp(): boolean {
  return typeof window !== "undefined" && /^https?:$/i.test(window.location.protocol);
}

async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
): Promise<{ ok: true; data: T } | { ok: false; unreachable: boolean; error: string }> {
  if (isSupabaseConfigured || !isBrowserHttp() || serverAvailable === false) {
    return { ok: false, unreachable: true, error: "Server mode unavailable" };
  }
  const token = getAuthToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(path, { ...options, headers, signal: controller.signal });
    const contentType = res.headers.get("content-type") || "";
    if (!contentType.includes("application/json")) {
      serverAvailable = false;
      return { ok: false, unreachable: true, error: "Non-JSON response from /api" };
    }
    serverAvailable = true;
    const body = (await res.json()) as T & { error?: string };
    if (!res.ok) {
      return {
        ok: false,
        unreachable: false,
        error: body.error || `Request failed (${res.status})`,
      };
    }
    return { ok: true, data: body };
  } catch {
    serverAvailable = false;
    return { ok: false, unreachable: true, error: "Network error reaching /api" };
  } finally {
    window.clearTimeout(timer);
  }
}

export function subscribeRealtime(callback: () => void): () => void {
  listeners.add(callback);

  if (isSupabaseConfigured && supabase) {
    const channel = supabase
      .channel("mediavault-realtime")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "activity_events" },
        () => callback(),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "activity_reactions" },
        () => callback(),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "activity_comments" },
        () => callback(),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "recommendations" },
        () => callback(),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "friendships" },
        () => callback(),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "notifications" },
        () => callback(),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "watch_poll_votes" },
        () => callback(),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "list_item_votes" },
        () => callback(),
      )
      .subscribe();

    return () => {
      listeners.delete(callback);
      void supabase?.removeChannel(channel);
    };
  }

  ensureSharedEventSource();

  return () => {
    listeners.delete(callback);
  };
}

function emitRealtime() {
  listeners.forEach((fn) => fn());
  try {
    bc?.postMessage({ ts: Date.now() });
  } catch {
    // ignore
  }
}

function loadSandboxDb(): SandboxDatabase {
  try {
    const raw = localStorage.getItem(SANDBOX_DB_KEY);
    if (raw) {
      return JSON.parse(raw) as SandboxDatabase;
    }
  } catch {
    // fall through
  }
  const initial = createInitialSandboxDb();
  saveSandboxDb(initial);
  return initial;
}

function saveSandboxDb(db: SandboxDatabase) {
  try {
    localStorage.setItem(SANDBOX_DB_KEY, JSON.stringify(db));
  } catch {
    // ignore quota errors
  }
  emitRealtime();
}

function newId(prefix: string): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

export function formatTodayDDMMYYYY(): string {
  const today = new Date();
  const dd = String(today.getDate()).padStart(2, "0");
  const mm = String(today.getMonth() + 1).padStart(2, "0");
  const yyyy = today.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

export function formatISODateToday(): string {
  return new Date().toISOString().slice(0, 10);
}

function sanitizeUsername(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/^@/, "")
    .replace(/[^a-z0-9_]/g, "");
}

function seedNewUserSocialConnections(
  db: SandboxDatabase,
  newUserId: string,
  displayName: string,
) {
  const now = new Date().toISOString();
  db.friendships.push(
    {
      id: newId("fr"),
      requesterId: "user-anya",
      addresseeId: newUserId,
      status: "accepted",
      createdAt: now,
    },
    {
      id: newId("fr"),
      requesterId: "user-kenji",
      addresseeId: newUserId,
      status: "pending",
      createdAt: now,
    },
  );

  db.recommendations.push({
    id: newId("rec"),
    senderId: "user-anya",
    recipientId: newUserId,
    mediaKey: "Movie:438631",
    mediaTitle: "Dune: Part Two",
    mediaType: "Movie",
    posterUrl: db.mediaCache["Movie:438631"]?.posterUrl || "",
    note: `Welcome ${displayName}! Watch this tonight—insane sound design and scale.`,
    status: "pending",
    replyText: "",
    createdAt: now,
  });

  db.notifications.push(
    {
      id: newId("notif"),
      userId: newUserId,
      actorId: "user-kenji",
      notifType: "friend_request",
      title: "@kenji_cinema sent you a friend request",
      body: "Accept to compare Taste Match % and share watchlists.",
      link: "/friends",
      isRead: false,
      createdAt: now,
    },
    {
      id: newId("notif"),
      userId: newUserId,
      actorId: "user-anya",
      notifType: "recommendation",
      title: "@anya_forger suggested Dune: Part Two",
      body: "Check your Recommendations Inbox to add it to your watchlist.",
      link: "/friends?tab=inbox",
      isRead: false,
      createdAt: now,
    },
  );
}

// =============================================================================
// UNIFIED BACKEND ADAPTER
// Priority: Supabase Cloud -> Express /api Backend -> Local Sandbox Fallback
// Note: media_cache stores STRICTLY lightweight refs (title, poster, year, ID).
// =============================================================================

export const backend = {
  isCloudSupabase: isSupabaseConfigured,

  async getCurrentSessionProfile(): Promise<UserProfile | null> {
    if (isSupabaseConfigured && supabase) {
      const { data } = await supabase.auth.getSession();
      const user = data.session?.user;
      if (!user) return null;
      const { data: prof } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .single();
      if (!prof) return null;
      return mapDbProfile(prof, user.email);
    }

    const res = await apiRequest<{ user: UserProfile | null }>("/api/auth/me");
    if (res.ok) return res.data.user;

    const db = loadSandboxDb();
    if (!db.activeUserId) return null;
    const found = db.users.find((u) => u.id === db.activeUserId);
    if (!found) return null;
    const { password: _pw, ...safe } = found;
    return safe;
  },

  async signUp(params: {
    email: string;
    password: string;
    username: string;
    displayName: string;
  }): Promise<UserProfile> {
    const cleanUsername = sanitizeUsername(params.username);
    if (cleanUsername.length < 3) {
      throw new Error("Username must be at least 3 letters, numbers, or underscores.");
    }

    if (isSupabaseConfigured && supabase) {
      const { data: existing } = await supabase
        .from("profiles")
        .select("id")
        .eq("username", cleanUsername)
        .maybeSingle();
      if (existing) throw new Error(`@${cleanUsername} is already taken.`);

      const { data, error } = await supabase.auth.signUp({
        email: params.email.trim(),
        password: params.password,
        options: {
          data: {
            username: cleanUsername,
            display_name: params.displayName.trim() || cleanUsername,
          },
        },
      });
      if (error) throw new Error(error.message);
      if (!data.user) throw new Error("Signup succeeded—please check your email to confirm.");
      const prof = await this.getCurrentSessionProfile();
      if (prof) return prof;
      return {
        id: data.user.id,
        username: cleanUsername,
        displayName: params.displayName.trim() || cleanUsername,
        email: params.email.trim(),
        avatarUrl: makeAvatarSvg(cleanUsername.slice(0, 2).toUpperCase(), "#ff4757"),
        bio: "",
        privacyLevel: "public",
        favoriteFour: [],
        inviteCode: data.user.id.slice(0, 8).toUpperCase(),
        createdAt: new Date().toISOString(),
      };
    }

    const res = await apiRequest<{ user: UserProfile; token: string }>("/api/auth/signup", {
      method: "POST",
      body: JSON.stringify(params),
    });
    if (res.ok) {
      setAuthToken(res.data.token);
      emitRealtime();
      return res.data.user;
    }
    if (!res.unreachable) throw new Error(res.error);

    const db = loadSandboxDb();
    const emailLower = params.email.trim().toLowerCase();
    if (db.users.some((u) => u.username.toLowerCase() === cleanUsername)) {
      throw new Error(`@${cleanUsername} is already taken.`);
    }
    if (db.users.some((u) => (u.email || "").toLowerCase() === emailLower)) {
      throw new Error("An account with this email already exists.");
    }

    const newUser: UserProfile & { password?: string } = {
      id: newId("user"),
      username: cleanUsername,
      displayName: params.displayName.trim() || cleanUsername,
      email: emailLower,
      password: params.password,
      avatarUrl: makeAvatarSvg(
        (params.displayName.trim() || cleanUsername).slice(0, 2).toUpperCase(),
        "#ff4757",
      ),
      bio: "Tracking cinema, anime, series & games on MediaVault v2.",
      privacyLevel: "public",
      favoriteFour: [],
      inviteCode: Math.random().toString(36).slice(2, 8).toUpperCase(),
      createdAt: new Date().toISOString(),
    };

    db.users.push(newUser);
    db.activeUserId = newUser.id;
    seedNewUserSocialConnections(db, newUser.id, newUser.displayName);
    saveSandboxDb(db);
    const { password: _pw, ...safe } = newUser;
    return safe;
  },

  async signIn(emailOrUsername: string, password: string): Promise<UserProfile> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: emailOrUsername.trim(),
        password,
      });
      if (error) throw new Error(error.message);
      if (!data.user) throw new Error("Unable to sign in.");
      const prof = await this.getCurrentSessionProfile();
      if (!prof) throw new Error("Profile record not found.");
      return prof;
    }

    const res = await apiRequest<{ user: UserProfile; token: string }>("/api/auth/signin", {
      method: "POST",
      body: JSON.stringify({ emailOrUsername, password }),
    });
    if (res.ok) {
      setAuthToken(res.data.token);
      emitRealtime();
      return res.data.user;
    }
    if (!res.unreachable) throw new Error(res.error);

    const db = loadSandboxDb();
    const needle = emailOrUsername.trim().toLowerCase().replace(/^@/, "");
    const found = db.users.find(
      (u) =>
        (u.email || "").toLowerCase() === needle ||
        u.username.toLowerCase() === needle,
    );
    if (!found) {
      throw new Error("Account not found. Try signing up or using a demo account.");
    }
    if (found.password && found.password !== password) {
      throw new Error("Incorrect password.");
    }
    db.activeUserId = found.id;
    saveSandboxDb(db);
    const { password: _pw, ...safe } = found;
    return safe;
  },

  async signInDemo(userId = "user-anya"): Promise<UserProfile> {
    if (isSupabaseConfigured) {
      throw new Error("Demo quick-sign-in is only available in non-cloud mode.");
    }
    const res = await apiRequest<{ user: UserProfile; token: string }>("/api/auth/demo", {
      method: "POST",
      body: JSON.stringify({ userId }),
    });
    if (res.ok) {
      setAuthToken(res.data.token);
      emitRealtime();
      return res.data.user;
    }

    const db = loadSandboxDb();
    const target = db.users.find((u) => u.id === userId) || db.users[0];
    db.activeUserId = target.id;
    saveSandboxDb(db);
    const { password: _pw, ...safe } = target;
    return safe;
  },

  async requestPasswordReset(email: string): Promise<void> {
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim());
      if (error) throw new Error(error.message);
      return;
    }
    const res = await apiRequest<{ ok: boolean }>("/api/auth/reset", {
      method: "POST",
      body: JSON.stringify({ email }),
    });
    if (res.ok) return;
    if (!res.unreachable) throw new Error(res.error);

    const db = loadSandboxDb();
    const found = db.users.find(
      (u) => (u.email || "").toLowerCase() === email.trim().toLowerCase(),
    );
    if (!found) {
      throw new Error("No local account matches that email.");
    }
  },

  async signOut(): Promise<void> {
    if (isSupabaseConfigured && supabase) {
      await supabase.auth.signOut();
      return;
    }
    setAuthToken(null);
    const db = loadSandboxDb();
    db.activeUserId = null;
    saveSandboxDb(db);
  },

  async updateProfile(
    userId: string,
    updates: Partial<
      Pick<
        UserProfile,
        "displayName" | "bio" | "avatarUrl" | "privacyLevel" | "favoriteFour" | "username"
      >
    >,
  ): Promise<UserProfile> {
    if (updates.username) {
      updates.username = sanitizeUsername(updates.username);
    }

    if (isSupabaseConfigured && supabase) {
      const payload: Record<string, unknown> = {};
      if (updates.displayName !== undefined) payload.display_name = updates.displayName;
      if (updates.bio !== undefined) payload.bio = updates.bio;
      if (updates.avatarUrl !== undefined) payload.avatar_url = updates.avatarUrl;
      if (updates.privacyLevel !== undefined) payload.privacy_level = updates.privacyLevel;
      if (updates.favoriteFour !== undefined) payload.favorite_four = updates.favoriteFour;
      if (updates.username !== undefined) payload.username = updates.username;
      const { data, error } = await supabase
        .from("profiles")
        .update(payload)
        .eq("id", userId)
        .select("*")
        .single();
      if (error) throw new Error(error.message);
      return mapDbProfile(data);
    }

    const res = await apiRequest<{ profile: UserProfile }>(
      `/api/profiles/${encodeURIComponent(userId)}`,
      { method: "PATCH", body: JSON.stringify(updates) },
    );
    if (res.ok) {
      emitRealtime();
      return res.data.profile;
    }
    if (!res.unreachable) throw new Error(res.error);

    const db = loadSandboxDb();
    const idx = db.users.findIndex((u) => u.id === userId);
    if (idx === -1) throw new Error("Profile not found.");
    if (
      updates.username &&
      db.users.some((u) => u.id !== userId && u.username.toLowerCase() === updates.username)
    ) {
      throw new Error(`@${updates.username} is already taken.`);
    }
    db.users[idx] = { ...db.users[idx], ...updates };
    saveSandboxDb(db);
    const { password: _pw, ...safe } = db.users[idx];
    return safe;
  },

  async uploadAvatarFile(userId: string, file: File): Promise<string> {
    if (isSupabaseConfigured && supabase) {
      const ext = file.name.split(".").pop() || "png";
      const filePath = `${userId}/${Date.now()}.${ext}`;
      const { error } = await supabase.storage
        .from("avatars")
        .upload(filePath, file, { upsert: true });
      if (error) throw new Error(error.message);
      const { data } = supabase.storage.from("avatars").getPublicUrl(filePath);
      return data.publicUrl;
    }

    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ""));
      reader.onerror = () => reject(new Error("Failed to read avatar image file."));
      reader.readAsDataURL(file);
    });
  },

  async listAllProfiles(): Promise<UserProfile[]> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.from("profiles").select("*").order("username");
      if (error) return [];
      return (data || []).map((p) => mapDbProfile(p));
    }

    const res = await apiRequest<{ profiles: UserProfile[] }>("/api/profiles");
    if (res.ok) return res.data.profiles;

    const db = loadSandboxDb();
    return db.users.map(({ password: _pw, ...safe }) => safe);
  },

  async searchProfiles(query: string): Promise<UserProfile[]> {
    const q = query.trim().toLowerCase().replace(/^@/, "");
    if (!isSupabaseConfigured) {
      const res = await apiRequest<{ profiles: UserProfile[] }>(
        `/api/profiles?q=${encodeURIComponent(q)}`,
      );
      if (res.ok) return res.data.profiles;
    }
    const all = await this.listAllProfiles();
    if (!q) return all;
    return all.filter(
      (u) =>
        u.username.toLowerCase().includes(q) ||
        u.displayName.toLowerCase().includes(q),
    );
  },

  async getProfileByUsername(username: string): Promise<UserProfile | null> {
    const clean = sanitizeUsername(username);
    if (!clean) return null;
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .ilike("username", clean)
        .maybeSingle();
      if (error || !data) return null;
      return mapDbProfile(data);
    }

    const res = await apiRequest<{ profile: UserProfile }>(
      `/api/profiles/${encodeURIComponent(clean)}`,
    );
    if (res.ok) return res.data.profile;
    if (!res.unreachable) return null;

    const all = await this.listAllProfiles();
    return all.find((u) => u.username.toLowerCase() === clean) || null;
  },

  // =========================================================================
  // LIGHTWEIGHT MEDIA CACHE (title, poster URL, release year, external API ID)
  // =========================================================================
  async cacheLightweightMedia(items: Array<LightweightMediaRef | MediaItem>): Promise<void> {
    if (items.length === 0) return;
    const refs = items.map(toLightweightMediaRef);

    if (isSupabaseConfigured && supabase) {
      const rows = refs.map((r) => ({
        media_key: r.mediaKey,
        external_id: r.externalId,
        media_type: r.mediaType,
        title: r.title,
        poster_url: r.posterUrl,
        release_year: r.releaseYear,
        updated_at: new Date().toISOString(),
      }));
      await supabase.from("media_cache").upsert(rows, { onConflict: "media_key" });
      return;
    }

    const res = await apiRequest<{ ok: boolean }>("/api/media-cache", {
      method: "POST",
      body: JSON.stringify({ items: refs }),
    });
    if (res.ok) return;

    const db = loadSandboxDb();
    refs.forEach((ref) => {
      db.mediaCache[ref.mediaKey] = ref;
    });
    saveSandboxDb(db);
  },

  async upsertMediaCache(items: Array<LightweightMediaRef | MediaItem>): Promise<void> {
    return this.cacheLightweightMedia(items);
  },

  async getCachedMedia(mediaKey: string): Promise<LightweightMediaRef | null> {
    if (isSupabaseConfigured && supabase) {
      const { data } = await supabase
        .from("media_cache")
        .select("media_key, external_id, media_type, title, poster_url, release_year")
        .eq("media_key", mediaKey)
        .maybeSingle();
      if (!data) return null;
      return mapDbLightweightRef(data);
    }

    const res = await apiRequest<{ ref: LightweightMediaRef }>(
      `/api/media-cache/${encodeURIComponent(mediaKey)}`,
    );
    if (res.ok) return res.data.ref;
    if (!res.unreachable) return null;

    const db = loadSandboxDb();
    return db.mediaCache[mediaKey] || null;
  },

  // =========================================================================
  // PERSONAL LIBRARY & FRIENDS MEDIA ACTIVITY OVERLAY
  // =========================================================================
  async getUserLibrary(userId: string): Promise<LibraryEntry[]> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from("user_library")
        .select("*")
        .eq("user_id", userId)
        .order("updated_at", { ascending: false });
      if (error || !data) return [];
      return data.map(mapDbLibraryEntry);
    }

    const res = await apiRequest<{ entries: LibraryEntry[] }>(
      `/api/library/${encodeURIComponent(userId)}`,
    );
    if (res.ok) return res.data.entries;

    const db = loadSandboxDb();
    return db.library
      .filter((e) => e.userId === userId)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  },

  async getFriendsActivityForMedia(
    mediaKey: string,
    viewerId: string | null,
  ): Promise<FriendMediaActivity[]> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from("user_library")
        .select("*, profiles!inner(*)")
        .eq("media_key", mediaKey)
        .order("updated_at", { ascending: false });
      if (error || !data) return [];
      return (data as Array<Record<string, unknown>>)
        .filter((row) => String(row.user_id) !== viewerId)
        .map((row) => ({
          user: mapDbProfile(row.profiles as Record<string, unknown>),
          status: row.status as MediaStatus,
          liked: Boolean(row.liked),
          rating: row.rating !== null && row.rating !== undefined ? Number(row.rating) : null,
          statusDate: String(row.status_date || ""),
          updatedAt: String(row.updated_at || ""),
        }));
    }

    const res = await apiRequest<{ activity: FriendMediaActivity[] }>(
      `/api/media-activity/${encodeURIComponent(mediaKey)}`,
    );
    if (res.ok) return res.data.activity;

    const db = loadSandboxDb();
    const acceptedFriends = new Set<string>();
    if (viewerId) {
      db.friendships
        .filter(
          (f) =>
            f.status === "accepted" &&
            (f.requesterId === viewerId || f.addresseeId === viewerId),
        )
        .forEach((f) => {
          acceptedFriends.add(
            f.requesterId === viewerId ? f.addresseeId : f.requesterId,
          );
        });
    }

    const out: FriendMediaActivity[] = [];
    db.library
      .filter((e) => e.mediaKey === mediaKey && e.userId !== viewerId)
      .forEach((e) => {
        const u = db.users.find((x) => x.id === e.userId);
        if (!u) return;
        if (u.privacyLevel === "public" || acceptedFriends.has(u.id)) {
          const { password: _pw, ...safe } = u;
          out.push({
            user: safe,
            status: e.status,
            liked: e.liked,
            rating: e.rating,
            statusDate: e.statusDate,
            updatedAt: e.updatedAt,
          });
        }
      });
    return out;
  },

  async upsertLibraryEntry(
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
  ): Promise<LibraryEntry> {
    const today = formatTodayDDMMYYYY();
    const now = new Date().toISOString();

    if (isSupabaseConfigured && supabase) {
      const parsed = splitMediaKey(payload.mediaKey);
      await supabase.from("media_cache").upsert(
        {
          media_key: payload.mediaKey,
          external_id: parsed.externalId,
          media_type: payload.mediaType,
          title: payload.title,
          poster_url: payload.imgUrl ?? "",
          release_year: payload.releaseYear ?? "",
          updated_at: now,
        },
        { onConflict: "media_key" },
      );

      const { data: existing } = await supabase
        .from("user_library")
        .select("*")
        .eq("user_id", userId)
        .eq("media_key", payload.mediaKey)
        .maybeSingle();

      const upsertRow = {
        user_id: userId,
        media_key: payload.mediaKey,
        title: payload.title,
        media_type: payload.mediaType,
        status: payload.status,
        liked: payload.liked ?? existing?.liked ?? false,
        rating: payload.rating !== undefined ? payload.rating : (existing?.rating ?? null),
        date_added: payload.dateAdded || existing?.date_added || today,
        status_date: payload.statusDate || existing?.status_date || today,
        img_url: payload.imgUrl ?? existing?.img_url ?? "",
        release_year: payload.releaseYear ?? existing?.release_year ?? "",
        genres: payload.genres ?? existing?.genres ?? [],
        updated_at: now,
      };

      const { data, error } = await supabase
        .from("user_library")
        .upsert(upsertRow, { onConflict: "user_id,media_key" })
        .select("*")
        .single();
      if (error) throw new Error(error.message);

      if (!payload.skipFeedEvent) {
        await supabase.from("activity_events").insert({
          user_id: userId,
          event_type: payload.rating ? "rated" : payload.liked ? "liked" : "logged",
          media_key: payload.mediaKey,
          media_title: payload.title,
          media_type: payload.mediaType,
          poster_url: upsertRow.img_url,
          rating: upsertRow.rating,
          summary: payload.rating
            ? `Rated ${payload.title} ${payload.rating.toFixed(1)}★ (${payload.status})`
            : `${payload.status} ${payload.title}`,
          has_spoilers: false,
        });
      }
      return mapDbLibraryEntry(data);
    }

    const res = await apiRequest<{ entry: LibraryEntry }>("/api/library", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      emitRealtime();
      return res.data.entry;
    }
    if (!res.unreachable) throw new Error(res.error);

    const db = loadSandboxDb();
    const lightRef = toLightweightMediaRef({
      mediaKey: payload.mediaKey,
      mediaType: payload.mediaType,
      title: payload.title,
      posterUrl: payload.imgUrl || "",
      releaseYear: payload.releaseYear || "",
    });
    db.mediaCache[lightRef.mediaKey] = lightRef;

    const idx = db.library.findIndex(
      (e) => e.userId === userId && e.mediaKey === payload.mediaKey,
    );
    const prev = idx >= 0 ? db.library[idx] : undefined;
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

    if (idx >= 0) db.library[idx] = entry;
    else db.library.unshift(entry);

    if (!payload.skipFeedEvent) {
      db.activityEvents.unshift({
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

    saveSandboxDb(db);
    return entry;
  },

  async bulkImportLibraryEntries(
    userId: string,
    rows: Array<{
      media: MediaItem | LightweightMediaRef;
      title: string;
      mediaType: MediaType;
      status: MediaStatus;
      rating: number | null;
      dateAdded: string;
      statusDate: string;
      imgUrl: string;
      genres: string[];
    }>,
  ): Promise<void> {
    if (rows.length === 0) return;
    const today = formatTodayDDMMYYYY();
    const now = new Date().toISOString();

    if (isSupabaseConfigured && supabase) {
      for (let i = 0; i < rows.length; i += 100) {
        const chunk = rows.slice(i, i + 100);
        await this.cacheLightweightMedia(chunk.map((r) => r.media));
        const libRows = chunk.map((r) => ({
          user_id: userId,
          media_key: r.media.mediaKey,
          title: r.title,
          media_type: r.mediaType,
          status: r.status,
          liked: false,
          rating: r.rating,
          date_added: r.dateAdded || today,
          status_date: r.statusDate || r.dateAdded || today,
          img_url: r.imgUrl || r.media.posterUrl || "",
          release_year: r.media.releaseYear || "",
          genres: r.genres,
          updated_at: now,
        }));
        const { error } = await supabase
          .from("user_library")
          .upsert(libRows, { onConflict: "user_id,media_key" });
        if (error) throw new Error(error.message);
      }
      return;
    }

    const res = await apiRequest<{ ok: boolean }>("/api/library/bulk-import", {
      method: "POST",
      body: JSON.stringify({
        rows: rows.map((r) => ({
          mediaKey: r.media.mediaKey,
          externalId: r.media.externalId,
          title: r.title,
          mediaType: r.mediaType,
          status: r.status,
          rating: r.rating,
          dateAdded: r.dateAdded,
          statusDate: r.statusDate,
          imgUrl: r.imgUrl || r.media.posterUrl || "",
          releaseYear: r.media.releaseYear || "",
          genres: r.genres,
        })),
      }),
    });
    if (res.ok) {
      emitRealtime();
      return;
    }
    if (!res.unreachable) throw new Error(res.error);

    const db = loadSandboxDb();
    const existingIdxByKey = new Map<string, number>();
    db.library.forEach((e, idx) => {
      if (e.userId === userId) existingIdxByKey.set(e.mediaKey, idx);
    });

    const newEntries: LibraryEntry[] = [];
    const newEntryIdxByKey = new Map<string, number>();

    rows.forEach((r) => {
      db.mediaCache[r.media.mediaKey] = toLightweightMediaRef({
        ...r.media,
        title: r.title,
        posterUrl: r.imgUrl || r.media.posterUrl || "",
      });
      const entry: LibraryEntry = {
        id: newId("lib"),
        userId,
        mediaKey: r.media.mediaKey,
        title: r.title,
        mediaType: r.mediaType,
        status: r.status,
        liked: false,
        rating: r.rating,
        dateAdded: r.dateAdded || today,
        statusDate: r.statusDate || r.dateAdded || today,
        imgUrl: r.imgUrl || r.media.posterUrl || "",
        releaseYear: r.media.releaseYear || "",
        genres: r.genres,
        updatedAt: now,
      };
      const existingIdx = existingIdxByKey.get(r.media.mediaKey);
      if (existingIdx !== undefined) {
        db.library[existingIdx] = {
          ...db.library[existingIdx],
          ...entry,
          id: db.library[existingIdx].id,
        };
      } else {
        const pendingIdx = newEntryIdxByKey.get(r.media.mediaKey);
        if (pendingIdx !== undefined) {
          newEntries[pendingIdx] = {
            ...newEntries[pendingIdx],
            ...entry,
            id: newEntries[pendingIdx].id,
          };
        } else {
          newEntryIdxByKey.set(r.media.mediaKey, newEntries.length);
          newEntries.push(entry);
        }
      }
    });

    if (newEntries.length > 0) {
      db.library = [...newEntries, ...db.library];
    }

    db.activityEvents.unshift({
      id: newId("act"),
      userId,
      eventType: "logged",
      mediaKey: rows[0].media.mediaKey,
      mediaTitle: rows[0].title,
      mediaType: rows[0].mediaType,
      posterUrl: rows[0].imgUrl || rows[0].media.posterUrl,
      rating: null,
      summary: `Imported ${rows.length} titles into personal Vault from backup.`,
      hasSpoilers: false,
      createdAt: now,
    });

    saveSandboxDb(db);
  },

  async deleteLibraryEntry(userId: string, entryId: string): Promise<void> {
    if (isSupabaseConfigured && supabase) {
      await supabase
        .from("user_library")
        .delete()
        .eq("id", entryId)
        .eq("user_id", userId);
      return;
    }

    const res = await apiRequest<{ ok: boolean }>(
      `/api/library/${encodeURIComponent(entryId)}`,
      { method: "DELETE" },
    );
    if (res.ok) {
      emitRealtime();
      return;
    }

    const db = loadSandboxDb();
    db.library = db.library.filter(
      (e) => !(e.id === entryId && e.userId === userId),
    );
    saveSandboxDb(db);
  },

  // =========================================================================
  // DIARY REVIEWS
  // =========================================================================
  async getReviewsForUser(userId: string): Promise<DiaryReview[]> {
    if (isSupabaseConfigured && supabase) {
      const { data } = await supabase
        .from("diary_reviews")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", { ascending: false });
      return (data || []).map(mapDbReview);
    }

    const res = await apiRequest<{ reviews: DiaryReview[] }>(
      `/api/reviews/user/${encodeURIComponent(userId)}`,
    );
    if (res.ok) return res.data.reviews;

    const db = loadSandboxDb();
    return db.reviews
      .filter((r) => r.userId === userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  async getReviewsForMedia(mediaKey: string): Promise<DiaryReview[]> {
    if (isSupabaseConfigured && supabase) {
      const { data } = await supabase
        .from("diary_reviews")
        .select("*")
        .eq("media_key", mediaKey)
        .order("created_at", { ascending: false });
      return (data || []).map(mapDbReview);
    }

    const res = await apiRequest<{ reviews: DiaryReview[] }>(
      `/api/reviews/media/${encodeURIComponent(mediaKey)}`,
    );
    if (res.ok) return res.data.reviews;

    const db = loadSandboxDb();
    return db.reviews
      .filter((r) => r.mediaKey === mediaKey)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  async addDiaryReview(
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
  ): Promise<DiaryReview> {
    const now = new Date().toISOString();
    const parts = payload.loggedDate.split("-");
    const formattedDate =
      parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : formatTodayDDMMYYYY();

    if (isSupabaseConfigured && supabase) {
      await this.upsertLibraryEntry(userId, {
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

      const { data, error } = await supabase
        .from("diary_reviews")
        .insert({
          user_id: userId,
          media_key: payload.mediaKey,
          media_title: payload.mediaTitle,
          media_type: payload.mediaType,
          poster_url: payload.posterUrl,
          rating: payload.rating,
          review_text: payload.reviewText,
          has_spoilers: payload.hasSpoilers,
          rewatch_count: payload.rewatchCount,
          logged_date: payload.loggedDate,
        })
        .select("*")
        .single();
      if (error) throw new Error(error.message);

      await supabase.from("activity_events").insert({
        user_id: userId,
        event_type: "reviewed",
        media_key: payload.mediaKey,
        media_title: payload.mediaTitle,
        media_type: payload.mediaType,
        poster_url: payload.posterUrl,
        rating: payload.rating,
        summary: payload.reviewText || `Logged ${payload.mediaTitle}`,
        has_spoilers: payload.hasSpoilers,
      });

      return mapDbReview(data);
    }

    const res = await apiRequest<{ review: DiaryReview }>("/api/reviews", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      emitRealtime();
      return res.data.review;
    }
    if (!res.unreachable) throw new Error(res.error);

    await this.upsertLibraryEntry(userId, {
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

    const db = loadSandboxDb();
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
    db.reviews.unshift(review);
    db.activityEvents.unshift({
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
    saveSandboxDb(db);
    return review;
  },

  async deleteDiaryReview(userId: string, reviewId: string): Promise<void> {
    if (isSupabaseConfigured && supabase) {
      await supabase
        .from("diary_reviews")
        .delete()
        .eq("id", reviewId)
        .eq("user_id", userId);
      return;
    }

    const res = await apiRequest<{ ok: boolean }>(
      `/api/reviews/${encodeURIComponent(reviewId)}`,
      { method: "DELETE" },
    );
    if (res.ok) {
      emitRealtime();
      return;
    }

    const db = loadSandboxDb();
    db.reviews = db.reviews.filter(
      (r) => !(r.id === reviewId && r.userId === userId),
    );
    saveSandboxDb(db);
  },

  // =========================================================================
  // LISTS & COLLABORATIVE PLAYLISTS
  // =========================================================================
  async getLists(): Promise<CustomList[]> {
    if (isSupabaseConfigured && supabase) {
      const { data } = await supabase
        .from("custom_lists")
        .select("*, list_collaborators(user_id)")
        .order("created_at", { ascending: false });
      return (data || []).map((row) => ({
        id: row.id,
        ownerId: row.owner_id,
        title: row.title,
        description: row.description,
        isPublic: row.is_public,
        isCollaborative: row.is_collaborative,
        collaboratorIds: (row.list_collaborators || []).map(
          (c: { user_id: string }) => c.user_id,
        ),
        clonedFromId: row.cloned_from_id ?? undefined,
        createdAt: row.created_at,
      }));
    }

    const res = await apiRequest<{ lists: CustomList[] }>("/api/lists");
    if (res.ok) return res.data.lists;

    const db = loadSandboxDb();
    return [...db.lists].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  async getListItems(listId: string): Promise<ListItem[]> {
    if (isSupabaseConfigured && supabase) {
      const { data } = await supabase
        .from("list_items")
        .select("*, list_item_votes(user_id)")
        .eq("list_id", listId)
        .order("position", { ascending: true });
      return (data || []).map((row) => ({
        id: row.id,
        listId: row.list_id,
        mediaKey: row.media_key,
        addedBy: row.added_by,
        note: row.note,
        position: row.position,
        upvoteUserIds: (row.list_item_votes || []).map(
          (v: { user_id: string }) => v.user_id,
        ),
        createdAt: row.created_at,
      }));
    }

    const res = await apiRequest<{ items: ListItem[] }>(
      `/api/lists/${encodeURIComponent(listId)}/items`,
    );
    if (res.ok) return res.data.items;

    const db = loadSandboxDb();
    return db.listItems
      .filter((i) => i.listId === listId)
      .sort((a, b) => b.upvoteUserIds.length - a.upvoteUserIds.length);
  },

  async createList(
    ownerId: string,
    payload: {
      title: string;
      description: string;
      isPublic: boolean;
      isCollaborative: boolean;
      collaboratorIds?: string[];
      clonedFromId?: string;
    },
  ): Promise<CustomList> {
    const now = new Date().toISOString();
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from("custom_lists")
        .insert({
          owner_id: ownerId,
          title: payload.title,
          description: payload.description,
          is_public: payload.isPublic,
          is_collaborative: payload.isCollaborative,
          cloned_from_id: payload.clonedFromId ?? null,
        })
        .select("*")
        .single();
      if (error) throw new Error(error.message);

      if (payload.collaboratorIds?.length) {
        await supabase.from("list_collaborators").insert(
          payload.collaboratorIds.map((uid) => ({
            list_id: data.id,
            user_id: uid,
          })),
        );
        await supabase.from("notifications").insert(
          payload.collaboratorIds.map((uid) => ({
            user_id: uid,
            actor_id: ownerId,
            notif_type: "list_invite",
            title: `Invited to collaborative playlist "${data.title}"`,
            body: "Add titles and upvote picks together.",
            link: `/lists/${data.id}`,
          })),
        );
      }
      return {
        id: data.id,
        ownerId: data.owner_id,
        title: data.title,
        description: data.description,
        isPublic: data.is_public,
        isCollaborative: data.is_collaborative,
        collaboratorIds: payload.collaboratorIds || [],
        clonedFromId: data.cloned_from_id ?? undefined,
        createdAt: data.created_at,
      };
    }

    const res = await apiRequest<{ list: CustomList }>("/api/lists", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      emitRealtime();
      return res.data.list;
    }
    if (!res.unreachable) throw new Error(res.error);

    const db = loadSandboxDb();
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
    db.lists.unshift(list);
    (payload.collaboratorIds || []).forEach((cid) => {
      db.notifications.unshift({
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
    saveSandboxDb(db);
    return list;
  },

  async addItemToList(
    listId: string,
    media: MediaItem | LightweightMediaRef,
    addedBy: string,
    note = "",
  ): Promise<void> {
    const ref = toLightweightMediaRef(media);
    if (isSupabaseConfigured && supabase) {
      await this.cacheLightweightMedia([ref]);
      await supabase.from("list_items").upsert(
        {
          list_id: listId,
          media_key: ref.mediaKey,
          added_by: addedBy,
          note,
        },
        { onConflict: "list_id,media_key" },
      );
      return;
    }

    const res = await apiRequest<{ ok: boolean }>(
      `/api/lists/${encodeURIComponent(listId)}/items`,
      { method: "POST", body: JSON.stringify({ media: ref, note }) },
    );
    if (res.ok) {
      emitRealtime();
      return;
    }

    const db = loadSandboxDb();
    db.mediaCache[ref.mediaKey] = ref;
    if (db.listItems.some((i) => i.listId === listId && i.mediaKey === ref.mediaKey)) {
      return;
    }
    db.listItems.push({
      id: newId("li"),
      listId,
      mediaKey: ref.mediaKey,
      addedBy,
      note,
      position: db.listItems.filter((i) => i.listId === listId).length,
      upvoteUserIds: [addedBy],
      createdAt: new Date().toISOString(),
    });
    saveSandboxDb(db);
  },

  async removeItemFromList(listItemId: string): Promise<void> {
    if (isSupabaseConfigured && supabase) {
      await supabase.from("list_items").delete().eq("id", listItemId);
      return;
    }
    const res = await apiRequest<{ ok: boolean }>(
      `/api/lists/items/${encodeURIComponent(listItemId)}`,
      { method: "DELETE" },
    );
    if (res.ok) {
      emitRealtime();
      return;
    }
    const db = loadSandboxDb();
    db.listItems = db.listItems.filter((i) => i.id !== listItemId);
    saveSandboxDb(db);
  },

  async toggleListItemUpvote(listItemId: string, userId: string): Promise<void> {
    if (isSupabaseConfigured && supabase) {
      const { data } = await supabase
        .from("list_item_votes")
        .select("*")
        .eq("list_item_id", listItemId)
        .eq("user_id", userId)
        .maybeSingle();
      if (data) {
        await supabase
          .from("list_item_votes")
          .delete()
          .eq("list_item_id", listItemId)
          .eq("user_id", userId);
      } else {
        await supabase
          .from("list_item_votes")
          .insert({ list_item_id: listItemId, user_id: userId });
      }
      return;
    }
    const res = await apiRequest<{ ok: boolean }>(
      `/api/lists/items/${encodeURIComponent(listItemId)}/upvote`,
      { method: "POST" },
    );
    if (res.ok) {
      emitRealtime();
      return;
    }
    const db = loadSandboxDb();
    const item = db.listItems.find((i) => i.id === listItemId);
    if (!item) return;
    if (item.upvoteUserIds.includes(userId)) {
      item.upvoteUserIds = item.upvoteUserIds.filter((id) => id !== userId);
    } else {
      item.upvoteUserIds.push(userId);
    }
    saveSandboxDb(db);
  },

  async deleteList(userId: string, listId: string): Promise<void> {
    if (isSupabaseConfigured && supabase) {
      await supabase
        .from("custom_lists")
        .delete()
        .eq("id", listId)
        .eq("owner_id", userId);
      return;
    }
    const res = await apiRequest<{ ok: boolean }>(
      `/api/lists/${encodeURIComponent(listId)}`,
      { method: "DELETE" },
    );
    if (res.ok) {
      emitRealtime();
      return;
    }
    const db = loadSandboxDb();
    const owned = db.lists.some((l) => l.id === listId && l.ownerId === userId);
    if (!owned) return;
    db.lists = db.lists.filter((l) => !(l.id === listId && l.ownerId === userId));
    db.listItems = db.listItems.filter((i) => i.listId !== listId);
    saveSandboxDb(db);
  },

  async cloneList(sourceListId: string, newOwnerId: string): Promise<CustomList> {
    if (!isSupabaseConfigured) {
      const res = await apiRequest<{ list: CustomList }>(
        `/api/lists/${encodeURIComponent(sourceListId)}/clone`,
        { method: "POST" },
      );
      if (res.ok) {
        emitRealtime();
        return res.data.list;
      }
      if (!res.unreachable) throw new Error(res.error);
    }

    const lists = await this.getLists();
    const source = lists.find((l) => l.id === sourceListId);
    if (!source) throw new Error("Source playlist not found.");
    const items = await this.getListItems(sourceListId);
    const created = await this.createList(newOwnerId, {
      title: `${source.title} (Cloned)`,
      description: source.description,
      isPublic: true,
      isCollaborative: false,
      clonedFromId: source.id,
    });
    for (const item of items) {
      const cached = await this.getCachedMedia(item.mediaKey);
      if (cached) {
        await this.addItemToList(created.id, cached, newOwnerId, item.note);
      }
    }
    return created;
  },

  // =========================================================================
  // FRIENDSHIPS, ACTIVITY FEED, REACTIONS, COMMENTS, RECS, POLLS, NOTIFS
  // =========================================================================
  async getFriendshipsForUser(userId: string): Promise<Friendship[]> {
    if (isSupabaseConfigured && supabase) {
      const { data } = await supabase
        .from("friendships")
        .select("*")
        .or(`requester_id.eq.${userId},addressee_id.eq.${userId}`);
      return (data || []).map((f) => ({
        id: f.id,
        requesterId: f.requester_id,
        addresseeId: f.addressee_id,
        status: f.status,
        createdAt: f.created_at,
      }));
    }
    const res = await apiRequest<{ friendships: Friendship[] }>(
      `/api/friends/${encodeURIComponent(userId)}`,
    );
    if (res.ok) return res.data.friendships;

    const db = loadSandboxDb();
    return db.friendships.filter(
      (f) => f.requesterId === userId || f.addresseeId === userId,
    );
  },

  async sendFriendRequest(requesterId: string, addresseeId: string): Promise<void> {
    if (requesterId === addresseeId) return;
    const now = new Date().toISOString();
    if (isSupabaseConfigured && supabase) {
      const { data: existing } = await supabase
        .from("friendships")
        .select("*")
        .or(
          `and(requester_id.eq.${requesterId},addressee_id.eq.${addresseeId}),and(requester_id.eq.${addresseeId},addressee_id.eq.${requesterId})`,
        )
        .maybeSingle();

      if (existing) {
        if (existing.status === "declined") {
          await supabase
            .from("friendships")
            .update({
              status: "pending",
              requester_id: requesterId,
              addressee_id: addresseeId,
            })
            .eq("id", existing.id);
          await supabase.from("notifications").insert({
            user_id: addresseeId,
            actor_id: requesterId,
            notif_type: "friend_request",
            title: "New friend request",
            body: "Accept to compare taste compatibility & share watchlists.",
            link: "/friends",
          });
        }
        return;
      }

      await supabase.from("friendships").insert({
        requester_id: requesterId,
        addressee_id: addresseeId,
        status: "pending",
      });
      await supabase.from("notifications").insert({
        user_id: addresseeId,
        actor_id: requesterId,
        notif_type: "friend_request",
        title: "New friend request",
        body: "Accept to compare taste compatibility & share watchlists.",
        link: "/friends",
      });
      return;
    }

    const res = await apiRequest<{ ok: boolean }>("/api/friends/request", {
      method: "POST",
      body: JSON.stringify({ addresseeId }),
    });
    if (res.ok) {
      emitRealtime();
      return;
    }

    const db = loadSandboxDb();
    const existing = db.friendships.find(
      (f) =>
        (f.requesterId === requesterId && f.addresseeId === addresseeId) ||
        (f.requesterId === addresseeId && f.addresseeId === requesterId),
    );
    if (existing) {
      if (existing.status === "declined") existing.status = "pending";
      saveSandboxDb(db);
      return;
    }
    db.friendships.push({
      id: newId("fr"),
      requesterId,
      addresseeId,
      status: "pending",
      createdAt: now,
    });
    const reqUser = db.users.find((u) => u.id === requesterId);
    db.notifications.unshift({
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
    saveSandboxDb(db);
  },

  async respondFriendRequest(
    friendshipId: string,
    status: "accepted" | "declined",
    responderId: string,
  ): Promise<void> {
    const now = new Date().toISOString();
    if (isSupabaseConfigured && supabase) {
      const { data } = await supabase
        .from("friendships")
        .update({ status })
        .eq("id", friendshipId)
        .select("*")
        .single();
      if (data && status === "accepted") {
        await supabase.from("notifications").insert({
          user_id: data.requester_id,
          actor_id: responderId,
          notif_type: "friend_accept",
          title: "Friend request accepted!",
          body: "You can now compare Taste Match % and share watchlists.",
          link: "/friends",
        });
      }
      return;
    }

    const res = await apiRequest<{ ok: boolean }>(
      `/api/friends/${encodeURIComponent(friendshipId)}/respond`,
      { method: "POST", body: JSON.stringify({ status }) },
    );
    if (res.ok) {
      emitRealtime();
      return;
    }

    const db = loadSandboxDb();
    const f = db.friendships.find((item) => item.id === friendshipId);
    if (!f) return;
    f.status = status;
    if (status === "accepted") {
      const responder = db.users.find((u) => u.id === responderId);
      db.notifications.unshift({
        id: newId("notif"),
        userId: f.requesterId,
        actorId: responderId,
        notifType: "friend_accept",
        title: `@${responder?.username || "friend"} accepted your friend request`,
        body: "Check out their Favorite 4 and Taste Match %!",
        link: responder ? `/u/${responder.username}` : "/friends",
        isRead: false,
        createdAt: now,
      });
    }
    saveSandboxDb(db);
  },

  async getActivityFeed(viewerId: string | null): Promise<{
    events: ActivityEvent[];
    reactions: ActivityReaction[];
    comments: ActivityComment[];
  }> {
    if (isSupabaseConfigured && supabase) {
      const [evRes, rxRes, cmRes] = await Promise.all([
        supabase
          .from("activity_events")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(40),
        supabase.from("activity_reactions").select("*"),
        supabase
          .from("activity_comments")
          .select("*")
          .order("created_at", { ascending: true }),
      ]);
      return {
        events: (evRes.data || []).map((e) => ({
          id: e.id,
          userId: e.user_id,
          eventType: e.event_type,
          mediaKey: e.media_key,
          mediaTitle: e.media_title,
          mediaType: e.media_type ?? undefined,
          posterUrl: e.poster_url,
          rating: e.rating,
          summary: e.summary,
          hasSpoilers: e.has_spoilers,
          createdAt: e.created_at,
        })),
        reactions: (rxRes.data || []).map((r) => ({
          eventId: r.event_id,
          userId: r.user_id,
          emoji: r.emoji,
        })),
        comments: (cmRes.data || []).map((c) => ({
          id: c.id,
          eventId: c.event_id,
          userId: c.user_id,
          parentCommentId: c.parent_comment_id,
          body: c.body,
          hasSpoilers: c.has_spoilers,
          createdAt: c.created_at,
        })),
      };
    }

    const res = await apiRequest<{
      events: ActivityEvent[];
      reactions: ActivityReaction[];
      comments: ActivityComment[];
    }>("/api/feed");
    if (res.ok) return res.data;

    const db = loadSandboxDb();
    const visibleUserIds = new Set<string>();
    const acceptedFriends = new Set<string>();
    if (viewerId) {
      visibleUserIds.add(viewerId);
      db.friendships
        .filter(
          (f) =>
            f.status === "accepted" &&
            (f.requesterId === viewerId || f.addresseeId === viewerId),
        )
        .forEach((f) => {
          acceptedFriends.add(
            f.requesterId === viewerId ? f.addresseeId : f.requesterId,
          );
        });
    }
    db.users.forEach((u) => {
      if (u.privacyLevel === "public" || acceptedFriends.has(u.id)) {
        visibleUserIds.add(u.id);
      }
    });

    return {
      events: db.activityEvents
        .filter((e) => visibleUserIds.has(e.userId))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      reactions: [...db.reactions],
      comments: [...db.comments].sort((a, b) =>
        a.createdAt.localeCompare(b.createdAt),
      ),
    };
  },

  async toggleReaction(
    eventId: string,
    userId: string,
    emoji: ReactionEmoji,
  ): Promise<void> {
    const now = new Date().toISOString();
    if (isSupabaseConfigured && supabase) {
      const { data } = await supabase
        .from("activity_reactions")
        .select("*")
        .eq("event_id", eventId)
        .eq("user_id", userId)
        .eq("emoji", emoji)
        .maybeSingle();
      if (data) {
        await supabase
          .from("activity_reactions")
          .delete()
          .eq("event_id", eventId)
          .eq("user_id", userId)
          .eq("emoji", emoji);
      } else {
        await supabase
          .from("activity_reactions")
          .insert({ event_id: eventId, user_id: userId, emoji });
        const { data: ev } = await supabase
          .from("activity_events")
          .select("user_id, media_title")
          .eq("id", eventId)
          .maybeSingle();
        if (ev && ev.user_id !== userId) {
          await supabase.from("notifications").insert({
            user_id: ev.user_id,
            actor_id: userId,
            notif_type: "reaction",
            title: `Reacted ${emoji} to your activity`,
            body: ev.media_title || "",
            link: "/friends?tab=feed",
          });
        }
      }
      return;
    }

    const res = await apiRequest<{ ok: boolean }>(
      `/api/feed/${encodeURIComponent(eventId)}/react`,
      { method: "POST", body: JSON.stringify({ emoji }) },
    );
    if (res.ok) {
      emitRealtime();
      return;
    }

    const db = loadSandboxDb();
    const existingIdx = db.reactions.findIndex(
      (r) => r.eventId === eventId && r.userId === userId && r.emoji === emoji,
    );
    if (existingIdx >= 0) {
      db.reactions.splice(existingIdx, 1);
    } else {
      db.reactions.push({ eventId, userId, emoji });
      const ev = db.activityEvents.find((e) => e.id === eventId);
      const actor = db.users.find((u) => u.id === userId);
      if (ev && ev.userId !== userId) {
        db.notifications.unshift({
          id: newId("notif"),
          userId: ev.userId,
          actorId: userId,
          notifType: "reaction",
          title: `@${actor?.username || "friend"} reacted ${emoji} to your activity`,
          body: ev.mediaTitle,
          link: "/friends?tab=feed",
          isRead: false,
          createdAt: now,
        });
      }
    }
    saveSandboxDb(db);
  },

  async addActivityComment(params: {
    eventId: string;
    userId: string;
    parentCommentId: string | null;
    body: string;
    hasSpoilers: boolean;
  }): Promise<void> {
    const now = new Date().toISOString();
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.from("activity_comments").insert({
        event_id: params.eventId,
        user_id: params.userId,
        parent_comment_id: params.parentCommentId,
        body: params.body,
        has_spoilers: params.hasSpoilers,
      });
      if (error) throw new Error(error.message);
      const { data: ev } = await supabase
        .from("activity_events")
        .select("user_id, media_title")
        .eq("id", params.eventId)
        .maybeSingle();
      if (ev && ev.user_id !== params.userId) {
        await supabase.from("notifications").insert({
          user_id: ev.user_id,
          actor_id: params.userId,
          notif_type: "comment",
          title: `Commented on your ${ev.media_title || "activity"} log`,
          body: params.hasSpoilers ? "Contains spoiler (tap to reveal)" : params.body,
          link: "/friends?tab=feed",
        });
      }
      return;
    }

    const res = await apiRequest<{ ok: boolean }>(
      `/api/feed/${encodeURIComponent(params.eventId)}/comments`,
      { method: "POST", body: JSON.stringify(params) },
    );
    if (res.ok) {
      emitRealtime();
      return;
    }

    const db = loadSandboxDb();
    db.comments.push({
      id: newId("com"),
      eventId: params.eventId,
      userId: params.userId,
      parentCommentId: params.parentCommentId,
      body: params.body.trim(),
      hasSpoilers: params.hasSpoilers,
      createdAt: now,
    });
    const ev = db.activityEvents.find((e) => e.id === params.eventId);
    const actor = db.users.find((u) => u.id === params.userId);
    if (ev && ev.userId !== params.userId) {
      db.notifications.unshift({
        id: newId("notif"),
        userId: ev.userId,
        actorId: params.userId,
        notifType: "comment",
        title: `@${actor?.username || "friend"} commented on your ${ev.mediaTitle} log`,
        body: params.hasSpoilers ? "Contains spoiler (tap to reveal)" : params.body,
        link: "/friends?tab=feed",
        isRead: false,
        createdAt: now,
      });
    }
    saveSandboxDb(db);
  },

  async sendRecommendation(params: {
    senderId: string;
    recipientIds: string[];
    media: MediaItem | LightweightMediaRef;
    note: string;
  }): Promise<void> {
    const ref = toLightweightMediaRef(params.media);
    const now = new Date().toISOString();
    if (isSupabaseConfigured && supabase) {
      await this.cacheLightweightMedia([ref]);
      await supabase.from("recommendations").insert(
        params.recipientIds.map((rid) => ({
          sender_id: params.senderId,
          recipient_id: rid,
          media_key: ref.mediaKey,
          media_title: ref.title,
          media_type: ref.mediaType,
          poster_url: ref.posterUrl,
          note: params.note,
        })),
      );
      await supabase.from("notifications").insert(
        params.recipientIds.map((rid) => ({
          user_id: rid,
          actor_id: params.senderId,
          notif_type: "recommendation",
          title: `Suggested: ${ref.title}`,
          body: params.note || "Check your Recommendations Inbox!",
          link: "/friends?tab=inbox",
        })),
      );
      return;
    }

    const res = await apiRequest<{ ok: boolean }>("/api/recommendations", {
      method: "POST",
      body: JSON.stringify({
        recipientIds: params.recipientIds,
        media: ref,
        note: params.note,
      }),
    });
    if (res.ok) {
      emitRealtime();
      return;
    }

    const db = loadSandboxDb();
    db.mediaCache[ref.mediaKey] = ref;
    const sender = db.users.find((u) => u.id === params.senderId);
    params.recipientIds.forEach((rid) => {
      db.recommendations.unshift({
        id: newId("rec"),
        senderId: params.senderId,
        recipientId: rid,
        mediaKey: ref.mediaKey,
        mediaTitle: ref.title,
        mediaType: ref.mediaType,
        posterUrl: ref.posterUrl,
        note: params.note.trim(),
        status: "pending",
        replyText: "",
        createdAt: now,
      });
      db.notifications.unshift({
        id: newId("notif"),
        userId: rid,
        actorId: params.senderId,
        notifType: "recommendation",
        title: `@${sender?.username || "friend"} suggested ${ref.title}`,
        body: params.note.trim() || "Open Recommendations Inbox to respond.",
        link: "/friends?tab=inbox",
        isRead: false,
        createdAt: now,
      });
    });
    saveSandboxDb(db);
  },

  async getRecommendationsForUser(userId: string): Promise<DirectRecommendation[]> {
    if (isSupabaseConfigured && supabase) {
      const { data } = await supabase
        .from("recommendations")
        .select("*")
        .or(`recipient_id.eq.${userId},sender_id.eq.${userId}`)
        .order("created_at", { ascending: false });
      return (data || []).map((r) => ({
        id: r.id,
        senderId: r.sender_id,
        recipientId: r.recipient_id,
        mediaKey: r.media_key,
        mediaTitle: r.media_title,
        mediaType: r.media_type,
        posterUrl: r.poster_url,
        note: r.note,
        status: r.status,
        replyText: r.reply_text,
        createdAt: r.created_at,
      }));
    }

    const res = await apiRequest<{ recommendations: DirectRecommendation[] }>(
      `/api/recommendations/${encodeURIComponent(userId)}`,
    );
    if (res.ok) return res.data.recommendations;

    const db = loadSandboxDb();
    return db.recommendations
      .filter((r) => r.recipientId === userId || r.senderId === userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  async respondRecommendation(
    recId: string,
    status: "watchlisted" | "already_seen" | "replied",
    replyText: string,
    userId: string,
  ): Promise<void> {
    if (!isSupabaseConfigured) {
      const res = await apiRequest<{ ok: boolean }>(
        `/api/recommendations/${encodeURIComponent(recId)}/respond`,
        { method: "POST", body: JSON.stringify({ status, replyText }) },
      );
      if (res.ok) {
        emitRealtime();
        return;
      }
    }

    if (status === "watchlisted") {
      const recs = await this.getRecommendationsForUser(userId);
      const rec = recs.find((r) => r.id === recId);
      if (rec) {
        const cached = await this.getCachedMedia(rec.mediaKey);
        await this.upsertLibraryEntry(userId, {
          mediaKey: rec.mediaKey,
          title: rec.mediaTitle,
          mediaType: rec.mediaType,
          status: "Plan to Watch",
          imgUrl: rec.posterUrl,
          releaseYear: cached?.releaseYear || "",
          genres: [],
        });
      }
    }

    if (isSupabaseConfigured && supabase) {
      await supabase
        .from("recommendations")
        .update({ status, reply_text: replyText })
        .eq("id", recId);
      return;
    }

    const db = loadSandboxDb();
    const rec = db.recommendations.find((r) => r.id === recId);
    if (!rec) return;
    rec.status = status;
    if (replyText.trim()) rec.replyText = replyText.trim();
    saveSandboxDb(db);
  },

  async getWatchPolls(): Promise<WatchPoll[]> {
    if (isSupabaseConfigured && supabase) {
      const { data } = await supabase
        .from("watch_polls")
        .select("*, watch_poll_votes(user_id, option_media_key)")
        .order("created_at", { ascending: false });
      return (data || []).map((p) => {
        const votes: Record<string, string> = {};
        (p.watch_poll_votes || []).forEach(
          (v: { user_id: string; option_media_key: string }) => {
            votes[v.user_id] = v.option_media_key;
          },
        );
        return {
          id: p.id,
          creatorId: p.creator_id,
          title: p.title,
          participantIds: p.participant_ids || [],
          options: p.options || [],
          votes,
          createdAt: p.created_at,
        };
      });
    }

    const res = await apiRequest<{ polls: WatchPoll[] }>("/api/polls");
    if (res.ok) return res.data.polls;

    const db = loadSandboxDb();
    return [...db.polls].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  async createWatchPoll(params: {
    creatorId: string;
    title: string;
    participantIds: string[];
    options: WatchPollOption[];
  }): Promise<WatchPoll> {
    const now = new Date().toISOString();
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from("watch_polls")
        .insert({
          creator_id: params.creatorId,
          title: params.title,
          participant_ids: params.participantIds,
          options: params.options,
        })
        .select("*")
        .single();
      if (error) throw new Error(error.message);
      const notifyIds = params.participantIds.filter((pid) => pid !== params.creatorId);
      if (notifyIds.length > 0) {
        await supabase.from("notifications").insert(
          notifyIds.map((pid) => ({
            user_id: pid,
            actor_id: params.creatorId,
            notif_type: "watch_poll",
            title: "New 3-Option Watch Poll",
            body: params.title.trim() || "Watch Night Poll",
            link: "/picker",
          })),
        );
      }
      return {
        id: data.id,
        creatorId: data.creator_id,
        title: data.title,
        participantIds: params.participantIds,
        options: params.options,
        votes: {},
        createdAt: data.created_at,
      };
    }

    const res = await apiRequest<{ poll: WatchPoll }>("/api/polls", {
      method: "POST",
      body: JSON.stringify(params),
    });
    if (res.ok) {
      emitRealtime();
      return res.data.poll;
    }

    const db = loadSandboxDb();
    const poll: WatchPoll = {
      id: newId("poll"),
      creatorId: params.creatorId,
      title: params.title.trim() || "Watch Night Poll",
      participantIds: params.participantIds,
      options: params.options,
      votes: {},
      createdAt: now,
    };
    db.polls.unshift(poll);
    const creator = db.users.find((u) => u.id === params.creatorId);
    params.participantIds
      .filter((pid) => pid !== params.creatorId)
      .forEach((pid) => {
        db.notifications.unshift({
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
    saveSandboxDb(db);
    return poll;
  },

  async voteWatchPoll(
    pollId: string,
    userId: string,
    optionMediaKey: string,
  ): Promise<void> {
    if (isSupabaseConfigured && supabase) {
      await supabase.from("watch_poll_votes").upsert(
        {
          poll_id: pollId,
          user_id: userId,
          option_media_key: optionMediaKey,
        },
        { onConflict: "poll_id,user_id" },
      );
      return;
    }
    const res = await apiRequest<{ ok: boolean }>(
      `/api/polls/${encodeURIComponent(pollId)}/vote`,
      { method: "POST", body: JSON.stringify({ optionMediaKey }) },
    );
    if (res.ok) {
      emitRealtime();
      return;
    }
    const db = loadSandboxDb();
    const poll = db.polls.find((p) => p.id === pollId);
    if (!poll) return;
    poll.votes[userId] = optionMediaKey;
    saveSandboxDb(db);
  },

  async getNotifications(userId: string): Promise<AppNotification[]> {
    if (isSupabaseConfigured && supabase) {
      const { data } = await supabase
        .from("notifications")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(30);
      return (data || []).map((n) => ({
        id: n.id,
        userId: n.user_id,
        actorId: n.actor_id,
        notifType: n.notif_type,
        title: n.title,
        body: n.body,
        link: n.link,
        isRead: n.is_read,
        createdAt: n.created_at,
      }));
    }
    const res = await apiRequest<{ notifications: AppNotification[] }>(
      `/api/notifications/${encodeURIComponent(userId)}`,
    );
    if (res.ok) return res.data.notifications;

    const db = loadSandboxDb();
    return db.notifications
      .filter((n) => n.userId === userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  async markAllNotificationsRead(userId: string): Promise<void> {
    if (isSupabaseConfigured && supabase) {
      await supabase
        .from("notifications")
        .update({ is_read: true })
        .eq("user_id", userId)
        .eq("is_read", false);
      return;
    }
    const res = await apiRequest<{ ok: boolean }>("/api/notifications/read-all", {
      method: "POST",
    });
    if (res.ok) {
      emitRealtime();
      return;
    }
    const db = loadSandboxDb();
    db.notifications.forEach((n) => {
      if (n.userId === userId) n.isRead = true;
    });
    saveSandboxDb(db);
  },

  async markNotificationRead(notifId: string): Promise<void> {
    if (isSupabaseConfigured && supabase) {
      await supabase
        .from("notifications")
        .update({ is_read: true })
        .eq("id", notifId);
      return;
    }
    const res = await apiRequest<{ ok: boolean }>(
      `/api/notifications/${encodeURIComponent(notifId)}/read`,
      { method: "POST" },
    );
    if (res.ok) {
      emitRealtime();
      return;
    }
    const db = loadSandboxDb();
    const target = db.notifications.find((n) => n.id === notifId);
    if (target) target.isRead = true;
    saveSandboxDb(db);
  },
};

function mapDbProfile(row: Record<string, unknown>, email?: string): UserProfile {
  return {
    id: String(row.id),
    username: String(row.username || ""),
    displayName: String(row.display_name || ""),
    email,
    avatarUrl: String(row.avatar_url || ""),
    bio: String(row.bio || ""),
    privacyLevel: (row.privacy_level as PrivacyLevel) || "public",
    favoriteFour: (row.favorite_four as FavoriteSlot[]) || [],
    inviteCode: String(row.invite_code || ""),
    createdAt: String(row.created_at || new Date().toISOString()),
  };
}

function mapDbLightweightRef(row: Record<string, unknown>): LightweightMediaRef {
  return {
    mediaKey: String(row.media_key),
    externalId: String(row.external_id),
    mediaType: row.media_type as MediaType,
    title: String(row.title),
    posterUrl: String(row.poster_url || ""),
    releaseYear: String(row.release_year || ""),
  };
}

function mapDbLibraryEntry(row: Record<string, unknown>): LibraryEntry {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    mediaKey: String(row.media_key),
    title: String(row.title),
    mediaType: row.media_type as MediaType,
    status: row.status as MediaStatus,
    liked: Boolean(row.liked),
    rating: row.rating !== null && row.rating !== undefined ? Number(row.rating) : null,
    dateAdded: String(row.date_added || ""),
    statusDate: String(row.status_date || ""),
    imgUrl: String(row.img_url || ""),
    releaseYear: String(row.release_year || ""),
    genres: (row.genres as string[]) || [],
    updatedAt: String(row.updated_at || new Date().toISOString()),
  };
}

function mapDbReview(row: Record<string, unknown>): DiaryReview {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    mediaKey: String(row.media_key),
    mediaTitle: String(row.media_title),
    mediaType: row.media_type as MediaType,
    posterUrl: String(row.poster_url || ""),
    rating: row.rating !== null && row.rating !== undefined ? Number(row.rating) : null,
    reviewText: String(row.review_text || ""),
    hasSpoilers: Boolean(row.has_spoilers),
    rewatchCount: Number(row.rewatch_count || 0),
    loggedDate: String(row.logged_date || ""),
    createdAt: String(row.created_at || new Date().toISOString()),
  };
}
