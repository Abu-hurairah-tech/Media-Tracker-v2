# MediaVault v2

> **A Letterboxd-meets-Social-Club full-stack media tracking platform for Movies, TV Shows, Anime, and Video Games** — separating a **live global catalog** (`/`) from each user's **personal Profile & Vault** (`/profile` & `/u/:username`), powered by a **Node.js + Express + TypeScript backend**, **React 19 + Vite 6**, and **Supabase**.

![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?logo=typescript&logoColor=white)
![Express](https://img.shields.io/badge/Express-4.21-000000?logo=express&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-6.1-646CFF?logo=vite&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-Auth%20%2B%20Postgres%20%2B%20Realtime-3ECF8E?logo=supabase&logoColor=white)
![Vitest](https://img.shields.io/badge/Vitest-3.0-6E9F18?logo=vitest&logoColor=white)

---

## Global Catalog vs. Personal Profile Architecture

MediaVault v2 strictly follows a **Letterboxd-style separation**:

1. **Home / Discover (`/`) — Global Catalog Only:** Fetches movies, TV shows, anime, and video games **live from global APIs** (`TMDB`, `RAWG`, `Jikan v4`, `AniList GraphQL`, `TVmaze`, `iTunes RSS`, `Steam/CheapShark`) with **zero database writes**.
   - Multi-slide **Hero Spotlight Banner** with YouTube trailer button and `+ Watchlist` action.
   - **5 Global Horizontal Carousels**: *Trending This Week*, *Top Rated Movies*, *Popular TV Shows*, *Top Video Games*, and *Popular Anime*.
   - **Browse Global Catalog** with live Category (`All`, `Movie`, `TV-Show`, `Anime`, `Game`) and Genre filters + pagination (`Load More Global Titles`).
   - **Universal Live Search** across global titles, actors/voice actors/creators, and `@users`.
2. **Dynamic Detail Pages (`/media/:type/:externalId`):** Loads full details live on demand (HD backdrop, poster, synopsis, genres, YouTube trailer, cast/voice actors/developers, similar titles) and **overlays** the signed-in user's personal status (`Like`, `Watchlist`, `Watching`/`Playing`, `Watched`/`Played`, half-star rating, diary review, tracked dates) plus **Friends on This Title** activity & reviews.
3. **Personal Profile & Vault (`/profile` & `/u/:username`):** Keeps all personal watched, liked, watchlisted, rated, diary-logged, and imported (`media-backup.json`) items cleanly isolated inside your profile—never cluttering `/`. Includes **+ Quick-Add**, **Import Backup**, **Export Backup**, **Favorite 4** (with live global search), and **Stats & Analytics**.
4. **Database Efficiency (Lightweight `media_cache` Only):** Neither the Express backend nor Supabase duplicates the global catalog. `media_cache` stores **only 6 lightweight fields** (`media_key`, `external_id`, `media_type`, `title`, `poster_url`, `release_year`) strictly when a user logs, likes, rates, bookmarks, lists, or recommends a title.

---

## Architecture

```mermaid
flowchart TD
    UI["React 19 SPA (/ Discover, /media/:type/:id, /profile, /friends, /lists, /picker)"]
    CLIENT_API["mediaApi.ts (Global Catalog Read-Only)"]
    CLIENT_BE["backend.ts (Unified User/Social Adapter)"]
    EXPRESS["Express + TypeScript API Server (server/app.ts)"]
    CAT["catalogService.ts (TTL-cached Live Aggregator)"]
    STORE["storeService.ts (Lightweight media_cache + scrypt Auth + SSE)"]
    SB["Supabase Cloud (Auth, Postgres RLS, Realtime, Storage)"]
    EXT["TMDB / RAWG / OMDb / Jikan / AniList / TVmaze / iTunes / Steam"]

    UI --> CLIENT_API
    UI --> CLIENT_BE
    CLIENT_API -->|"/api/catalog/* (zero DB writes)"| EXPRESS
    EXPRESS --> CAT
    CAT --> EXT
    CLIENT_BE -->|"VITE_SUPABASE_* configured"| SB
    CLIENT_BE -->|"/api/* + SSE realtime"| EXPRESS
    EXPRESS --> STORE
```

---

## Backend API Endpoints (`server/app.ts`)

| Group | Endpoints | Notes |
| :--- | :--- | :--- |
| **Health & Realtime** | `GET /api/health`, `GET /api/events/stream` | Diagnostics & Server-Sent Events live updates |
| **Global Catalog** | `GET /api/catalog/discover`, `GET /api/catalog/browse`, `GET /api/catalog/search`, `GET /api/catalog/people/search`, `GET /api/catalog/media/:type/:externalId`, `GET /api/catalog/person/:personId` | Read-only live external API proxy with TTL cache (**0 DB writes**) |
| **Auth & Profiles** | `POST /api/auth/signup`, `POST /api/auth/signin`, `POST /api/auth/demo`, `GET /api/auth/me`, `GET /api/profiles`, `GET /api/profiles/:username`, `PATCH /api/profiles/:userId` | `scrypt` password hashing + HMAC-SHA256 Bearer tokens |
| **Personal Library & Overlay** | `GET /api/library/:userId`, `POST /api/library`, `POST /api/library/bulk-import`, `DELETE /api/library/:entryId`, `GET /api/media-activity/:mediaKey` | Stores lightweight 6-field `mediaCache` refs + overlays friends' status/ratings |
| **Reviews & Lists** | `GET/POST/DELETE /api/reviews/*`, `GET/POST/DELETE /api/lists/*`, `POST /api/lists/:id/clone`, `POST /api/lists/items/:id/upvote` | Personal diary logs & collaborative upvoted queues |
| **Social & Alerts** | `GET/POST /api/friends/*`, `GET/POST /api/feed/*`, `GET/POST /api/recommendations/*`, `GET/POST /api/polls/*`, `GET/POST /api/notifications/*` | Privacy-aware feed, spoiler shields, Taste Match, Watch Night polls |

---

## Quick Start

### 1. Full-Stack Local Mode (Client + Express Backend)

```bash
npm install
cp .env.example .env
npm run dev
```

- **Frontend:** `http://127.0.0.1:5173` (Vite proxies `/api` to port `3001`)
- **Backend API:** `http://127.0.0.1:3001` (live global shelves work immediately with keyless Jikan/AniList/TVmaze/iTunes/Steam APIs; add `TMDB_API_KEY` and `RAWG_API_KEY` for full TMDB/RAWG catalogs)

### 2. Enable Supabase Cloud PostgreSQL + Realtime

1. Set `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `SUPABASE_URL`, and `SUPABASE_ANON_KEY` in `.env`.
2. Run [`supabase/migrations/001_mediavault_v2_schema.sql`](./supabase/migrations/001_mediavault_v2_schema.sql) for a fresh install.
3. If upgrading from an older v2 schema, run [`supabase/migrations/002_lightweight_media_cache.sql`](./supabase/migrations/002_lightweight_media_cache.sql) to drop heavy catalog columns from `media_cache` and add indexes.

See [SETUP.md](./SETUP.md) for full deployment instructions.

---

## Database Schema (Lightweight & Privacy-Safe)

16 RLS-protected tables in Supabase PostgreSQL:

- **Users & Social:** `profiles`, `friendships`
- **Lightweight Ref & Personal Vault:** `media_cache` *(6 fields only: `media_key`, `external_id`, `media_type`, `title`, `poster_url`, `release_year`)*, `user_library`, `diary_reviews`
- **Lists:** `custom_lists`, `list_collaborators`, `list_items`, `list_item_votes`
- **Live Feed & Alerts:** `activity_events`, `activity_reactions`, `activity_comments`, `recommendations`, `watch_polls`, `watch_poll_votes`, `notifications`

---

## Scripts & Testing

```bash
npm run dev          # Run Express API server (:3001) + Vite client (:5173) concurrently
npm run dev:server   # Run only the Express API server with hot reload (tsx watch)
npm run dev:client   # Run only the Vite client
npm run typecheck    # Type-check both client (tsconfig.json) and server (tsconfig.server.json)
npm test             # Run Vitest unit + Supertest backend integration tests
npm run build        # Type-check, build Vite client (dist/), and compile server (dist-server/)
npm start            # Run compiled production Express server serving dist/ + /api/*
```

---

## Branch & Milestone History

- `feat/01-foundation-and-design-system` — Vite + React + TS scaffold and v1-faithful CSS design system.
- `feat/02-supabase-backend-and-auth` — 16-table Supabase RLS/Realtime schema, auth flows, and profile privacy.
- `feat/03-migration-and-enrichment` — Non-destructive `localStorage` & `media-backup.json` importer + unit tests.
- `feat/04-discover-apis-and-details` — Multi-API adapter, universal search, Media Detail + YouTube trailers, Actor pages.
- `feat/05-profile-lists-and-analytics` — Favorite 4 showcase, Library/Diary tabs, custom/collaborative lists, Stats & Analytics.
- `feat/06-social-friend-zone-and-realtime` — Friends system, Activity Feed with reactions/spoiler comments, Recs Inbox, Taste Match %, Roulette/Polls, Notifications.
- `feat/07-posters-carousel-and-back-to-top` — Real Anime/Game preview posters, carousel arrows, Back to Top button.
- `docs/legendary-readme` — Comprehensive docs, spoiler shield feed fix, backup export, review/list deletion, backend parity.
- `feat/08-global-catalog-and-backend` — Node.js + Express + TypeScript backend (`server/` + `api/`), live Global Catalog (`/`) separated from `/profile` Personal Vault, Friends status overlay on `/media/:type/:id`, lightweight 6-field `media_cache` + migration `002`, and Supertest integration tests.
