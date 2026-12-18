-- =============================================================================
-- MediaVault v2 — Complete Supabase PostgreSQL + RLS + Realtime Schema
-- =============================================================================
create extension if not exists pgcrypto;
create extension if not exists citext;

-- 1. PROFILES
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username citext unique not null,
  display_name text not null,
  avatar_url text not null default '',
  bio text not null default '',
  privacy_level text not null default 'public' check (privacy_level in ('public', 'friends_only')),
  favorite_four jsonb not null default '[]'::jsonb,
  invite_code text unique not null default encode(gen_random_bytes(5), 'hex'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. FRIENDSHIPS
create table if not exists public.friendships (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references public.profiles (id) on delete cascade,
  addressee_id uuid not null references public.profiles (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint friendships_no_self check (requester_id <> addressee_id)
);
create unique index if not exists friendships_pair_uniq
  on public.friendships (least(requester_id, addressee_id), greatest(requester_id, addressee_id));

-- Helper functions for RLS privacy enforcement
create or replace function public.are_friends(user_a uuid, user_b uuid)
returns boolean
language sql
stable
security definer
as $$
  select exists (
    select 1 from public.friendships f
    where f.status = 'accepted'
      and ((f.requester_id = user_a and f.addressee_id = user_b)
        or (f.requester_id = user_b and f.addressee_id = user_a))
  );
$$;

create or replace function public.can_view_profile(viewer_id uuid, target_id uuid)
returns boolean
language sql
stable
security definer
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = target_id
      and (
        p.id = viewer_id
        or p.privacy_level = 'public'
        or (viewer_id is not null and public.are_friends(viewer_id, p.id))
      )
  );
$$;

-- 3. MEDIA CACHE
create table if not exists public.media_cache (
  media_key text primary key,
  external_id text not null,
  media_type text not null check (media_type in ('Movie', 'TV-Show', 'Anime', 'Game')),
  title text not null,
  overview text not null default '',
  poster_url text not null default '',
  backdrop_url text not null default '',
  release_year text not null default '',
  runtime_or_meta text not null default '',
  community_score numeric(4, 2) not null default 0,
  youtube_trailer_key text not null default '',
  genres jsonb not null default '[]'::jsonb,
  platforms jsonb not null default '[]'::jsonb,
  cast_crew jsonb not null default '[]'::jsonb,
  similar_keys jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

-- 4. USER LIBRARY
create table if not exists public.user_library (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  media_key text not null references public.media_cache (media_key) on delete cascade,
  title text not null,
  media_type text not null check (media_type in ('Movie', 'TV-Show', 'Anime', 'Game')),
  status text not null check (status in ('Watching', 'Completed', 'Plan to Watch')),
  liked boolean not null default false,
  rating numeric(2, 1) check (rating is null or (rating >= 0.5 and rating <= 5.0 and mod((rating * 10)::int, 5) = 0)),
  date_added text not null,
  status_date text not null,
  img_url text not null default '',
  genres jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, media_key)
);

-- 5. DIARY & REVIEWS
create table if not exists public.diary_reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  media_key text not null references public.media_cache (media_key) on delete cascade,
  media_title text not null,
  media_type text not null check (media_type in ('Movie', 'TV-Show', 'Anime', 'Game')),
  poster_url text not null default '',
  rating numeric(2, 1) check (rating is null or (rating >= 0.5 and rating <= 5.0)),
  review_text text not null default '',
  has_spoilers boolean not null default false,
  rewatch_count integer not null default 0,
  logged_date text not null,
  created_at timestamptz not null default now()
);

-- 6. CUSTOM & COLLABORATIVE LISTS
create table if not exists public.custom_lists (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  title text not null,
  description text not null default '',
  is_public boolean not null default true,
  is_collaborative boolean not null default false,
  cloned_from_id uuid references public.custom_lists (id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.list_collaborators (
  list_id uuid not null references public.custom_lists (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role text not null default 'editor',
  added_at timestamptz not null default now(),
  primary key (list_id, user_id)
);

create table if not exists public.list_items (
  id uuid primary key default gen_random_uuid(),
  list_id uuid not null references public.custom_lists (id) on delete cascade,
  media_key text not null references public.media_cache (media_key) on delete cascade,
  added_by uuid not null references public.profiles (id) on delete cascade,
  note text not null default '',
  position integer not null default 0,
  created_at timestamptz not null default now(),
  unique (list_id, media_key)
);

create table if not exists public.list_item_votes (
  list_item_id uuid not null references public.list_items (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (list_item_id, user_id)
);

-- 7. ACTIVITY FEED, REACTIONS & THREADED SPOILER COMMENTS
create table if not exists public.activity_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  event_type text not null check (event_type in ('logged', 'rated', 'liked', 'reviewed', 'list_created', 'status_updated')),
  media_key text references public.media_cache (media_key) on delete set null,
  media_title text not null default '',
  media_type text,
  poster_url text not null default '',
  rating numeric(2, 1),
  summary text not null default '',
  has_spoilers boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.activity_reactions (
  event_id uuid not null references public.activity_events (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  emoji text not null check (emoji in ('🔥', '❤️', '🤯', '😂')),
  created_at timestamptz not null default now(),
  primary key (event_id, user_id, emoji)
);

create table if not exists public.activity_comments (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.activity_events (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  parent_comment_id uuid references public.activity_comments (id) on delete cascade,
  body text not null,
  has_spoilers boolean not null default false,
  created_at timestamptz not null default now()
);

-- 8. DIRECT TITLE RECOMMENDATIONS ("SUGGEST TO FRIEND")
create table if not exists public.recommendations (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references public.profiles (id) on delete cascade,
  recipient_id uuid not null references public.profiles (id) on delete cascade,
  media_key text not null references public.media_cache (media_key) on delete cascade,
  media_title text not null,
  media_type text not null,
  poster_url text not null default '',
  note text not null default '',
  status text not null default 'pending' check (status in ('pending', 'watchlisted', 'already_seen', 'replied')),
  reply_text text not null default '',
  created_at timestamptz not null default now()
);

-- 9. WATCH NIGHT POLLS
create table if not exists public.watch_polls (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references public.profiles (id) on delete cascade,
  title text not null,
  participant_ids jsonb not null default '[]'::jsonb,
  options jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.watch_poll_votes (
  poll_id uuid not null references public.watch_polls (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  option_media_key text not null,
  created_at timestamptz not null default now(),
  primary key (poll_id, user_id)
);

-- 10. REALTIME NOTIFICATIONS
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  actor_id uuid references public.profiles (id) on delete set null,
  notif_type text not null check (notif_type in ('friend_request', 'friend_accept', 'recommendation', 'comment', 'reaction', 'list_invite', 'watch_poll')),
  title text not null,
  body text not null default '',
  link text not null default '/',
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

-- =============================================================================
-- ROW-LEVEL SECURITY (RLS) POLICIES
-- =============================================================================
alter table public.profiles enable row level security;
alter table public.friendships enable row level security;
alter table public.media_cache enable row level security;
alter table public.user_library enable row level security;
alter table public.diary_reviews enable row level security;
alter table public.custom_lists enable row level security;
alter table public.list_collaborators enable row level security;
alter table public.list_items enable row level security;
alter table public.list_item_votes enable row level security;
alter table public.activity_events enable row level security;
alter table public.activity_reactions enable row level security;
alter table public.activity_comments enable row level security;
alter table public.recommendations enable row level security;
alter table public.watch_polls enable row level security;
alter table public.watch_poll_votes enable row level security;
alter table public.notifications enable row level security;

-- Profiles: public discovery by username, full details gated by privacy, owner edits own
create policy "profiles_select_all_basic" on public.profiles
  for select using (true);
create policy "profiles_insert_own" on public.profiles
  for insert with check (auth.uid() = id);
create policy "profiles_update_own" on public.profiles
  for update using (auth.uid() = id);

-- Media cache: readable by all, writable by authenticated users
create policy "media_cache_select" on public.media_cache for select using (true);
create policy "media_cache_upsert" on public.media_cache for insert with check (auth.uid() is not null);
create policy "media_cache_update" on public.media_cache for update using (auth.uid() is not null);

-- User library: visible if viewer can view profile; mutable only by owner
create policy "library_select" on public.user_library
  for select using (public.can_view_profile(auth.uid(), user_id));
create policy "library_insert_own" on public.user_library
  for insert with check (auth.uid() = user_id);
create policy "library_update_own" on public.user_library
  for update using (auth.uid() = user_id);
create policy "library_delete_own" on public.user_library
  for delete using (auth.uid() = user_id);

-- Diary reviews
create policy "reviews_select" on public.diary_reviews
  for select using (public.can_view_profile(auth.uid(), user_id));
create policy "reviews_insert_own" on public.diary_reviews
  for insert with check (auth.uid() = user_id);
create policy "reviews_delete_own" on public.diary_reviews
  for delete using (auth.uid() = user_id);

-- Friendships
create policy "friendships_select" on public.friendships
  for select using (auth.uid() = requester_id or auth.uid() = addressee_id);
create policy "friendships_insert" on public.friendships
  for insert with check (auth.uid() = requester_id);
create policy "friendships_update" on public.friendships
  for update using (auth.uid() = requester_id or auth.uid() = addressee_id);

-- Custom lists & collaborators
create policy "lists_select" on public.custom_lists
  for select using (
    is_public = true
    or owner_id = auth.uid()
    or exists (select 1 from public.list_collaborators lc where lc.list_id = id and lc.user_id = auth.uid())
  );
create policy "lists_insert_own" on public.custom_lists
  for insert with check (auth.uid() = owner_id);
create policy "lists_update_owner" on public.custom_lists
  for update using (auth.uid() = owner_id);
create policy "lists_delete_owner" on public.custom_lists
  for delete using (auth.uid() = owner_id);

create policy "list_collab_select" on public.list_collaborators for select using (true);
create policy "list_collab_manage" on public.list_collaborators
  for all using (exists (select 1 from public.custom_lists l where l.id = list_id and l.owner_id = auth.uid()));

create policy "list_items_select" on public.list_items for select using (true);
create policy "list_items_insert" on public.list_items
  for insert with check (
    exists (
      select 1 from public.custom_lists l
      where l.id = list_id
        and (l.owner_id = auth.uid() or (l.is_collaborative and exists (select 1 from public.list_collaborators lc where lc.list_id = l.id and lc.user_id = auth.uid())))
    )
  );
create policy "list_items_delete" on public.list_items
  for delete using (
    added_by = auth.uid() or exists (select 1 from public.custom_lists l where l.id = list_id and l.owner_id = auth.uid())
  );

create policy "list_votes_select" on public.list_item_votes for select using (true);
create policy "list_votes_own" on public.list_item_votes for all using (auth.uid() = user_id);

-- Activity feed, reactions, comments
create policy "activity_select" on public.activity_events
  for select using (public.can_view_profile(auth.uid(), user_id));
create policy "activity_insert_own" on public.activity_events
  for insert with check (auth.uid() = user_id);

create policy "reactions_select" on public.activity_reactions for select using (true);
create policy "reactions_own" on public.activity_reactions for all using (auth.uid() = user_id);

create policy "comments_select" on public.activity_comments for select using (true);
create policy "comments_insert_auth" on public.activity_comments for insert with check (auth.uid() = user_id);
create policy "comments_delete_own" on public.activity_comments for delete using (auth.uid() = user_id);

-- Recommendations
create policy "recs_select" on public.recommendations
  for select using (auth.uid() = sender_id or auth.uid() = recipient_id);
create policy "recs_insert" on public.recommendations
  for insert with check (auth.uid() = sender_id);
create policy "recs_update_recipient" on public.recommendations
  for update using (auth.uid() = recipient_id or auth.uid() = sender_id);

-- Watch polls
create policy "polls_select" on public.watch_polls for select using (true);
create policy "polls_insert" on public.watch_polls for insert with check (auth.uid() = creator_id);
create policy "poll_votes_select" on public.watch_poll_votes for select using (true);
create policy "poll_votes_own" on public.watch_poll_votes for all using (auth.uid() = user_id);

-- Notifications
create policy "notifs_select_own" on public.notifications for select using (auth.uid() = user_id);
create policy "notifs_update_own" on public.notifications for update using (auth.uid() = user_id);
create policy "notifs_insert_auth" on public.notifications for insert with check (auth.uid() is not null);

-- Auto-create profile on signup
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  base_username text;
begin
  base_username := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'username'), ''),
    split_part(new.email, '@', 1) || '_' || substr(new.id::text, 1, 4)
  );
  insert into public.profiles (id, username, display_name, avatar_url)
  values (
    new.id,
    lower(regexp_replace(base_username, '[^a-zA-Z0-9_]', '', 'g')),
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''), base_username),
    coalesce(new.raw_user_meta_data ->> 'avatar_url', '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- Storage bucket for user avatars
insert into storage.buckets (id, name, public)
values ('avatars', 'avatars', true)
on conflict (id) do nothing;

create policy "avatar_public_read" on storage.objects
  for select using (bucket_id = 'avatars');
create policy "avatar_auth_upload" on storage.objects
  for insert with check (bucket_id = 'avatars' and auth.uid() is not null);

-- Enable Realtime on interactive social tables
alter publication supabase_realtime add table
  public.friendships,
  public.activity_events,
  public.activity_reactions,
  public.activity_comments,
  public.recommendations,
  public.list_item_votes,
  public.watch_poll_votes,
  public.notifications;
