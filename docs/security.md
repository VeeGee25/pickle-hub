# Security

## Controls in place (Phase 1)

- **RLS on every table**, with explicit, least-privilege `GRANT`s (no tables or functions are exposed by default).
- **Column-level privileges:** users can update only profile fields they own. Ratings, account status and roles are server-controlled.
- **Roles are stored separately** (`user_roles`), have no client write path, and are checked server-side with `is_admin()` and `is_moderator()`.
- **Session storage:** tokens are AES-encrypted at rest, with the key in the iOS Keychain or Android Keystore (`expo-secure-store`).
- **Auth hardening:** email verification is required, the password policy is 8+ characters with letters and digits (enforced by the server, not only the client), a resend cooldown applies, password reset doesn't reveal whether an account exists, and Supabase Auth rate limits apply.
- **Secrets:** only `EXPO_PUBLIC_*` (public) values reach the app. The service-role key is server-only. Real `.env` files are git-ignored, and only `.env.example` files are committed.
- **Storage:** per-bucket MIME and size limits, and writes are allowed only into the user's own folder.
- **Errors:** raw database errors are never shown to users (`toUserMessage`).
- **Supply chain:** pnpm blocks dependency install scripts by default. Exceptions are listed in `pnpm-workspace.yaml`.

## Added in Phases 3–4

- **Function allowlist.** A bug found in Phase 4: functions were still executable by PUBLIC (the Phase 1 per-schema revoke had no effect), so internal helpers like `notify_user` could be called from the app. EXECUTE is now revoked from PUBLIC globally, and a pgTAP test pins the exact list of functions `anon` and `authenticated` can call. See [database.md](database.md#function-privileges-security-fix-in-phase-4).
- **Account deletion** re-checks the password server-side, so a stolen session alone can't delete an account.
- **Blocking and reports** are written only through RPCs (no direct inserts), with rate limits on reports. Reports are readable only by the reporter and moderators.
- **Private chat photos** (signed URLs, participants only).

## Added in Phase 5 (admin dashboard)

- **Admin access is checked by the database, not by the page.** Every admin change goes through an `admin_*` function that runs `require_admin()` first, so calling the API directly as a non-admin gets `42501 Admins only`. The dashboard also checks the session and `is_admin()` on every page and server action (`requireAdmin()`), and the proxy sends signed-out visitors to `/login`.
- **No service-role key in the dashboard.** It uses the public anon key and the admin's own session, so Row Level Security still applies to every read. Emails are read through `admin_list_users` and `admin_user_detail` (SECURITY DEFINER, admin only), never by exposing `auth.users`.
- **Private chats** can be read only through a report about them, and every read writes an audit entry.
- **Every admin action is audit-logged** with the reason, plus the before and after values. Admins can't suspend themselves or another admin.
- **Hosted dashboard (Phase 6f):** security headers on every page (`X-Frame-Options: DENY`, `frame-ancestors 'none'`, `nosniff`, same-origin referrer, `noindex`; no `X-Powered-By`), set in `apps/admin/next.config.ts`. See [admin-hosting.md](admin-hosting.md).

## Added in Phase 6a (security review)

- **No listing of public storage.** The avatar and listing-photo buckets used to allow anyone to _list_ every file through the Storage API, including photos on unpublished drafts. Reads through the API are now limited to your own folder (needed to delete your own files). Images still load by their public URL as before.
- **Orphaned files are cleaned up daily.** Photos uploaded but never attached (the app closed mid-save, a failed avatar replacement, an unsent chat photo) are removed after 24 hours by the `cleanup-orphaned-storage` pg_cron job, which calls the `cleanup-storage` Edge Function with a shared secret. Storage refuses deletes from SQL, so removal goes through the Storage API.
- **`pg_net` moved** from the `public` schema to `extensions` (Supabase advisor 0014).
- **Suspended accounts can't change listing photos** (`sync_listing_images`), consistent with every other listing edit.
- **Reviewed with no changes needed:** RLS is on for every table, and the one view (`listing_cards`) runs as the caller; every function pins `search_path`; internal helpers can't be called from the app; no secrets in the code or Git history; `delete-account` and `send-push` don't leak internal errors and compare secrets in constant time.
- **CI:** every push runs pgTAP, `supabase db lint` and the security advisor, so a regression fails the build.

### Hosted setup for the storage cleanup

Until these steps are done on the hosted project, the job runs but does nothing (it skips when the Vault entries are missing).

1. Push the migration (`20261212000100_security_hardening.sql`).
2. Deploy the function without JWT checks (it's called by the database, with a secret):

   ```bash
   pnpm exec supabase functions deploy cleanup-storage --no-verify-jwt
   ```

3. Choose a long random secret and set it on the function: `pnpm exec supabase secrets set CLEANUP_FUNCTION_SECRET=<secret>`.
4. In the dashboard SQL editor, store the URL and the same secret in Vault:

   ```sql
   select vault.create_secret('https://<project-ref>.supabase.co/functions/v1/cleanup-storage', 'cleanup_function_url');
   select vault.create_secret('<secret>', 'cleanup_function_secret');
   ```

## Verified by tests

- pgTAP (`supabase/tests/*.sql`): anonymous access, writing another user's profile, self-assigning admin, writing ratings or status, username rules, RLS on every table, chat privacy, offer and deal rules, review eligibility, report rules, blocking, suspension, deletion, every admin function (non-admins rejected, effects, notifications, audit entries), the function allowlist, storage listing rules and orphan detection.
- `pnpm test:api`: privilege escalation through the API, chat photo privacy, internal functions not callable, and account deletion through the Edge Function.

## Before production

- Have a lawyer review the Terms, Privacy Policy and Guidelines: Data Privacy Act (RA 10173) and NPC registration or DPO, the Internet Transactions Act (RA 11967) and DTI E-Commerce Bureau rules, and the Consumer Act (RA 7394).
- Configure production SMTP, review Supabase Auth rate limits, and enable leaked-password protection if your plan includes it.
- Run the Supabase Security Advisor on the hosted project.
- The full launch list is in [release-checklist.md](release-checklist.md).
