# MediaVault v2 — Setup & Free Deployment Guide

MediaVault v2 features a **Letterboxd-style Global Catalog (`/`) vs. Personal Profile (`/profile` & `/u/:username`)** architecture with a real **Node.js + Express + TypeScript backend** (`server/`).

It works **immediately out-of-the-box** with live keyless global APIs (**Jikan v4, AniList GraphQL, TVmaze, iTunes RSS, CheapShark/Steam**) and a persistent server store (`server/data/mediavault-db.json`). Add free **TMDB**, **RAWG**, and **Supabase** keys in `.env` for the full multi-user cloud stack.

---

## 1. Local Development (Client + Express Backend)

```bash
npm install
cp .env.example .env
npm run dev
```

- Frontend (Vite): `http://127.0.0.1:5173` (proxies `/api` → `http://127.0.0.1:3001`)
- Backend API (Express + TypeScript): `http://127.0.0.1:3001`
- Health check: `http://127.0.0.1:3001/api/health`

To run the production build locally:

```bash
npm run build
npm start
```

---

## 2. 100% Free Supabase Backend (Auth + PostgreSQL + Realtime + Storage)

1. Create a free project at [supabase.com](https://supabase.com).
2. In **SQL Editor**:
   - For a **fresh project**, run `supabase/migrations/001_mediavault_v2_schema.sql`.
   - For an **existing MediaVault v2 project**, run `supabase/migrations/002_lightweight_media_cache.sql` to convert `media_cache` to lightweight-only columns (`media_key`, `external_id`, `media_type`, `title`, `poster_url`, `release_year`, `updated_at`) and add lookup indexes.
3. In **Authentication → URL Configuration**, add `http://127.0.0.1:5173` and your production URL to **Redirect URLs**.
4. In **Project Settings → API**, copy your **Project URL** and **anon public key** into `.env`:

```dotenv
SUPABASE_URL=https://xxxx.supabase.co
SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
VITE_SUPABASE_URL=https://xxxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

---

## 3. Free Global Media Catalog API Keys

| API | What It Powers | Env Var (Server / Optional Client) |
| :--- | :--- | :--- |
| **TMDB API (v3)** | Global Movies, TV Shows, Cast/Crew, Trailers, Trending, Similar Titles | `TMDB_API_KEY` (and optional `VITE_TMDB_API_KEY`) |
| **RAWG API** | Global Video Games, Platforms, Developers, Screenshots | `RAWG_API_KEY` (and optional `VITE_RAWG_API_KEY`) |
| **OMDb API (Optional)** | Extra movie metadata fallback | `OMDB_API_KEY` (and optional `VITE_OMDB_API_KEY`) |
| **Jikan v4 & AniList** | Global Anime, Voice Actors, Studios, Banners, Trailers | **No key needed** (live automatically) |
| **TVmaze, iTunes RSS & Steam** | Keyless global TV, Movie & Game catalog fallbacks | **No key needed** (live automatically) |

---

## 4. Migrating Your v1 Data (`media-backup.json`)

1. Sign in or create your `@username` account.
2. Open **Profile / My Vault** (`/profile`).
3. Click **Import Backup** (or use the read-only auto-detect banner if migrating on the same browser origin).
4. MediaVault v2 deduplicates titles, preserves original dates/statuses/posters without modifying old `localStorage`, and keeps imported items strictly inside your personal Profile/Vault—never cluttering the global `/` Discover screen.

---

## 5. Free Hosting (Vercel or Netlify)

- **Vercel:** Import the GitHub repo, set your environment variables (`TMDB_API_KEY`, `RAWG_API_KEY`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, etc.), and deploy. `vercel.json` routes `/api/*` to `api/index.ts` and everything else to the Vite SPA.
- **Netlify:** Connect with build command `npm run build` and publish directory `dist` (`public/_redirects` handles SPA routing).
