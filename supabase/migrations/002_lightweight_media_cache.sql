-- =============================================================================
-- MediaVault v2 — Migration 002: Lightweight media_cache for Database Efficiency
-- Drops heavy catalog-duplication columns so Supabase stores ONLY lightweight
-- metadata (title, poster URL, release year, external API ID) for user-interacted
-- items while the global catalog is fetched live from TMDB, RAWG, Jikan, TVmaze,
-- iTunes, AniList, and Steam.
-- =============================================================================

alter table public.media_cache
  add column if not exists release_year text not null default '';

alter table public.media_cache
  drop column if exists overview,
  drop column if exists backdrop_url,
  drop column if exists runtime_or_meta,
  drop column if exists community_score,
  drop column if exists youtube_trailer_key,
  drop column if exists genres,
  drop column if exists platforms,
  drop column if exists cast_crew,
  drop column if exists similar_keys;

alter table public.user_library
  add column if not exists release_year text not null default '';

create index if not exists idx_user_library_media_key on public.user_library (media_key);
create index if not exists idx_diary_reviews_media_key on public.diary_reviews (media_key);
