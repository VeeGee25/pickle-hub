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

## Verified by tests

- pgTAP (`supabase/tests/*.sql`, 164 checks): anonymous access, writing another user's profile, self-assigning admin, writing ratings or status, username rules, RLS on every table, chat privacy, offer and deal rules, review eligibility, report rules, blocking, suspension, deletion, and the function allowlist.
- `pnpm test:api`: privilege escalation through the API, chat photo privacy, internal functions not callable, and account deletion through the Edge Function.

## Before production

- Have a lawyer review the Terms, Privacy Policy and Guidelines: Data Privacy Act (RA 10173) and NPC registration or DPO, the Internet Transactions Act (RA 11967) and DTI E-Commerce Bureau rules, and the Consumer Act (RA 7394).
- Configure production SMTP, review Supabase Auth rate limits, and enable leaked-password protection if your plan includes it.
- Run the Supabase Security Advisor on the hosted project.
