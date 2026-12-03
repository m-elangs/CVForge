# CVForge — Build Your Career. Create Your Future.

CVForge is a multi-user SaaS ATS Resume Builder and Career Management platform built with React, TypeScript (strict mode), Tailwind CSS, Supabase (PostgreSQL + Auth + Row Level Security), and real text-based A4 PDF generation.

## 1. Project Overview

CVForge lets job seekers maintain a single centralized career profile and spin up multiple tailored, ATS-friendly resumes for different job applications — complete with live A4 preview, debounced autosave with optimistic concurrency, non-destructive version history, a transparent rule-based ATS checker, and selectable-text PDF export.

## 2. Features

- **Authentication & Account Security**: Registration with Zod validation, email verification, login, forgot/reset password, session persistence, expired-session detection, protected routes, data export (JSON), and cascading account deletion.
- **Dashboard (`/dashboard`)**: Personalized greeting, real database-derived statistics (total, completed, draft, last edited), recent resume cards with live A4 thumbnails, quick actions, and first-time onboarding empty state.
- **Centralized Profile (`/profile`)**: Full CRUD with reordering for Personal Info, Summary (with character counter & structure guide), Work Experience, Education, Projects, Skills, Languages, Certifications, Awards, Publications, Volunteer, Organizations, Courses, and Achievements. Incomplete profiles can be saved at any time.
- **9-Step ATS Resume Builder (`/resumes/new`, `/resumes/:id/edit`)**:
  - 6 implemented single-column ATS templates: *Classic Professional*, *Modern Minimalist*, *Executive Resume*, *Technical Resume*, *Graduate / Fresh Graduate*, and *Simple Corporate*.
  - One-click import from Master Profile without overwriting master records.
  - Live paginated A4 preview with zoom in/out, fit-to-screen, page indicator, and mobile preview toggle.
- **Autosave & Concurrency Control**: Debounced saves, serialized requests (no out-of-order writes), optimistic revision tokens (`revision_conflict` detection), exponential retry on network drops, and `localStorage` draft recovery.
- **Multiple Resume Management (`/resumes`)**: Create, edit, independent deep-copy duplicate, rename, archive/unarchive, set default, delete with confirmation, debounced search, status filter, sort, and pagination.
- **Version History (`/resumes/:id/versions`)**: Append-only snapshots, historical A4 preview, structural side-by-side comparison (added/removed/modified), and non-destructive restore that appends a new version.
- **ATS Compatibility Checker (`/ats-checker`)**: Transparent weighted heuristic engine (Contact 15%, Structure 25%, Formatting 20%, Content 20%, Job Keyword Relevance 20% — normalized proportionally if no job description is given). Reports are saved to PostgreSQL and downloadable. Never claims guaranteed ATS passing or encourages fabricating skills.
- **A4 PDF Export & Print**: Real selectable-text A4 PDF generation via `@react-pdf/renderer` sharing the same document block model as the HTML preview, plus dedicated `@media print` stylesheets.
- **Settings (`/settings`)**: Update name, email, password, appearance (light/dark/system), default language (`en`/`id`), default template, autosave toggle, JSON data export, and confirmed account deletion.

## 3. Technology Stack

- **Frontend**: React 19, TypeScript (strict), Vite, Tailwind CSS v4, Radix UI / shadcn-style primitives, Lucide React, React Router, React Hook Form, Zod, Zustand, TanStack Query, Sonner.
- **Backend & Database**: Supabase (PostgreSQL, Auth with PKCE, Row Level Security, SQL migrations, PL/pgSQL RPCs).
- **Document Processing**: Shared `docModel` + `layout` pagination engine, `@react-pdf/renderer` (base-14 fonts, A4), dedicated print CSS.
- **Testing**: Vitest, React Testing Library, Playwright.
- **Deployment**: Vercel (`vercel.json` SPA rewrite + security headers) + Supabase hosted backend.

## 4. Architecture Overview

CVForge separates concerns into clean layers:
1. **Domain & Pure Logic** (`src/lib/validations`, `src/lib/utilities`, `src/features/ats`, `src/features/templates/docModel.ts`, `src/features/versions/compare.ts`, `src/features/resumes/autosave.ts`): Framework-free, strictly typed, and directly unit-tested.
2. **Typed Service Layer** (`src/services/*`): Encapsulates all Supabase queries, RPC calls, row-to-domain mappers, and safe error normalization (`src/lib/errors.ts`).
3. **State & Caching** (`src/stores/*`, `src/hooks/queries.ts`): Zustand for auth/UI state; TanStack Query for server cache and invalidation (automatically cleared on user change).
4. **Shared Document Renderer** (`src/components/resume/*`, `src/lib/pdf/export.tsx`): Both the on-screen paginated A4 preview and the exported PDF consume the same `buildBlocks()` output and A4 point geometry.

## 5. Project Structure

```text
cvforge/
├── public/                     # favicon.svg, logo.svg
├── src/
│   ├── app/                    # App.tsx, providers.tsx, router.tsx (lazy routes)
│   ├── components/
│   │   ├── common/             # Field, PageHeader, EmptyState, ErrorState, ConfirmDialog, ErrorBoundary
│   │   ├── dashboard/          # ResumeCard (live thumbnail, quick actions)
│   │   ├── editor/             # Shared section form editors
│   │   ├── layout/             # AppLayout (collapsible sidebar + mobile drawer), Protected/Guest guards
│   │   ├── resume/             # ResumeDocument (paginated A4), ResumePreview (zoom/page toolbar)
│   │   └── ui/                 # Button, Input, Textarea, Select, Card, Badge, Dialog, Skeleton
│   ├── features/               # auth, profile, resumes, templates, ats, versions, export, settings, landing
│   ├── hooks/                  # TanStack Query hooks, useDebouncedValue
│   ├── lib/                    # supabase.ts, errors.ts, validations/, utilities/, pdf/
│   ├── services/               # auth.ts, profile.ts, resumes.ts, ats.ts, mappers.ts
│   ├── stores/                 # auth.ts, ui.ts
│   ├── styles/                 # index.css (tokens, dark mode, @media print)
│   └── types/                  # resume.ts
├── supabase/
│   ├── migrations/             # 01_schema.sql, 02_rls.sql, 03_functions.sql
│   └── seed.sql                # Idempotent template seed
├── tests/
│   ├── unit/                   # Validation, transforms, ATS, keywords, versions, autosave
│   ├── integration/            # Auth, ATS persistence, Version diff/restore UI flows
│   └── e2e/                    # Playwright E2E scenarios 1–6
├── docs/                       # DATABASE_SCHEMA.md, API_AND_SERVICES.md, DEPLOYMENT.md
├── .env.example
├── vercel.json
└── playwright.config.ts
```

## 6. Installation

```bash
npm install
```

## 7. Environment Configuration

Copy `.env.example` to `.env.local` and fill in your Supabase public credentials:

```env
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-public-anon-or-publishable-key
```

> **Security**: Never place a Supabase `service_role` key in any `VITE_` variable.

## 8. Supabase Setup & 9. Database Migrations

1. Create a new Supabase project.
2. Apply the SQL migrations in order via the Supabase CLI (`supabase db push`) or the SQL Editor:
   - `supabase/migrations/20260101000001_schema.sql`
   - `supabase/migrations/20260101000002_rls.sql`
   - `supabase/migrations/20260101000003_functions.sql`
3. In **Authentication → URL Configuration**, set your Site URL and add redirect URLs for `/dashboard`, `/reset-password`, and `/settings`.
4. See [docs/DATABASE_SCHEMA.md](docs/DATABASE_SCHEMA.md) for table details, triggers, RLS policies, and RPC functions.

## 10. Local Development

```bash
npm run dev
```

Open `http://localhost:5173`. If Supabase environment variables are not set, protected and auth routes display clear setup instructions rather than failing silently.

## 11. Testing

```bash
# TypeScript strict check
npm run typecheck

# Unit & integration tests (Vitest + React Testing Library)
npm test

# End-to-end tests (Playwright)
npx playwright install chromium
npm run test:e2e

# Full multi-user E2E scenarios against a staging/local Supabase instance:
# VITE_SUPABASE_URL=... VITE_SUPABASE_ANON_KEY=... E2E_RUN_FULL=1 npm run test:e2e
```

## 12. Production Build

```bash
npm run build
npm run preview
```

## 13. Vercel Deployment

See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for the complete Vercel + Supabase production guide, environment variables, SPA fallback (`vercel.json`), custom domain, and HTTPS setup.

## 14. Security Considerations

- **PostgreSQL RLS** enabled on every table (`profiles`, `profile_items`, `resumes`, `resume_versions`, `resume_templates`, `ats_reports`, `user_settings`); `anon` role has all privileges revoked.
- **Ownership validated in DB**: `resume_versions` and `ats_reports` INSERT policies verify parent `resumes.user_id = auth.uid()`.
- **Append-only history**: `UPDATE` and `DELETE` are revoked on `resume_versions`, backed by an immutability trigger.
- **Rate limiting**: PostgreSQL triggers cap `resumes` and `ats_reports` inserts to 60/hour per user.
- **Open-redirect & XSS protection**: `safeNext()` restricts post-login redirects to same-origin relative paths; `safeHref()` allows only `http(s):` and `mailto:` links; all user text is rendered safely via React/PDF text nodes.
- **Cascading account deletion**: `delete_my_account()` (`SECURITY DEFINER`) deletes `auth.users` for `auth.uid()`, cascading deletion across all owned tables.

## 15. Known Limitations

- The ATS checker is a transparent rule-based heuristic engine, not an AI rewrite tool or an official employer ATS certification.
- Full multi-user E2E scenarios (registering two live users and verifying RLS isolation in-browser) require a configured Supabase project with email confirmation disabled in the test environment.
- Custom font uploads are intentionally omitted to keep exported PDFs compact and universally parseable using PDF base-14 fonts (`Times-Roman` and `Helvetica`).
