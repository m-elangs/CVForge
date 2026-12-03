-- Idempotent seed for local development (`supabase db reset` runs this after migrations).
-- Templates are also inserted by migration 3, so this is a safe no-op on a migrated database.
insert into public.resume_templates (name, slug, description, category, configuration) values
  ('Classic Professional', 'classic-professional', 'Traditional serif layout with centered header and ruled section headings.', 'professional', '{"ats":"excellent"}'),
  ('Modern Minimalist', 'modern-minimalist', 'Clean sans-serif design with left-aligned header.', 'modern', '{"ats":"excellent"}'),
  ('Executive Resume', 'executive-resume', 'Authoritative layout emphasising leadership summary.', 'executive', '{"ats":"excellent"}'),
  ('Technical Resume', 'technical-resume', 'Skills-forward layout for engineers and analysts.', 'technical', '{"ats":"excellent"}'),
  ('Graduate / Fresh Graduate', 'graduate', 'Education-first layout highlighting projects and coursework.', 'entry-level', '{"ats":"excellent"}'),
  ('Simple Corporate', 'simple-corporate', 'Understated corporate style with accent-coloured headings.', 'corporate', '{"ats":"good"}')
on conflict (slug) do nothing;
