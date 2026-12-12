# Supabase setup

## Local (Docker)

1. Start Docker Desktop (WSL 2 backend).
2. Run `pnpm db:start`. The first run downloads images, which takes several minutes. It prints URLs and keys; `pnpm exec supabase status` shows them again.
3. Run `pnpm db:reset`, which applies all migrations and the dev seed.
4. Studio is at http://127.0.0.1:54323 and Mailpit (emails) at http://127.0.0.1:54324.

If `docker` isn't found in a terminal right after installing Docker Desktop, restart the terminal or VS Code so PATH refreshes.

## Hosted project (for physical-device testing and production)

1. Create a project at https://supabase.com. A region close to the Philippines, such as Singapore (`ap-southeast-1`), keeps latency low.
2. Link and push migrations. This **does not** apply `seed.sql`.
   ```powershell
   pnpm exec supabase login
   pnpm exec supabase link --project-ref <your-project-ref>
   pnpm exec supabase db push
   ```
3. In the dashboard, go to **Authentication → Sign In / Providers → Email** and turn **Confirm email** on.
4. In **Authentication → Emails → Templates**, set the **Confirm signup** and **Reset password** templates to show `{{ .Token }}`. Copy them from `supabase/templates/confirmation.html` and `recovery.html`. The app verifies 6-digit codes, not links.
5. In **Authentication → Policies**, set the minimum password length to 8 and require letters and digits.
6. In **Authentication → SMTP**, configure a real SMTP provider before launch. The built-in sender is heavily rate-limited and meant for testing only.
7. Put the project URL and **publishable (anon)** key in `apps/mobile/.env` and `apps/admin/.env.local` (and in Vercel for the hosted dashboard, see [admin-hosting.md](admin-hosting.md)). The service-role key goes in neither app: the admin dashboard works through `admin_*` database functions instead.
8. For push notifications, deploy the `send-push` function and store its URL and secret in Vault. See [push-notifications.md](push-notifications.md). Without this, notifications still appear in the app.
   The `cleanup-storage` function needs the same kind of setup ([security.md](security.md#hosted-setup-for-the-storage-cleanup)).
9. Optional: Google sign-in, see [google-sign-in.md](google-sign-in.md).
10. Deploy the account deletion function **with** JWT verification (the default): `pnpm exec supabase functions deploy delete-account`. It needs no extra secrets (`SUPABASE_URL`, `SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY` are provided by the platform). Without it, **Delete account** in the app shows an error. App stores require in-app account deletion.
