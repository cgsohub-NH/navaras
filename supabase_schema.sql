-- =============================================================================
-- NAVARAS – Campus Innovators | Supabase PostgreSQL Schema & RLS Policies
-- Run this script once in your Supabase Dashboard -> SQL Editor.
-- =============================================================================

-- Enable UUID generation (usually pre-enabled on Supabase)
create extension if not exists "pgcrypto";

-- -----------------------------------------------------------------------------
-- 1. PROFILES TABLE (Linked 1:1 to auth.users)
-- -----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '',
  branch text not null default '',
  year text not null default '',
  avatar_url text not null default '',
  created_at timestamptz not null default now()
);

-- Automatically create a profile row whenever a new user signs up
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, avatar_url)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', split_part(new.email, '@', 1), 'NAVARAS Student'),
    coalesce(new.raw_user_meta_data ->> 'avatar_url', '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- -----------------------------------------------------------------------------
-- 2. IDEAS TABLE
-- -----------------------------------------------------------------------------
create table if not exists public.ideas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null check (char_length(trim(title)) >= 3),
  description text not null check (char_length(trim(description)) >= 10),
  category text not null default 'Technology & Software',
  status text not null default 'approved' check (status in ('submitted', 'under_review', 'approved', 'in_development', 'completed', 'rejected')),
  votes_count integer not null default 0 check (votes_count >= 0),
  is_top_5_certified boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists ideas_created_at_idx on public.ideas (created_at desc);
create index if not exists ideas_category_idx on public.ideas (category);
create index if not exists ideas_user_id_idx on public.ideas (user_id);
create index if not exists ideas_votes_count_idx on public.ideas (votes_count desc);

-- -----------------------------------------------------------------------------
-- 3. IDEA VOTES TABLE (Unique vote per user per idea)
-- -----------------------------------------------------------------------------
create table if not exists public.idea_votes (
  id uuid primary key default gen_random_uuid(),
  idea_id uuid not null references public.ideas (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint idea_votes_unique_user_idea unique (idea_id, user_id)
);

create index if not exists idea_votes_idea_id_idx on public.idea_votes (idea_id);
create index if not exists idea_votes_user_id_idx on public.idea_votes (user_id);

-- Keep ideas.votes_count strictly synchronized via trigger
create or replace function public.sync_idea_votes_count()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    update public.ideas
       set votes_count = votes_count + 1
     where id = new.idea_id;
    return new;
  elsif tg_op = 'DELETE' then
    update public.ideas
       set votes_count = greatest(0, votes_count - 1)
     where id = old.idea_id;
    return old;
  end if;
  return null;
end;
$$;

drop trigger if exists on_idea_vote_change on public.idea_votes;
create trigger on_idea_vote_change
  after insert or delete on public.idea_votes
  for each row execute function public.sync_idea_votes_count();

-- -----------------------------------------------------------------------------
-- 4. ROW LEVEL SECURITY (RLS) POLICIES
-- -----------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.ideas enable row level security;
alter table public.idea_votes enable row level security;

-- PROFILES: anyone can view basic public innovator profiles; users manage their own row
drop policy if exists "Public profiles are viewable by everyone" on public.profiles;
create policy "Public profiles are viewable by everyone"
  on public.profiles for select
  using (true);

drop policy if exists "Users can insert their own profile" on public.profiles;
create policy "Users can insert their own profile"
  on public.profiles for insert
  to authenticated
  with check (auth.uid() = id);

drop policy if exists "Users can update their own profile" on public.profiles;
create policy "Users can update their own profile"
  on public.profiles for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- IDEAS: anyone can view ideas; only authenticated users can insert their own;
-- users can only update/delete their own ideas
drop policy if exists "Anyone can view ideas" on public.ideas;
create policy "Anyone can view ideas"
  on public.ideas for select
  using (true);

drop policy if exists "Authenticated users can insert their own ideas" on public.ideas;
create policy "Authenticated users can insert their own ideas"
  on public.ideas for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update their own ideas" on public.ideas;
create policy "Users can update their own ideas"
  on public.ideas for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete their own ideas" on public.ideas;
create policy "Users can delete their own ideas"
  on public.ideas for delete
  to authenticated
  using (auth.uid() = user_id);

-- IDEA VOTES: anyone can view votes; authenticated users can insert/delete only their own vote
drop policy if exists "Anyone can view idea votes" on public.idea_votes;
create policy "Anyone can view idea votes"
  on public.idea_votes for select
  using (true);

drop policy if exists "Authenticated users can insert their own votes" on public.idea_votes;
create policy "Authenticated users can insert their own votes"
  on public.idea_votes for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can remove their own votes" on public.idea_votes;
create policy "Users can remove their own votes"
  on public.idea_votes for delete
  to authenticated
  using (auth.uid() = user_id);

-- -----------------------------------------------------------------------------
-- 4. EVENTS TABLE (Optional live events count for Stats Card)
-- -----------------------------------------------------------------------------
create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(trim(title)) >= 2),
  description text not null default '',
  category text not null default 'Workshops',
  status text not null default 'upcoming' check (status in ('upcoming', 'ongoing', 'past')),
  event_date text not null default '',
  venue text not null default '',
  created_at timestamptz not null default now()
);

alter table public.events enable row level security;

drop policy if exists "Anyone can view events" on public.events;
create policy "Anyone can view events"
  on public.events for select
  using (true);

-- -----------------------------------------------------------------------------
-- 5. REALTIME PUBLICATION (keeps Stats Card & Ideas feed live)
-- -----------------------------------------------------------------------------
do $$
begin
  alter publication supabase_realtime add table public.profiles;
exception
  when duplicate_object then null;
end;
$$;

do $$
begin
  alter publication supabase_realtime add table public.ideas;
exception
  when duplicate_object then null;
end;
$$;

do $$
begin
  alter publication supabase_realtime add table public.idea_votes;
exception
  when duplicate_object then null;
end;
$$;

do $$
begin
  alter publication supabase_realtime add table public.events;
exception
  when duplicate_object then null;
end;
$$;
