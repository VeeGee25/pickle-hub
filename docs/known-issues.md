# Known issues and pending integrations

## Requires your accounts or action

The full list for launch is in [release-checklist.md](release-checklist.md). The main open items:

- **Custom SMTP** on the hosted Supabase project. The built-in sender is rate-limited to a few emails an hour.
- **Legal review** of the draft Terms, Privacy Policy and Community Guidelines, plus NPC registration or DPO appointment and DTI e-commerce compliance. The Terms don't state a minimum age yet.
- **Admin hosting** on Vercel ([admin-hosting.md](admin-hosting.md)). Vercel's free plan is non-commercial only.
- **Google Play Console** ($25) and, for iPhone, the **Apple Developer Program** ($99/year). Until then, test on iPhone with Expo Go.

Done: Expo account and EAS project, hosted migrations and Edge Functions, Google sign-in on Android, brand icon and splash.

## Technical notes

- **ESLint is pinned to v9.** ESLint 10 is out, but `eslint-plugin-react` and `eslint-plugin-import` (used by Expo's and Next's configs) don't support it yet.
- **NativeWind is pinned to v4.2.** NativeWind 5 (Tailwind 4) is still a release candidate. The admin app uses Tailwind 4 independently.
- **Supabase CLI 3** offers an experimental "new local stack". The project uses the stable default stack.
- **`aes-js`** (used for session encryption) is old but stable, and is the pattern recommended in Supabase's React Native guide.
- **Push notifications** can't work in Expo Go (SDK 53+). They need a development build on a physical phone. Delivery to a real Android phone was verified with the preview APK (Phase 6e).
- **Realtime after a database restart:** right after `pnpm db:reset`, the local Realtime server takes about 3 seconds to reconnect. Events in that window aren't pushed live. The app refetches whenever a channel (re)connects, so nothing is lost; it just isn't instant.
- **Handover time is free text.** The deal stores the place and time as text (for example "Saturday 9 AM, SM North EDSA"); there's no date picker or reminder yet.
- **Blocking** stops chats, messages and offers both ways, but a blocked user's listings still show in Home and Explore.
- **Disputes** ("Report a problem") put the deal on hold and record the reason; you resolve them on the admin dashboard's Deals page.
- **Reports** are visible only to admins, in the dashboard's Reports queue.
- **Reviews** can be written within 30 days of a completed deal, once per person per deal, and can't be edited afterwards. Admins can hide them from the dashboard.
- **Account deletion is "anonymise + soft delete", not a hard delete.** Chats, reviews and completed deals reference the profile, and the other party needs them, so the profile row stays as "Deleted user" (no username, bio, photo or location) and the login is soft-deleted by Supabase Auth (email scrambled, password and identities removed, sessions ended). Listings are archived and their photos removed; favorites, push tokens, notifications, blocks and roles are deleted. An account with an open deal can't be deleted until the deal is completed or cancelled. Have this reviewed against your Privacy Policy and the Data Privacy Act.
- **Old notifications** are deleted after 90 days by a daily `pg_cron` job.
- **Search pagination** uses offsets (20 per page, capped at offset 1,000). That's fine for the expected catalogue size; switch to keyset pagination if it grows a lot.
- **Listing thumbnails:** photos uploaded before Phase 6b have no thumbnail, so their cards load the full photo (the app falls back automatically). Editing and saving such a listing doesn't add thumbnails to existing photos; only new photos get one.
- **Listing photos are in a public bucket.** URLs are unguessable random UUID paths and the bucket can't be listed (Phase 6a), but a photo on a draft is still reachable by anyone who has its exact URL. Don't upload anything you wouldn't publish.
- **Orphaned photos** (the app closed between uploading a photo and saving) are removed after 24 hours by a daily job (Phase 6a). On the hosted project this needs the setup steps in [security.md](security.md#hosted-setup-for-the-storage-cleanup).
- **Dev seed listings have no photos** (cards show a placeholder). Add photos through the sell flow to test galleries.
- **Expo Go on the Android emulator can't reach `10.0.2.2`** on this machine (Metro and the local API both time out). The E2E runner uses `adb reverse` and `127.0.0.1` instead; do the same for manual emulator testing (`adb reverse tcp:8082 tcp:8082` and `adb reverse tcp:54321 tcp:54321`).
- **Navigation warning after publishing:** Metro logs `Route "listing/[id]" has no presentation option, so it is shown as a modal because a modal screen is below it` when the listing form closes and the new listing opens. The listing shows correctly; the screen-stack setup is worth revisiting before a future Expo Router upgrade changes this behaviour.

- **Device location** finds your city by name: the phone's reverse geocoder (Google on Android, Apple on iOS) returns a place name that's matched to the PSGC list. Some places may not match (for example a barangay or mall name instead of the city); the picker then asks you to search instead. Android declares both approximate and precise location (the library's default), but the app only requests low accuracy. The draft Privacy Policy describes this; have it reviewed.

- **Google sign-in** isn't available in Expo Go ([google-sign-in.md](google-sign-in.md)). It works in the Android APK. Each signing key needs its own Android OAuth client, so the Play Store version (signed by Google) needs a second one. On iOS, App Store rules will also require Sign in with Apple.
- **Local stack after `supabase link`:** linking can pin local service versions to the hosted project's. A pinned PostgREST version ("v17.1") had no matching Docker image, so `supabase start` failed; deleting `supabase/.temp/rest-version` fixed it. If `supabase start` fails to pull an image after linking, delete the matching file in `supabase/.temp/`.

## Pending integrations (out of scope for v1, by design)

GCash or Maya checkout, escrow, seller payouts, courier APIs, AI recommendations or descriptions, authenticity verification, paid featured listings, subscriptions, auctions.
