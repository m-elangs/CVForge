-- Business-logic functions, triggers and seed reference data.

-- ---------------------------------------------------------------------------
-- New user bootstrap: profile + settings
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, email)
  values (
    new.id,
    left(coalesce(new.raw_user_meta_data ->> 'full_name', ''), 120),
    left(coalesce(new.email, ''), 254)
  )
  on conflict (id) do nothing;

  insert into public.user_settings (user_id) values (new.id)
  on conflict (user_id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Snapshot helper (internal; runs as the caller so RLS still applies)
-- ---------------------------------------------------------------------------
create or replace function public.content_hash(p_content jsonb, p_settings jsonb)
returns text
language sql
immutable
set search_path = ''
as $$
  select md5(coalesce(p_content, '{}'::jsonb)::text || '|' || coalesce(p_settings, '{}'::jsonb)::text);
$$;

create or replace function public.insert_snapshot(
  p_resume public.resumes,
  p_description text,
  p_force boolean default false
)
returns boolean
language plpgsql
set search_path = ''
as $$
declare
  v_hash text := public.content_hash(p_resume.content, p_resume.settings);
  v_last_hash text;
  v_next integer;
begin
  select content_hash into v_last_hash
  from public.resume_versions
  where resume_id = p_resume.id
  order by version_number desc
  limit 1;

  if not p_force and v_last_hash is not distinct from v_hash then
    return false; -- unchanged content: no duplicate snapshot
  end if;

  select coalesce(max(version_number), 0) + 1 into v_next
  from public.resume_versions where resume_id = p_resume.id;

  insert into public.resume_versions
    (resume_id, user_id, version_number, content, settings, content_hash, change_description)
  values
    (p_resume.id, p_resume.user_id, v_next, p_resume.content, p_resume.settings, v_hash,
     left(coalesce(nullif(p_description, ''), 'Checkpoint'), 300));
  return true;
end;
$$;

-- First snapshot when a resume is created (also covers duplicates)
create or replace function public.resume_initial_snapshot()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  perform public.insert_snapshot(new, 'Initial version', true);
  return new;
end;
$$;

create trigger resumes_initial_snapshot
  after insert on public.resumes
  for each row execute function public.resume_initial_snapshot();

-- ---------------------------------------------------------------------------
-- save_resume: optimistic-concurrency write + optional checkpoint snapshot
-- Raises 'revision_conflict' (SQLSTATE 40001) when the caller is stale.
-- ---------------------------------------------------------------------------
create or replace function public.save_resume(
  p_id uuid,
  p_expected_revision integer,
  p_title text,
  p_target_position text,
  p_target_company text,
  p_template_id uuid,
  p_language text,
  p_content jsonb,
  p_settings jsonb,
  p_status text,
  p_snapshot boolean default false,
  p_description text default ''
)
returns public.resumes
language plpgsql
set search_path = ''
as $$
declare
  v_row public.resumes;
begin
  update public.resumes r set
    title = p_title,
    target_position = p_target_position,
    target_company = p_target_company,
    template_id = p_template_id,
    language = p_language,
    content = p_content,
    settings = p_settings,
    status = p_status,
    revision = r.revision + 1
  where r.id = p_id
    and r.user_id = (select auth.uid())
    and r.revision = p_expected_revision
  returning r.* into v_row;

  if not found then
    if exists (select 1 from public.resumes where id = p_id and user_id = (select auth.uid())) then
      raise exception 'revision_conflict' using errcode = '40001';
    end if;
    raise exception 'resume_not_found' using errcode = 'P0002';
  end if;

  if p_snapshot then
    perform public.insert_snapshot(v_row, p_description, false);
  end if;
  return v_row;
end;
$$;

-- ---------------------------------------------------------------------------
-- restore_resume_version: non-destructive restore (creates a NEW snapshot)
-- ---------------------------------------------------------------------------
create or replace function public.restore_resume_version(p_resume_id uuid, p_version_id uuid)
returns public.resumes
language plpgsql
set search_path = ''
as $$
declare
  v_version public.resume_versions;
  v_row public.resumes;
begin
  select * into v_version from public.resume_versions
  where id = p_version_id and resume_id = p_resume_id and user_id = (select auth.uid());
  if not found then
    raise exception 'version_not_found' using errcode = 'P0002';
  end if;

  update public.resumes r set
    content = v_version.content,
    settings = v_version.settings,
    revision = r.revision + 1
  where r.id = p_resume_id and r.user_id = (select auth.uid())
  returning r.* into v_row;
  if not found then
    raise exception 'resume_not_found' using errcode = 'P0002';
  end if;

  perform public.insert_snapshot(v_row, 'Restored from version ' || v_version.version_number, true);
  return v_row;
end;
$$;

-- ---------------------------------------------------------------------------
-- duplicate_resume: independent deep copy (jsonb is copied by value)
-- ---------------------------------------------------------------------------
create or replace function public.duplicate_resume(p_id uuid)
returns public.resumes
language plpgsql
set search_path = ''
as $$
declare
  v_src public.resumes;
  v_new public.resumes;
begin
  select * into v_src from public.resumes
  where id = p_id and user_id = (select auth.uid());
  if not found then
    raise exception 'resume_not_found' using errcode = 'P0002';
  end if;

  insert into public.resumes
    (user_id, title, target_position, target_company, template_id, language,
     content, settings, status, is_default)
  values
    (v_src.user_id, left(v_src.title || ' (Copy)', 120), v_src.target_position,
     v_src.target_company, v_src.template_id, v_src.language,
     v_src.content, v_src.settings, 'draft', false)
  returning * into v_new;
  return v_new;
end;
$$;

-- ---------------------------------------------------------------------------
-- set_default_resume: atomically move the default flag
-- ---------------------------------------------------------------------------
create or replace function public.set_default_resume(p_id uuid)
returns void
language plpgsql
set search_path = ''
as $$
begin
  if not exists (select 1 from public.resumes where id = p_id and user_id = (select auth.uid())) then
    raise exception 'resume_not_found' using errcode = 'P0002';
  end if;
  update public.resumes set is_default = false
  where user_id = (select auth.uid()) and is_default and id <> p_id;
  update public.resumes set is_default = true
  where id = p_id and user_id = (select auth.uid());
end;
$$;

-- ---------------------------------------------------------------------------
-- Rate limiting for write-heavy endpoints (per user, per hour)
-- ---------------------------------------------------------------------------
create or replace function public.enforce_rate_limit()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_limit integer := tg_argv[0]::integer;
  v_count integer;
begin
  execute format(
    'select count(*) from %I.%I where user_id = $1 and created_at > now() - interval ''1 hour''',
    tg_table_schema, tg_table_name)
  into v_count using new.user_id;
  if v_count >= v_limit then
    raise exception 'rate_limit_exceeded' using errcode = '54000';
  end if;
  return new;
end;
$$;

create trigger resumes_rate_limit before insert on public.resumes
  for each row execute function public.enforce_rate_limit(60);
create trigger ats_reports_rate_limit before insert on public.ats_reports
  for each row execute function public.enforce_rate_limit(60);

-- ---------------------------------------------------------------------------
-- delete_my_account: removes auth user; FK cascades remove all owned rows.
-- ---------------------------------------------------------------------------
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  delete from auth.users where id = v_uid;
end;
$$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
revoke all on function public.save_resume(uuid, integer, text, text, text, uuid, text, jsonb, jsonb, text, boolean, text) from public, anon;
grant execute on function public.save_resume(uuid, integer, text, text, text, uuid, text, jsonb, jsonb, text, boolean, text) to authenticated;
revoke all on function public.restore_resume_version(uuid, uuid) from public, anon;
grant execute on function public.restore_resume_version(uuid, uuid) to authenticated;
revoke all on function public.duplicate_resume(uuid) from public, anon;
grant execute on function public.duplicate_resume(uuid) to authenticated;
revoke all on function public.set_default_resume(uuid) from public, anon;
grant execute on function public.set_default_resume(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Seed: resume templates (idempotent)
-- ---------------------------------------------------------------------------
insert into public.resume_templates (name, slug, description, category, configuration) values
  ('Classic Professional', 'classic-professional',
   'Traditional serif layout with centered header and ruled section headings. Safe for any industry.',
   'professional', '{"ats":"excellent"}'),
  ('Modern Minimalist', 'modern-minimalist',
   'Clean sans-serif design with left-aligned header and generous whitespace.',
   'modern', '{"ats":"excellent"}'),
  ('Executive Resume', 'executive-resume',
   'Authoritative layout emphasising leadership summary and career achievements.',
   'executive', '{"ats":"excellent"}'),
  ('Technical Resume', 'technical-resume',
   'Skills-forward layout with inline technology lists for engineers and analysts.',
   'technical', '{"ats":"excellent"}'),
  ('Graduate / Fresh Graduate', 'graduate',
   'Education-first layout that highlights projects, coursework and activities.',
   'entry-level', '{"ats":"excellent"}'),
  ('Simple Corporate', 'simple-corporate',
   'Understated corporate style with an accent colour limited to headings.',
   'corporate', '{"ats":"good"}')
on conflict (slug) do nothing;
