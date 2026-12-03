-- CVForge schema: tables, constraints, indexes, triggers.
-- All user-owned tables carry user_id (directly or via an ownership-checked parent).

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- Helper: updated_at trigger
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- resume_templates (reference data, readable by authenticated users)
-- ---------------------------------------------------------------------------
create table public.resume_templates (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80),
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  description text not null default '',
  category text not null default 'professional',
  preview_image text,
  configuration jsonb not null default '{}'::jsonb,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- profiles (1:1 with auth.users)
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '' check (char_length(full_name) <= 120),
  professional_title text not null default '' check (char_length(professional_title) <= 120),
  email text not null default '' check (char_length(email) <= 254),
  phone text not null default '' check (char_length(phone) <= 40),
  location text not null default '' check (char_length(location) <= 120),
  address text not null default '' check (char_length(address) <= 240),
  linkedin_url text not null default '' check (char_length(linkedin_url) <= 300),
  github_url text not null default '' check (char_length(github_url) <= 300),
  portfolio_url text not null default '' check (char_length(portfolio_url) <= 300),
  website_url text not null default '' check (char_length(website_url) <= 300),
  professional_summary text not null default '' check (char_length(professional_summary) <= 3000),
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- profile_items: repeatable career records (education, experience, ...)
-- ---------------------------------------------------------------------------
create table public.profile_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  section text not null check (section in (
    'education', 'experience', 'project', 'skill', 'language',
    'certification', 'award', 'publication', 'volunteer',
    'organization', 'course', 'achievement'
  )),
  position integer not null default 0 check (position >= 0),
  data jsonb not null default '{}'::jsonb check (pg_column_size(data) <= 20000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index profile_items_user_section_idx on public.profile_items (user_id, section, position);

create trigger profile_items_set_updated_at
  before update on public.profile_items
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- resumes
-- ---------------------------------------------------------------------------
create table public.resumes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  target_position text not null default '' check (char_length(target_position) <= 120),
  target_company text not null default '' check (char_length(target_company) <= 120),
  template_id uuid references public.resume_templates (id) on delete set null,
  language text not null default 'en' check (language in ('en', 'id')),
  content jsonb not null default '{}'::jsonb check (pg_column_size(content) <= 400000),
  settings jsonb not null default '{}'::jsonb check (pg_column_size(settings) <= 20000),
  status text not null default 'draft' check (status in ('draft', 'completed', 'archived')),
  is_default boolean not null default false,
  -- Optimistic concurrency token: incremented by save_resume on every write.
  revision integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index resumes_user_updated_idx on public.resumes (user_id, updated_at desc);
create index resumes_user_status_idx on public.resumes (user_id, status);
-- At most one default resume per user.
create unique index resumes_one_default_per_user on public.resumes (user_id) where is_default;

create trigger resumes_set_updated_at
  before update on public.resumes
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- resume_versions (append-only snapshots)
-- ---------------------------------------------------------------------------
create table public.resume_versions (
  id uuid primary key default gen_random_uuid(),
  resume_id uuid not null references public.resumes (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  version_number integer not null check (version_number > 0),
  content jsonb not null,
  settings jsonb not null default '{}'::jsonb,
  content_hash text not null,
  change_description text not null default '' check (char_length(change_description) <= 300),
  created_at timestamptz not null default now(),
  unique (resume_id, version_number)
);
create index resume_versions_resume_idx on public.resume_versions (resume_id, version_number desc);
create index resume_versions_user_idx on public.resume_versions (user_id);

-- Snapshots are immutable: block UPDATE outright (DELETE only via cascade/RLS-less admin paths).
create or replace function public.block_version_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'resume_versions are immutable';
end;
$$;

create trigger resume_versions_immutable
  before update on public.resume_versions
  for each row execute function public.block_version_update();

-- ---------------------------------------------------------------------------
-- ats_reports
-- ---------------------------------------------------------------------------
create table public.ats_reports (
  id uuid primary key default gen_random_uuid(),
  resume_id uuid not null references public.resumes (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  overall_score integer not null check (overall_score between 0 and 100),
  section_score jsonb not null default '{}'::jsonb,
  findings jsonb not null default '[]'::jsonb,
  keyword_analysis jsonb not null default '{}'::jsonb,
  recommendations jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);
create index ats_reports_resume_idx on public.ats_reports (resume_id, created_at desc);
create index ats_reports_user_idx on public.ats_reports (user_id, created_at desc);

-- ---------------------------------------------------------------------------
-- user_settings
-- ---------------------------------------------------------------------------
create table public.user_settings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.profiles (id) on delete cascade,
  theme text not null default 'system' check (theme in ('light', 'dark', 'system')),
  language text not null default 'en' check (language in ('en', 'id')),
  default_template text not null default 'classic-professional',
  autosave_enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger user_settings_set_updated_at
  before update on public.user_settings
  for each row execute function public.set_updated_at();
