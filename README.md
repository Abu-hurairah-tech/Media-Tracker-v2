# MediaVault v2

> **A Letterboxd-meets-Social-Club full-stack media tracking platform for Movies, TV Shows, Anime, and Video Games** — built with React 19, TypeScript, Vite 6, and Supabase while preserving MediaVault v1's dark and light aesthetics.

![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-6.1-646CFF?logo=vite&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-Auth%20%2B%20Postgres%20%2B%20Realtime-3ECF8E?logo=supabase&logoColor=white)
![Vitest](https://img.shields.io/badge/Vitest-3.0-6E9F18?logo=vitest&logoColor=white)

---

## Overview

**MediaVault v2** upgrades the original single-browser MediaVault v1 tracker into a multi-user, real-time social media club across **four media pillars**: **Movies, TV Shows, Anime, and Video Games**.

It runs **immediately out of the box** in **Local Cloud Sandbox Mode** (zero API keys required, complete with pre-seeded friends, live feeds, curated posters, keyless API fallbacks, and full backup migration), and switches seamlessly to **Supabase Cloud** (PostgreSQL + Row-Level Security + Realtime WebSockets + Avatar Storage) the moment you add your `.env` credentials.

---

## Features

### Discovery Hub & Multi-API Catalog
- **Featured Hero Banner** with genre chips, community star rating, Watchlist quick-action, and embedded YouTube trailer modal.
- **Horizontal Scrollable Shelves** with desktop/edge navigation arrows: *Trending This Week*, *Top Rated Cinema & TV*, *Popular Video Games*, and *Top Anime Picks*.
- **Category & Genre Filtering** across `Movie`, `TV-Show`, `Anime`, `Game`, and all discovered genres.
- **Universal Navbar Search** (`All`, `Movie`, `TV-Show`, `Anime`, `Game`, `Actors`, `@Users`) with instant `@username` handle detection, debounced queries, and ORB-safe poster fallbacks.
- **Multi-API Adapter (`src/services/mediaApi.ts`)**:
  - **TMDB v3** (optional key) for movies, TV shows, cast/crew, similar titles, and YouTube trailers.
  - **RAWG** (optional key) for video games, platforms, and playtime metadata.
  - **OMDb** (optional key) movie search fallback.
  - **Keyless Live Fallbacks**: **AniList GraphQL** & **Jikan v4** (Anime & Voice Actors), **TVmaze** (TV Shows & Actors), **iTunes Search** (Movies), and **CheapShark/Steam artwork** (Games).
  - Built-in **Curated Catalog** (`src/data/curatedCatalog.ts`) with real poster art and SVG fallbacks so every view looks sharp even offline.

### Media Detail & Cast/Creator Pages
- Cinematic backdrop hero, metadata badges, platform tags, and clickable genre filters.
- **Letterboxd-Style Controls**: Like toggle, Status (`Watchlist` / `Watching` or `Playing` / `Watched` or `Played`), half-star ratings (`0.5★`–`5.0★`), **Log / Review** diary modal (date, rewatch count, spoiler toggle), **Add to List**, **Suggest to Friend**, and inline YouTube trailer player.
- Scrollable **Cast, Voice Actors & Creators** shelf linking to dedicated `/person/:personId` profile pages with biography, metadata, and sortable/filterable filmography & voice credits.
- **Friends' Activity & Reviews** section with click-to-reveal **Spoiler Shields**.
- **Similar & Recommended Titles** carousel.

### Personal Vault, Lists & Analytics
- **Profile Page (`/vault` & `/u/:username`)** with avatar, bio, `Public` / `Friends-Only` privacy badge, **Favorite 4** pinned showcase (with searchable picker across your vault and catalog), and real-time updates.
- **Tabs**: `Vault`, `Liked`, `Watched / Played`, `Watchlist`, `Diary & Reviews`, `Lists`, and `Stats & Analytics`.
- **Full Inline Editing & Deletion** on Vault, Liked, Watched, and Watchlist cards, plus omni-filtering by title, media type, status, or date.
- **Diary Review Management**: spoiler-blurred reviews, rewatch counters, and owner review deletion.
- **Stats & Analytics Dashboard**: tracked totals, status & media-type counters, Favorite Genres breakdown bars, and `0.5★`–`5.0★` Rating Distribution histogram.
- **Custom & Collaborative Lists (`/lists` & `/lists/:listId`)**: public/private lists, collaborative editing queues with collaborator invites, item upvoting sorted by popularity, one-click **Clone List** (preserving `clonedFromId`), and owner **Delete List** confirmation.

### Social Club & Realtime Friend Zone
- **Friends Hub (`/friends`)**: `@username` search, incoming/outgoing friend requests, shareable invite links (`/friends?invite=<username>`), and accepted friends roster.
- **Live Activity Feed (`ActivityFeed.tsx`)**: real-time logs/ratings/reviews with emoji reactions (`🔥`, `❤️`, `🤯`, `😂`), threaded nested comments, and **click-to-reveal Spoiler Shields** on events, comments, and replies.
- **Recommendations Inbox (`/friends?tab=inbox`)**: receive direct title suggestions with personal notes and respond via **+ Add to Watchlist**, **Already Seen**, or a **Reply**.
- **Taste Match % (`TasteMatchPanel.tsx`)**: calculated compatibility ring combining rating proximity (68%) and genre cosine similarity (32%), surfacing *Titles You Both Love*, *Biggest Disagreements*, and *Shared Watchlist*.
- **Watch Night Picker (`/picker`)**: **Smart Roulette** prioritizing overlapping watchlists across selected friends with media-type/genre filters, plus **3-Option Watch Night Polls** enforcing distinct picks with live percentage tallies.
- **Realtime Notification Bell (`NotificationBell.tsx`)**: unread counter and live alerts for friend requests, accepted requests, recommendations, comments, reactions, collaborative list invites, and watch polls.

### Non-Destructive v1 Migration & Backup Import/Export
- **Strictly Read-Only Detection**: scans `localStorage.mediaVault` and `localStorage.mediaVaultTheme` without ever modifying or clearing MediaVault v1 keys.
- **Flexible Import (`MigrationModal.tsx`)**: auto-detect browser storage, upload `media-backup.json`, or load the bundled `public/media-backup.json` snapshot.
- **Deduplication & Auto-Enrichment**: normalizes v1 statuses, preserves `DD/MM/YYYY` dates and ratings, deduplicates against your existing library, and enriches metadata via `mediaApi` (automatically skipping per-item network calls for bulk imports over 20 items for instant restores).
- **Backup Export**: one-click **Export Backup** button on your Profile page downloads `media-backup.json` (version `2.0`), which round-trips cleanly through the importer.
- **Quick-Add to Vault**: preserves v1's autocomplete entry form under `/?tab=quickadd`.

### Dual-Mode Architecture & Polish
- Unified `backend` adapter (`src/services/backend.ts`) supporting both **Local Cloud Sandbox Mode** (with `BroadcastChannel` cross-tab sync) and **Supabase Cloud Mode** (with Postgres Realtime subscriptions).
- Dark & Light themes preserving MediaVault v1 aesthetics, responsive navbar, skeleton loading states, accessible modals, toast notifications, and a floating **Back to Top** button.

---

## Architecture

```mermaid
flowchart TD
    UI["React 19 SPA (Pages & Components)"]
    API["mediaApi Adapter (src/services/mediaApi.ts)"]
    BE["Unified Backend Adapter (src/services/backend.ts)"]
    SB["Supabase Cloud (Auth, Postgres + RLS, Realtime, Storage)"]
    LS["Local Cloud Sandbox (localStorage + BroadcastChannel)"]
    EXT["External Media APIs (TMDB, RAWG, OMDb, AniList, Jikan, TVmaze, iTunes, CheapShark)"]
    CUR["Curated Catalog & SVG Fallbacks"]

    UI --> API
    UI --> BE
    API --> EXT
    API --> CUR
    API --> BE
    BE -->|VITE_SUPABASE_* configured| SB
    BE -->|Default / No keys| LS
```

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| Frontend | React 19, TypeScript 5.7, Vite 6.1, React Router 7 |
| Styling | Custom CSS design system (`src/styles/tokens.css`, `src/styles/app.css`), Font Awesome 6.7, Lucide React |
| Backend (Cloud) | Supabase (`@supabase/supabase-js`) — Auth, PostgreSQL, RLS, Realtime, Storage |
| Backend (Local) | Pre-seeded Local Cloud Sandbox with `BroadcastChannel` realtime sync |
| Testing | Vitest 3.0 + jsdom |
| Hosting | Static SPA ready for Vercel (`vercel.json`) or Netlify (`public/_redirects`) |

---

## Repository Structure

```text
Media-Tracker-v2/
├── public/
│   ├── _redirects                    # Netlify SPA fallback
│   └── media-backup.json             # Bundled sample/v1 backup for instant testing
├── src/
│   ├── __tests__/
│   │   ├── migration.test.ts         # Backup parsing, export round-trip, bulk import & non-destructive migration tests
│   │   └── social.test.ts            # Taste Match, Roulette, Poll tally, review/list CRUD tests
│   ├── components/
│   │   ├── MediaCard.tsx             # Reusable poster card with inline edit/delete/like
│   │   ├── Navbar.tsx                # Top navigation + theme toggle + auth actions
│   │   ├── NavbarSearch.tsx          # Universal multi-tab search (@users, actors, media)
│   │   ├── NotificationBell.tsx      # Realtime notifications dropdown
│   │   ├── ProfileSettingsModal.tsx  # Display name, @username, bio, avatar upload, privacy
│   │   └── ui/                       # BackToTopButton, HorizontalCarousel, Modal, SkeletonCard, StarRating, ThemeContext, ToastContext
│   ├── context/
│   │   └── AuthContext.tsx           # Session management & auth actions
│   ├── data/
│   │   └── curatedCatalog.ts         # Curated Movies/TV/Anime/Games & People seed catalog
│   ├── features/
│   │   ├── analytics/                # StatsDashboard.tsx
│   │   ├── migration/                # MigrationModal.tsx, migrationEngine.ts (import + export)
│   │   └── social/                   # ActivityFeed.tsx, TasteMatchPanel.tsx
│   ├── lib/
│   │   └── supabase.ts               # Supabase client initialization & config detection
│   ├── pages/
│   │   ├── AuthPage.tsx              # Sign In / Sign Up / Password Reset + sandbox quick accounts
│   │   ├── FriendsPage.tsx           # Friends roster, requests, invite links, Recommendations Inbox
│   │   ├── HomeDiscoverPage.tsx      # Discover Hub, Friends Feed tab, Quick-Add tab
│   │   ├── ListDetailPage.tsx        # Collaborative queue, upvoting, clone & delete list
│   │   ├── ListsPage.tsx             # Public/private/collaborative list browser & creator
│   │   ├── MediaDetailPage.tsx       # Hero, trailer, ratings, diary modal, cast, reviews, suggest
│   │   ├── PersonDetailPage.tsx      # Actor/creator bio & filterable/sortable credits
│   │   ├── ProfilePage.tsx           # Favorite 4, Library/Diary/Lists/Stats tabs, Backup Export
│   │   └── WatchPickerPage.tsx       # Smart Roulette & 3-Option Watch Night Polls
│   ├── services/
│   │   ├── backend.ts                # Unified Supabase + Local Sandbox backend adapter
│   │   ├── mediaApi.ts               # Multi-API discovery, search, detail & enrichment service
│   │   └── sandboxSeed.ts            # Seeded sandbox users, library, reviews, lists & activity
│   ├── styles/                       # tokens.css & app.css
│   ├── types/models.ts               # Shared TypeScript interfaces
│   ├── utils/tasteMatch.ts           # Taste Match %, Roulette pool & Poll tally helpers
│   ├── App.tsx                       # App shell & route table
│   └── main.tsx                      # Entry point
├── supabase/
│   └── migrations/
│       └── 001_mediavault_v2_schema.sql  # 16 tables, RLS policies, signup trigger, avatars bucket, Realtime
├── .env.example
├── SETUP.md                          # Detailed setup & free deployment walkthrough
└── vercel.json                       # Vercel SPA rewrite rules
```

---

## Quick Start

### 1. Run Immediately in Local Cloud Sandbox Mode

```bash
npm install
npm run dev
```

Open `http://127.0.0.1:5173`. You can sign up for a new account or click one of the pre-seeded sandbox accounts (`@anya_forger`, `@kenji_cinema`, `@sara_plays`) on `/auth`.

### 2. Enable Full Supabase Cloud & External APIs

Copy `.env.example` to `.env` and fill in your free keys:

| Variable | Purpose | Required? |
| :--- | :--- | :--- |
| `VITE_SUPABASE_URL` | Supabase project URL (Auth, Postgres, Realtime, Storage) | Optional (activates Cloud Mode) |
| `VITE_SUPABASE_ANON_KEY` | Supabase anon public key | Optional (paired with URL) |
| `VITE_TMDB_API_KEY` | TMDB v3 key for Movies, TV Shows, Cast & Trailers | Optional (falls back to TVmaze/iTunes/Catalog) |
| `VITE_RAWG_API_KEY` | RAWG key for Video Games metadata | Optional (falls back to CheapShark/Steam/Catalog) |
| `VITE_OMDB_API_KEY` | OMDb fallback for movie search | Optional |

Then run `supabase/migrations/001_mediavault_v2_schema.sql` in your Supabase SQL Editor. See [SETUP.md](./SETUP.md) for full step-by-step instructions.

---

## Database Schema (Supabase PostgreSQL)

Defined in [`supabase/migrations/001_mediavault_v2_schema.sql`](./supabase/migrations/001_mediavault_v2_schema.sql) with **Row-Level Security (RLS)** enabled on all **16 tables**, an `on_auth_user_created` profile trigger, an `avatars` storage bucket, and **Supabase Realtime** publications:

| Category | Tables |
| :--- | :--- |
| **Users & Social Graph** | `profiles`, `friendships` |
| **Media & Library** | `media_cache`, `user_library`, `diary_reviews` |
| **Lists** | `custom_lists`, `list_collaborators`, `list_items`, `list_item_votes` |
| **Live Feed** | `activity_events`, `activity_reactions`, `activity_comments` |
| **Discovery & Alerts** | `recommendations`, `watch_polls`, `watch_poll_votes`, `notifications` |

Helper SQL functions `public.are_friends(user_a, user_b)` and `public.can_view_profile(viewer_id, target_id)` enforce `public` vs. `friends_only` privacy directly at the database layer.

---

## Scripts & Testing

```bash
npm run dev        # Start Vite dev server on port 5173
npm run typecheck  # Type-check with TypeScript (tsc --noEmit)
npm test           # Run Vitest unit test suite
npm run build      # Type-check and build production bundle to dist/
npm run preview    # Preview production build on port 4173
```

---

## Free Deployment

- **Vercel**: Import this repository with Framework Preset **Vite**, configure your `VITE_*` environment variables, and deploy (`vercel.json` handles SPA routing).
- **Netlify**: Set build command to `npm run build` and publish directory to `dist` (`public/_redirects` handles SPA routing).

---

## Milestone Branches

- `feat/01-foundation-and-design-system` — Vite + React + TypeScript scaffold, `SETUP.md`, and v1-faithful CSS design system.
- `feat/02-supabase-backend-and-auth` — 16-table Supabase RLS/Realtime schema, dual-mode backend adapter, auth flows, and profile privacy settings.
- `feat/03-migration-and-enrichment` — Non-destructive `localStorage` & `media-backup.json` importer with API auto-enrichment and unit tests.
- `feat/04-discover-apis-and-details` — Multi-API adapter, universal search, Discover Hub, Media Detail + YouTube trailers, and Actor profile pages.
- `feat/05-profile-lists-and-analytics` — Favorite 4 showcase, Library/Diary tabs, custom & collaborative lists with upvotes, and Stats & Analytics charts.
- `feat/06-social-friend-zone-and-realtime` — Friends system, Live Activity Feed with reactions/spoiler comments, Recommendations Inbox, Taste Match %, Roulette/Polls, Bell Notifications, and QA fixes.
- `feat/07-posters-carousel-and-back-to-top` — Real Anime & Game preview posters, horizontal carousel navigation arrows, and Back to Top button.
- `docs/legendary-readme` — Comprehensive README documentation, spoiler shield fix on feed events, backup JSON export, list/review deletion, Favorite 4 search & vault merge, Supabase backend parity, and bulk-import index-shift fix.
