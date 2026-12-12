# Hosting the admin dashboard (Vercel)

The dashboard (`apps/admin`) can run on [Vercel](https://vercel.com), which builds it from GitHub and redeploys on every push to `main`. It talks to the hosted Supabase project with the public anon key only, exactly as it does locally ([admin-dashboard.md](admin-dashboard.md)).

## Before you start: which plan

Vercel's free **Hobby** plan is for personal, **non-commercial** use only. Pickle Hub is a marketplace business, so check Vercel's current terms before relying on Hobby. The commercial option is **Pro** (paid, per member). Decide this before deploying; nothing in the repo depends on the plan.

## What's already in the repo

- `apps/admin/vercel.json`: Next.js framework, plus an **ignored build step**. A push that doesn't touch `apps/admin`, `packages/shared` or `pnpm-lock.yaml` (for example a mobile-only change) skips the deploy.
- `apps/admin/next.config.ts`: security headers on every page. They refuse framing (clickjacking), MIME sniffing and search indexing (`X-Robots-Tag: noindex`), set a same-origin referrer policy and hide the `X-Powered-By` header. Vercel adds HTTPS and HSTS.
- The production build (`pnpm --filter @picklehub/admin build`) also runs in GitHub Actions on every push.

## One-time setup

1. **Push the code to GitHub.** Vercel deploys what's on GitHub, not your local files.
2. Sign in at https://vercel.com with GitHub, then **Add New → Project** and import `pickle-hub`.
3. On the import screen:
   - **Root Directory:** `apps/admin`. Keep **Include files outside the root directory** on, because the app imports `packages/shared`.
   - **Framework preset:** Next.js (detected). Leave the build, output and install commands at their defaults; Vercel installs the whole pnpm workspace from the repo root.
   - **Environment variables** (Production and Preview):

     | Name                            | Value                                                   |
     | ------------------------------- | ------------------------------------------------------- |
     | `NEXT_PUBLIC_SUPABASE_URL`      | `https://<project-ref>.supabase.co` (hosted project)    |
     | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | the hosted **anon / publishable** key                   |
     | `ENABLE_EXPERIMENTAL_COREPACK`  | `1` (makes Vercel use the pnpm version in package.json) |

     Both Supabase values are public, the same ones the mobile app uses. **Never add the service-role key**: the dashboard doesn't need it, and all admin changes go through database functions that check `is_admin()`.

4. **Deploy.** The first build takes a few minutes.
5. After it's live, open **Settings → General → Node.js Version** and pick **24.x** (matches local and EAS builds) if it isn't already.

Supabase needs no changes: the dashboard signs in with email and password and doesn't use email links or OAuth redirects, so no redirect URL has to be added.

## Check it

1. Open the `*.vercel.app` URL. You should land on `/login`.
2. Sign in with your own admin account (email and password). Overview should show live counts from the hosted project.
3. A non-admin account must be refused with a "not an admin" message.

## Day to day

- **Redeploy:** push to `main`. Pull requests get their own preview URL; Vercel protects preview URLs with Vercel sign-in by default (Deployment Protection), while production is public and protected by the admin sign-in.
- **Roll back:** Vercel → Deployments → pick an earlier one → **Promote to Production**.
- **Change env vars:** Settings → Environment Variables, then redeploy (they're read at build time).
- **Custom domain (optional):** Settings → Domains, for example `admin.picklehub.ph`. Add the DNS record Vercel shows.

## Security notes

- Anyone can reach the login page. Access is checked three times: `proxy.ts` redirects signed-out visitors, `requireAdmin()` runs on every page and server action, and every `admin_*` database function checks `is_admin()` itself.
- Use a strong, unique password for your admin account; Supabase rate-limits sign-in attempts.
- Every admin action is in the audit log (Audit log page).
