# CVForge Production Deployment Guide (Supabase + Vercel)

## 1. Supabase Backend Setup

1. Create a production project at [supabase.com](https://supabase.com).
2. Run all three SQL migrations in `supabase/migrations/` in filename order:
   - `20260101000001_schema.sql`
   - `20260101000002_rls.sql`
   - `20260101000003_functions.sql`
3. Verify RLS is enabled on all 7 public tables in **Database → Tables**.
4. Configure **Authentication → URL Configuration**:
   - **Site URL**: `https://your-domain.com`
   - **Redirect URLs**:
     - `https://your-domain.com/dashboard`
     - `https://your-domain.com/reset-password`
     - `https://your-domain.com/settings`
5. Copy **Project URL** and **anon / publishable key** from **Settings → API**.

## 2. Vercel Deployment

1. Push the repository to GitHub and import it in [vercel.com](https://vercel.com).
2. `vercel.json` is already configured with:
   - Build command: `npm run build`
   - Output directory: `dist`
   - SPA fallback rewrite (`/(.*) -> /index.html`)
   - Security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`)
   - Immutable caching for `/assets/*`
3. Add environment variables in **Project Settings → Environment Variables**:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
4. Deploy. Vercel provisions HTTPS automatically.
5. For a custom domain, add it under **Project Settings → Domains**, configure the DNS records, and update Supabase **Site URL** and **Redirect URLs** to match the HTTPS custom domain.

## 3. Production Verification Checklist

- `npm run typecheck` passes with 0 errors.
- `npm test` passes all unit and integration tests.
- `npm run build` produces clean production bundles.
- Register, verify email, login, and password reset flows work end-to-end.
- Cross-user RLS isolation verified (User B receives `not_found` for User A's resume ID).
- PDF export produces selectable A4 text with working hyperlinks.
