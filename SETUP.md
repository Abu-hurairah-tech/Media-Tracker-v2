# MediaVault v2 — Setup & Free Deployment Guide

MediaVault v2 works **immediately out-of-the-box** in **Local Cloud Sandbox Mode** (with pre-seeded friends, live feeds, backup migration, and keyless Jikan/TVmaze/iTunes APIs) before you configure any keys. To enable real multi-user cloud accounts, PostgreSQL persistence, Realtime WebSockets, and full TMDB/RAWG catalogs on 100% free tiers, follow the steps below.

---

## 1. Local Development

```bash
npm install
cp .env.example .env
npm run dev
```

Open `http://127.0.0.1:5173`.

---

## 2. 100% Free Supabase Backend (Auth + PostgreSQL + Realtime + Storage)

1. Go to [supabase.com](https://supabase.com) and create a free project.
2. Open **SQL Editor** in your Supabase Dashboard, paste the full contents of `supabase/migrations/001_mediavault_v2_schema.sql`, and click **Run**.
   - This creates all 16 tables (`profiles`, `user_library`, `diary_reviews`, `custom_lists`, `list_collaborators`, `list_items`, `list_item_votes`, `friendships`, `activity_events`, `activity_reactions`, `activity_comments`, `recommendations`, `watch_polls`, `watch_poll_votes`, `notifications`, `media_cache`), Row-Level Security (RLS) policies, Realtime publications, and the `avatars` storage bucket.
3. In **Authentication → URL Configuration**, add your local URL (`http://127.0.0.1:5173`) and production URL (`https://your-app.vercel.app`) to **Redirect URLs**.
4. In **Project Settings → API**, copy:
   - **Project URL** → `VITE_SUPABASE_URL`
   - **anon public key** → `VITE_SUPABASE_ANON_KEY`

---

## 3. Free Media Metadata API Keys

| API | What It Powers | Where to Get a Free Key |
| :--- | :--- | :--- |
| **TMDB API (v3)** | Movies, TV Shows, Cast/Crew, Actor Bios, YouTube Trailers, Trending, Similar Titles | [themoviedb.org/settings/api](https://www.themoviedb.org/settings/api) → `VITE_TMDB_API_KEY` |
| **RAWG API** | Video Games, Platforms, Screenshots, Trailers, Developers | [rawg.io/apidocs](https://rawg.io/apidocs) → `VITE_RAWG_API_KEY` |
| **Jikan API v4** | Anime & Voice Actors | **No key needed** (enabled automatically) |
| **TVmaze & iTunes** | Keyless TV/Movie fallback | **No key needed** (enabled automatically) |
| **OMDb API (Optional)** | Extra movie metadata fallback | [omdbapi.com/apikey.aspx](https://www.omdbapi.com/apikey.aspx) → `VITE_OMDB_API_KEY` |

Paste your keys into `.env`:

```dotenv
VITE_SUPABASE_URL=https://xxxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
VITE_TMDB_API_KEY=your_tmdb_v3_key
VITE_RAWG_API_KEY=your_rawg_key
```

---

## 4. Migrating Your v1 Data (`media-backup.json`)

1. Sign in or create your `@username` account in MediaVault v2.
2. Click **Import Backup** in the top navigation bar (or the auto-detect banner if migrating on the same origin).
3. Either click **Import Detected Vault** or upload your `media-backup.json` file.
4. MediaVault v2 deduplicates your titles, preserves all dates/statuses/posters without ever modifying your old `localStorage`, and automatically enriches trailers, synopses, genres, backdrops, and cast in the background.

---

## 5. Free Hosting (Vercel or Netlify)

- **Vercel:** Import the GitHub repo, set Framework Preset to **Vite**, add your `VITE_*` environment variables, and deploy (`vercel.json` is already included for SPA routing).
- **Netlify:** Connect the GitHub repo with build command `npm run build` and publish directory `dist` (`public/_redirects` is already included for SPA routing).
