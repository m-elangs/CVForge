-- Row Level Security. Every private table is locked to auth.uid().
-- (select auth.uid()) form lets Postgres evaluate it once per statement.

alter table public.profiles enable row level security;
alter table public.profile_items enable row level security;
alter table public.resumes enable row level security;
alter table public.resume_versions enable row level security;
alter table public.resume_templates enable row level security;
alter table public.ats_reports enable row level security;
alter table public.user_settings enable row level security;

-- Defense in depth: anonymous role gets nothing.
revoke all on all tables in schema public from anon;
grant select, insert, update, delete on all tables in schema public to authenticated;

-- profiles ------------------------------------------------------------------
create policy profiles_select_own on public.profiles
  for select to authenticated using (id = (select auth.uid()));
create policy profiles_update_own on public.profiles
  for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy profiles_insert_own on public.profiles
  for insert to authenticated with check (id = (select auth.uid()));
-- No delete policy: profiles are removed only through delete_my_account().
revoke delete on public.profiles from authenticated;

-- profile_items -------------------------------------------------------------
create policy profile_items_select_own on public.profile_items
  for select to authenticated using (user_id = (select auth.uid()));
create policy profile_items_insert_own on public.profile_items
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy profile_items_update_own on public.profile_items
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy profile_items_delete_own on public.profile_items
  for delete to authenticated using (user_id = (select auth.uid()));

-- resumes -------------------------------------------------------------------
create policy resumes_select_own on public.resumes
  for select to authenticated using (user_id = (select auth.uid()));
create policy resumes_insert_own on public.resumes
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy resumes_update_own on public.resumes
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy resumes_delete_own on public.resumes
  for delete to authenticated using (user_id = (select auth.uid()));

-- resume_versions: read + create only; snapshots are append-only -------------
create policy versions_select_own on public.resume_versions
  for select to authenticated using (user_id = (select auth.uid()));
create policy versions_insert_own on public.resume_versions
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.resumes r
      where r.id = resume_id and r.user_id = (select auth.uid())
    )
  );
revoke update, delete on public.resume_versions from authenticated;

-- resume_templates: read-only for authenticated users -------------------------
create policy templates_select_active on public.resume_templates
  for select to authenticated using (is_active);
revoke insert, update, delete on public.resume_templates from authenticated;

-- ats_reports: read + create (+ delete own) ----------------------------------
create policy reports_select_own on public.ats_reports
  for select to authenticated using (user_id = (select auth.uid()));
create policy reports_insert_own on public.ats_reports
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.resumes r
      where r.id = resume_id and r.user_id = (select auth.uid())
    )
  );
create policy reports_delete_own on public.ats_reports
  for delete to authenticated using (user_id = (select auth.uid()));
revoke update on public.ats_reports from authenticated;

-- user_settings ---------------------------------------------------------------
create policy settings_select_own on public.user_settings
  for select to authenticated using (user_id = (select auth.uid()));
create policy settings_insert_own on public.user_settings
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy settings_update_own on public.user_settings
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke delete on public.user_settings from authenticated;
