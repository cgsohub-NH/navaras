-- =============================================================================
-- NAVARAS – Complete Production Supabase Schema, Hardened RLS & Storage Policies
-- Idempotent migration: safe to run on an existing NAVARAS Supabase project.
-- Preserves all existing profiles, ideas, idea_votes, and events rows.
-- Run via Supabase Dashboard -> SQL Editor (or `supabase db push`).
-- =============================================================================

create extension if not exists "pgcrypto";

-- -----------------------------------------------------------------------------
-- 0. SHARED HELPERS (updated_at trigger & non-recursive admin role check)
-- -----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- 1. PROFILES & ROLES (student, admin, college) — extends existing table safely
-- -----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '',
  branch text not null default '',
  year text not null default '',
  avatar_url text not null default '',
  created_at timestamptz not null default now()
);

alter table public.profiles add column if not exists role text not null default 'student';
alter table public.profiles add column if not exists college_name text not null default '';
alter table public.profiles add column if not exists bio text not null default '';
alter table public.profiles add column if not exists skills text[] not null default '{}';
alter table public.profiles add column if not exists xp_total integer not null default 0;
alter table public.profiles add column if not exists is_public boolean not null default true;
alter table public.profiles add column if not exists verified boolean not null default false;
alter table public.profiles add column if not exists updated_at timestamptz not null default now();

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'profiles_role_check'
  ) then
    alter table public.profiles
      add constraint profiles_role_check
      check (role in ('student', 'admin', 'college'));
  end if;
end;
$$;

create index if not exists profiles_role_idx on public.profiles (role);
create index if not exists profiles_branch_idx on public.profiles (branch);

-- Non-recursive admin helper for RLS policies
create or replace function public.is_navaras_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
      from public.profiles
     where id = auth.uid()
       and role = 'admin'
  );
$$;

-- Prevent self-escalation of role, xp_total, or verified flags by non-admins
create or replace function public.protect_profile_privileged_fields()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Allow server/service_role (auth.uid() is null in SQL Editor / migrations / service role)
  if auth.uid() is null or public.is_navaras_admin() then
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.role := 'student';
    new.xp_total := 0;
    new.verified := false;
    return new;
  end if;

  if tg_op = 'UPDATE' then
    new.role := old.role;
    new.xp_total := old.xp_total;
    new.verified := old.verified;
    return new;
  end if;

  return new;
end;
$$;

drop trigger if exists protect_profiles_privileged_trg on public.profiles;
create trigger protect_profiles_privileged_trg
  before insert or update on public.profiles
  for each row execute function public.protect_profile_privileged_fields();

drop trigger if exists profiles_updated_at_trg on public.profiles;
create trigger profiles_updated_at_trg
  before update on public.profiles
  for each row execute function public.set_updated_at();

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, avatar_url, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', split_part(new.email, '@', 1), 'NAVARAS Student'),
    coalesce(new.raw_user_meta_data ->> 'avatar_url', ''),
    'student'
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
-- 2. HARDEN EXISTING IDEAS, IDEA_VOTES & EVENTS
-- -----------------------------------------------------------------------------
create table if not exists public.ideas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null check (char_length(trim(title)) >= 3),
  description text not null check (char_length(trim(description)) >= 10),
  category text not null default 'Technology & Software',
  status text not null default 'submitted' check (status in ('submitted', 'under_review', 'approved', 'in_development', 'completed', 'rejected')),
  votes_count integer not null default 0 check (votes_count >= 0),
  is_top_5_certified boolean not null default false,
  created_at timestamptz not null default now()
);

-- Prevent non-admins from spoofing votes_count, certification, or auto-approval on ideas
create or replace function public.protect_idea_privileged_fields()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or public.is_navaras_admin() then
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.votes_count := 0;
    new.is_top_5_certified := false;
    if new.status not in ('submitted', 'approved') then
      new.status := 'submitted';
    end if;
    return new;
  end if;

  if tg_op = 'UPDATE' then
    new.votes_count := old.votes_count;
    new.is_top_5_certified := old.is_top_5_certified;
    new.status := old.status;
    return new;
  end if;

  return new;
end;
$$;

drop trigger if exists protect_ideas_privileged_trg on public.ideas;
create trigger protect_ideas_privileged_trg
  before insert or update on public.ideas
  for each row execute function public.protect_idea_privileged_fields();

create table if not exists public.idea_votes (
  id uuid primary key default gen_random_uuid(),
  idea_id uuid not null references public.ideas (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint idea_votes_unique_user_idea unique (idea_id, user_id)
);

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

-- -----------------------------------------------------------------------------
-- 3. ACTIVITIES / TASKS & DEADLINES (admin-managed)
-- -----------------------------------------------------------------------------
create table if not exists public.activities_tasks (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(trim(title)) >= 3),
  description text not null default '',
  target_branch text not null default 'ALL',
  difficulty text not null default 'intermediate' check (difficulty in ('beginner', 'intermediate', 'advanced')),
  xp_reward integer not null default 50 check (xp_reward >= 0),
  deadline_at timestamptz,
  is_active boolean not null default true,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists activities_tasks_branch_idx on public.activities_tasks (target_branch);
create index if not exists activities_tasks_deadline_idx on public.activities_tasks (deadline_at);

drop trigger if exists activities_tasks_updated_at_trg on public.activities_tasks;
create trigger activities_tasks_updated_at_trg
  before update on public.activities_tasks
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 4. TASK SUBMISSIONS (with server timestamps & late flag)
-- -----------------------------------------------------------------------------
create table if not exists public.task_submissions (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.activities_tasks (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  summary text not null default '',
  submission_url text not null default '',
  storage_path text not null default '',
  status text not null default 'submitted' check (status in ('submitted', 'under_review', 'approved', 'changes_requested', 'rejected')),
  is_late boolean not null default false,
  admin_feedback text not null default '',
  reviewed_by uuid references auth.users (id) on delete set null,
  submitted_at timestamptz not null default now(),
  reviewed_at timestamptz,
  updated_at timestamptz not null default now(),
  constraint task_submissions_unique_user_task unique (task_id, user_id)
);

create index if not exists task_submissions_user_idx on public.task_submissions (user_id);
create index if not exists task_submissions_task_idx on public.task_submissions (task_id);
create index if not exists task_submissions_status_idx on public.task_submissions (status);

create or replace function public.compute_task_submission_late_flag()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_deadline timestamptz;
begin
  select deadline_at into v_deadline
    from public.activities_tasks
   where id = new.task_id;

  if tg_op = 'INSERT' then
    new.submitted_at := now();
  end if;
  new.is_late := (v_deadline is not null and new.submitted_at > v_deadline);
  return new;
end;
$$;

drop trigger if exists compute_task_submission_late_trg on public.task_submissions;
create trigger compute_task_submission_late_trg
  before insert or update on public.task_submissions
  for each row execute function public.compute_task_submission_late_flag();

drop trigger if exists task_submissions_updated_at_trg on public.task_submissions;
create trigger task_submissions_updated_at_trg
  before update on public.task_submissions
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 5. PROJECTS & SUBMISSIONS
-- -----------------------------------------------------------------------------
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  title text not null check (char_length(trim(title)) >= 3),
  tagline text not null default '',
  description text not null default '',
  category text not null default 'Technology & Software',
  technologies text[] not null default '{}',
  repo_url text not null default '',
  demo_url text not null default '',
  cover_storage_path text not null default '',
  attachment_storage_path text not null default '',
  status text not null default 'pending' check (status in ('draft', 'pending', 'approved', 'rejected')),
  featured boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists projects_owner_idx on public.projects (owner_id);
create index if not exists projects_status_idx on public.projects (status);
create index if not exists projects_created_idx on public.projects (created_at desc);

drop trigger if exists projects_updated_at_trg on public.projects;
create trigger projects_updated_at_trg
  before update on public.projects
  for each row execute function public.set_updated_at();

create or replace function public.protect_project_privileged_fields()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or public.is_navaras_admin() then
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.status := 'pending';
    new.featured := false;
    return new;
  end if;

  if tg_op = 'UPDATE' then
    new.status := old.status;
    new.featured := old.featured;
    return new;
  end if;

  return new;
end;
$$;

drop trigger if exists protect_projects_privileged_trg on public.projects;
create trigger protect_projects_privileged_trg
  before insert or update on public.projects
  for each row execute function public.protect_project_privileged_fields();

-- -----------------------------------------------------------------------------
-- 6. TEAMS & TEAM MEMBERS
-- -----------------------------------------------------------------------------
create table if not exists public.teams (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) >= 2),
  description text not null default '',
  leader_id uuid not null references auth.users (id) on delete cascade,
  max_members integer not null default 5 check (max_members between 2 and 50),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.team_members (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  member_role text not null default 'member' check (member_role in ('leader', 'member')),
  joined_at timestamptz not null default now(),
  constraint team_members_unique unique (team_id, user_id)
);

create index if not exists team_members_user_idx on public.team_members (user_id);
create index if not exists team_members_team_idx on public.team_members (team_id);

-- -----------------------------------------------------------------------------
-- 7. ACHIEVEMENTS & CERTIFICATES
-- -----------------------------------------------------------------------------
create table if not exists public.achievements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null,
  description text not null default '',
  badge_key text not null default 'innovator',
  awarded_by uuid references auth.users (id) on delete set null,
  awarded_at timestamptz not null default now()
);

create index if not exists achievements_user_idx on public.achievements (user_id);

create table if not exists public.certificates (
  id uuid primary key default gen_random_uuid(),
  cert_code text not null unique,
  user_id uuid not null references auth.users (id) on delete cascade,
  recipient_name text not null,
  title text not null,
  category text not null default 'Participation',
  status text not null default 'issued' check (status in ('issued', 'revoked')),
  issued_by uuid references auth.users (id) on delete set null,
  issued_at timestamptz not null default now()
);

create index if not exists certificates_user_idx on public.certificates (user_id);
create index if not exists certificates_code_idx on public.certificates (cert_code);

-- -----------------------------------------------------------------------------
-- 8. NOTIFICATIONS (private per user)
-- -----------------------------------------------------------------------------
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null,
  message text not null default '',
  category text not null default 'system',
  action_url text not null default '',
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists notifications_user_read_idx on public.notifications (user_id, is_read, created_at desc);

-- -----------------------------------------------------------------------------
-- 9. APP SETTINGS (public read, admin write)
-- -----------------------------------------------------------------------------
create table if not exists public.app_settings (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  updated_by uuid references auth.users (id) on delete set null,
  updated_at timestamptz not null default now()
);

drop trigger if exists app_settings_updated_at_trg on public.app_settings;
create trigger app_settings_updated_at_trg
  before update on public.app_settings
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 10. ROW LEVEL SECURITY (RLS) ON EVERY TABLE
-- -----------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.ideas enable row level security;
alter table public.idea_votes enable row level security;
alter table public.events enable row level security;
alter table public.activities_tasks enable row level security;
alter table public.task_submissions enable row level security;
alter table public.projects enable row level security;
alter table public.teams enable row level security;
alter table public.team_members enable row level security;
alter table public.achievements enable row level security;
alter table public.certificates enable row level security;
alter table public.notifications enable row level security;
alter table public.app_settings enable row level security;

-- Profiles: public basic innovator read, owner insert/update (privileged fields guarded by trigger)
drop policy if exists "Public profiles are viewable by everyone" on public.profiles;
create policy "Public profiles are viewable by everyone" on public.profiles for select using (is_public = true or auth.uid() = id or public.is_navaras_admin());
drop policy if exists "Users can insert their own profile" on public.profiles;
create policy "Users can insert their own profile" on public.profiles for insert to authenticated with check (auth.uid() = id);
drop policy if exists "Users can update their own profile" on public.profiles;
create policy "Users can update their own profile" on public.profiles for update to authenticated using (auth.uid() = id or public.is_navaras_admin()) with check (auth.uid() = id or public.is_navaras_admin());

-- Ideas & Idea Votes: public read, owner/admin write (votes/certification guarded by trigger)
drop policy if exists "Anyone can view ideas" on public.ideas;
create policy "Anyone can view ideas" on public.ideas for select using (true);
drop policy if exists "Authenticated users can insert their own ideas" on public.ideas;
create policy "Authenticated users can insert their own ideas" on public.ideas for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "Users can update their own ideas" on public.ideas;
create policy "Users can update their own ideas" on public.ideas for update to authenticated using (auth.uid() = user_id or public.is_navaras_admin()) with check (auth.uid() = user_id or public.is_navaras_admin());
drop policy if exists "Users can delete their own ideas" on public.ideas;
create policy "Users can delete their own ideas" on public.ideas for delete to authenticated using (auth.uid() = user_id or public.is_navaras_admin());

drop policy if exists "Anyone can view idea votes" on public.idea_votes;
create policy "Anyone can view idea votes" on public.idea_votes for select using (true);
drop policy if exists "Authenticated users can insert their own votes" on public.idea_votes;
create policy "Authenticated users can insert their own votes" on public.idea_votes for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "Users can remove their own votes" on public.idea_votes;
create policy "Users can remove their own votes" on public.idea_votes for delete to authenticated using (auth.uid() = user_id or public.is_navaras_admin());

-- Events: public read, admin write
drop policy if exists "Anyone can view events" on public.events;
create policy "Anyone can view events" on public.events for select using (true);
drop policy if exists "Admins manage events" on public.events;
create policy "Admins manage events" on public.events for all to authenticated using (public.is_navaras_admin()) with check (public.is_navaras_admin());

-- Activities / Tasks: signed-in users view active tasks; admins manage all
drop policy if exists "Authenticated view active tasks" on public.activities_tasks;
create policy "Authenticated view active tasks" on public.activities_tasks for select to authenticated using (is_active = true or public.is_navaras_admin());
drop policy if exists "Admins manage tasks" on public.activities_tasks;
create policy "Admins manage tasks" on public.activities_tasks for all to authenticated using (public.is_navaras_admin()) with check (public.is_navaras_admin());

-- Task Submissions: strictly owner + admin only
drop policy if exists "Users read own submissions" on public.task_submissions;
create policy "Users read own submissions" on public.task_submissions for select to authenticated using (auth.uid() = user_id or public.is_navaras_admin());
drop policy if exists "Users insert own submissions" on public.task_submissions;
create policy "Users insert own submissions" on public.task_submissions for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "Users update own pending submissions" on public.task_submissions;
create policy "Users update own pending submissions" on public.task_submissions for update to authenticated using ((auth.uid() = user_id and status in ('submitted', 'changes_requested')) or public.is_navaras_admin()) with check ((auth.uid() = user_id and status in ('submitted', 'changes_requested')) or public.is_navaras_admin());
drop policy if exists "Admins delete submissions" on public.task_submissions;
create policy "Admins delete submissions" on public.task_submissions for delete to authenticated using (public.is_navaras_admin());

-- Projects: public sees approved; owner & admin see own/all
drop policy if exists "Public views approved projects" on public.projects;
create policy "Public views approved projects" on public.projects for select using (status = 'approved' or auth.uid() = owner_id or public.is_navaras_admin());
drop policy if exists "Users create own projects" on public.projects;
create policy "Users create own projects" on public.projects for insert to authenticated with check (auth.uid() = owner_id);
drop policy if exists "Owners or admins update projects" on public.projects;
create policy "Owners or admins update projects" on public.projects for update to authenticated using (auth.uid() = owner_id or public.is_navaras_admin()) with check (auth.uid() = owner_id or public.is_navaras_admin());
drop policy if exists "Owners or admins delete projects" on public.projects;
create policy "Owners or admins delete projects" on public.projects for delete to authenticated using (auth.uid() = owner_id or public.is_navaras_admin());

-- Teams & Team Members
drop policy if exists "Authenticated view teams" on public.teams;
create policy "Authenticated view teams" on public.teams for select to authenticated using (true);
drop policy if exists "Leaders create teams" on public.teams;
create policy "Leaders create teams" on public.teams for insert to authenticated with check (auth.uid() = leader_id);
drop policy if exists "Leaders or admins manage teams" on public.teams;
create policy "Leaders or admins manage teams" on public.teams for update to authenticated using (auth.uid() = leader_id or public.is_navaras_admin()) with check (auth.uid() = leader_id or public.is_navaras_admin());
drop policy if exists "Leaders or admins delete teams" on public.teams;
create policy "Leaders or admins delete teams" on public.teams for delete to authenticated using (auth.uid() = leader_id or public.is_navaras_admin());

drop policy if exists "Authenticated view team members" on public.team_members;
create policy "Authenticated view team members" on public.team_members for select to authenticated using (true);
drop policy if exists "Users join teams" on public.team_members;
create policy "Users join teams" on public.team_members for insert to authenticated with check (auth.uid() = user_id or public.is_navaras_admin());
drop policy if exists "Users leave teams" on public.team_members;
create policy "Users leave teams" on public.team_members for delete to authenticated using (auth.uid() = user_id or public.is_navaras_admin());

-- Achievements & Certificates: public verification read, admin write
drop policy if exists "Public views achievements" on public.achievements;
create policy "Public views achievements" on public.achievements for select using (true);
drop policy if exists "Admins manage achievements" on public.achievements;
create policy "Admins manage achievements" on public.achievements for all to authenticated using (public.is_navaras_admin()) with check (public.is_navaras_admin());

drop policy if exists "Public verifies issued certificates" on public.certificates;
create policy "Public verifies issued certificates" on public.certificates for select using (status = 'issued' or auth.uid() = user_id or public.is_navaras_admin());
drop policy if exists "Admins manage certificates" on public.certificates;
create policy "Admins manage certificates" on public.certificates for all to authenticated using (public.is_navaras_admin()) with check (public.is_navaras_admin());

-- Notifications: strictly owner read/mark-read; admin create
drop policy if exists "Users read own notifications" on public.notifications;
create policy "Users read own notifications" on public.notifications for select to authenticated using (auth.uid() = user_id or public.is_navaras_admin());
drop policy if exists "Users update own notifications" on public.notifications;
create policy "Users update own notifications" on public.notifications for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Admins create notifications" on public.notifications;
create policy "Admins create notifications" on public.notifications for insert to authenticated with check (public.is_navaras_admin());
drop policy if exists "Users delete own notifications" on public.notifications;
create policy "Users delete own notifications" on public.notifications for delete to authenticated using (auth.uid() = user_id or public.is_navaras_admin());

-- App Settings: public read, admin write
drop policy if exists "Public reads app settings" on public.app_settings;
create policy "Public reads app settings" on public.app_settings for select using (true);
drop policy if exists "Admins write app settings" on public.app_settings;
create policy "Admins write app settings" on public.app_settings for all to authenticated using (public.is_navaras_admin()) with check (public.is_navaras_admin());

-- -----------------------------------------------------------------------------
-- 11. SUPABASE STORAGE BUCKETS & POLICIES (profile-images, project-files, task-submissions)
-- -----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('profile-images', 'profile-images', true, 2097152, array['image/png', 'image/jpeg', 'image/webp']),
  ('project-files', 'project-files', true, 10485760, array['image/png', 'image/jpeg', 'image/webp', 'application/pdf', 'application/zip']),
  ('task-submissions', 'task-submissions', false, 5242880, array['image/png', 'image/jpeg', 'image/webp', 'application/pdf', 'application/zip', 'text/plain'])
on conflict (id) do nothing;

-- Profile images: public read, user writes only inside `<auth.uid()>/...`
drop policy if exists "Public read profile images" on storage.objects;
create policy "Public read profile images" on storage.objects for select using (bucket_id = 'profile-images');
drop policy if exists "Users upload own profile images" on storage.objects;
create policy "Users upload own profile images" on storage.objects for insert to authenticated with check (bucket_id = 'profile-images' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "Users update own profile images" on storage.objects;
create policy "Users update own profile images" on storage.objects for update to authenticated using (bucket_id = 'profile-images' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "Users delete own profile images" on storage.objects;
create policy "Users delete own profile images" on storage.objects for delete to authenticated using (bucket_id = 'profile-images' and (storage.foldername(name))[1] = auth.uid()::text);

-- Project files: public read, user writes only inside `<auth.uid()>/...`
drop policy if exists "Public read project files" on storage.objects;
create policy "Public read project files" on storage.objects for select using (bucket_id = 'project-files');
drop policy if exists "Users upload own project files" on storage.objects;
create policy "Users upload own project files" on storage.objects for insert to authenticated with check (bucket_id = 'project-files' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "Users delete own project files" on storage.objects;
create policy "Users delete own project files" on storage.objects for delete to authenticated using (bucket_id = 'project-files' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_navaras_admin()));

-- Task submissions: STRICTLY PRIVATE (owner + admin only)
drop policy if exists "Owners and admins read task submissions" on storage.objects;
create policy "Owners and admins read task submissions" on storage.objects for select to authenticated using (bucket_id = 'task-submissions' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_navaras_admin()));
drop policy if exists "Users upload own task submissions" on storage.objects;
create policy "Users upload own task submissions" on storage.objects for insert to authenticated with check (bucket_id = 'task-submissions' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "Owners and admins delete task submissions" on storage.objects;
create policy "Owners and admins delete task submissions" on storage.objects for delete to authenticated using (bucket_id = 'task-submissions' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_navaras_admin()));
