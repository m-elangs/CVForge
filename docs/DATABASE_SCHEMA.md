# CVForge Database Schema & Security Reference

All migrations live in `supabase/migrations/` and are designed to run sequentially on PostgreSQL 15+ (Supabase).

## Tables

| Table | Purpose | Isolation |
|---|---|---|
| `profiles` | 1:1 with `auth.users`. Primary personal info & professional summary. | `id = auth.uid()` |
| `profile_items` | Repeatable master profile records (`experience`, `education`, `project`, `skill`, `language`, `certification`, `award`, `publication`, `volunteer`, `organization`, `course`, `achievement`) with ordering `position`. | `user_id = auth.uid()` |
| `resumes` | User-owned CV documents with `content` (JSONB), `settings` (JSONB), `status`, `is_default` (partial unique index: at most 1 default per user), and `revision` (optimistic concurrency token). | `user_id = auth.uid()` |
| `resume_versions` | Append-only historical snapshots with `version_number`, `content`, `settings`, `content_hash`, and `change_description`. | `user_id = auth.uid()` + parent resume ownership check |
| `resume_templates` | Reference catalog of active ATS templates (`classic-professional`, `modern-minimalist`, `executive-resume`, `technical-resume`, `graduate`, `simple-corporate`). | Read-only for `authenticated` where `is_active = true` |
| `ats_reports` | Saved ATS analysis reports (`overall_score`, `section_score`, `findings`, `keyword_analysis`, `recommendations`). | `user_id = auth.uid()` + parent resume ownership check |
| `user_settings` | 1:1 user preferences (`theme`, `language`, `default_template`, `autosave_enabled`). | `user_id = auth.uid()` |

## Triggers & Database Functions

- `handle_new_user()` (`AFTER INSERT ON auth.users`): Automatically creates the user's `profiles` and `user_settings` rows.
- `set_updated_at()`: Keeps `updated_at` current on `profiles`, `profile_items`, `resumes`, and `user_settings`.
- `resume_initial_snapshot()` (`AFTER INSERT ON resumes`): Records Version 1 automatically on resume creation and duplication.
- `block_version_update()` (`BEFORE UPDATE ON resume_versions`): Enforces snapshot immutability at the database layer.
- `enforce_rate_limit(60)`: Caps inserts into `resumes` and `ats_reports` to 60/hour per user.
- `save_resume(...)`: Optimistic concurrency write (`WHERE revision = p_expected_revision`, raises SQLSTATE `40001` on conflict) with optional deduplicated snapshot insertion via `content_hash`.
- `restore_resume_version(p_resume_id, p_version_id)`: Non-destructive restore that updates the resume and appends a new snapshot (`Restored from version N`).
- `duplicate_resume(p_id)`: Creates an independent copy of a resume (JSONB copied by value) owned by `auth.uid()`.
- `set_default_resume(p_id)`: Atomically transfers `is_default = true` to the target resume.
- `delete_my_account()` (`SECURITY DEFINER`): Deletes `auth.users` for `auth.uid()`; `ON DELETE CASCADE` removes all owned rows.
