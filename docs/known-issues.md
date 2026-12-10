# Known issues and pending integrations

## Requires your accounts or action

- **Expo account** (free): needed for EAS builds and push notification tokens (`EAS_PROJECT_ID`). Hosted push also needs the `send-push` secret and Vault entries; see [push-notifications.md](push-notifications.md).
- **Apple Developer Program** ($99/year): needed for iOS development builds, TestFlight and the App Store. Until then, test on iPhone with Expo Go.
- **Hosted Supabase project:** push migrations, set the email templates to show codes, and configure SMTP. See [supabase-setup.md](supabase-setup.md).
- **Legal review** of the draft Terms, Privacy Policy and Community Guidelines, plus NPC registration or DPO appointment and DTI e-commerce compliance.
- **App icon and splash artwork:** the app currently uses Expo template images. Provide final brand assets.
- **Home promo photo:** `apps/mobile/assets/images/promo-gear.jpg` (paddle, ball and bag on a court) is a stand-in, cropped at low resolution (380×378 px) from the Home design mockup. Replace it with a licensed photo of at least 1200×1200 px, keeping the gear in the right half of the frame (the left side fades into the card behind the text). Keep the same file name, or update `PROMO_IMAGE` in `SellerPromoCard.tsx`.

## Technical notes

- **ESLint is pinned to v9.** ESLint 10 is out, but `eslint-plugin-react` and `eslint-plugin-import` (used by Expo's and Next's configs) don't support it yet.
- **NativeWind is pinned to v4.2.** NativeWind 5 (Tailwind 4) is still a release candidate. The admin app uses Tailwind 4 independently.
- **Supabase CLI 3** offers an experimental "new local stack". The project uses the stable default stack.
- **`aes-js`** (used for session encryption) is old but stable, and is the pattern recommended in Supabase's React Native guide.
- **Push notifications** can't work in Expo Go (SDK 53+). They need a development build on a physical phone. Everything up to Expo's push API is verified locally; delivery to a phone is not yet verified.
- **Realtime after a database restart:** right after `pnpm db:reset`, the local Realtime server takes about 3 seconds to reconnect. Events in that window aren't pushed live. The app refetches whenever a channel (re)connects, so nothing is lost; it just isn't instant.
- **Handover time is free text.** The deal stores the place and time as text (for example "Saturday 9 AM, SM North EDSA"); there's no date picker or reminder yet.
- **Blocking** stops chats, messages and offers both ways, but a blocked user's listings still show in Home and Explore.
- **Disputes** ("Report a problem") put the deal on hold and record the reason. Admins can see and resolve them once the Phase 5 dashboard exists; until then, check the `transactions` table.
- **Reports** are stored but only moderators can see them; the review queue comes with the Phase 5 dashboard. Until then, check the `reports` table.
- **Reviews** can be written within 30 days of a completed deal, once per person per deal, and can't be edited afterwards. Hiding a review (moderation) comes in Phase 5.
- **Account deletion is "anonymise + soft delete", not a hard delete.** Chats, reviews and completed deals reference the profile, and the other party needs them, so the profile row stays as "Deleted user" (no username, bio, photo or location) and the login is soft-deleted by Supabase Auth (email scrambled, password and identities removed, sessions ended). Listings are archived and their photos removed; favorites, push tokens, notifications, blocks and roles are deleted. An account with an open deal can't be deleted until the deal is completed or cancelled. Have this reviewed against your Privacy Policy and the Data Privacy Act.
- **Old notifications** are deleted after 90 days by a daily `pg_cron` job.
- **Search pagination** uses offsets (20 per page, capped at offset 1,000). That's fine for the expected catalogue size; switch to keyset pagination if it grows a lot.
- **Listing photos are in a public bucket.** URLs are unguessable random UUID paths, but a photo on a draft is reachable by anyone who has its URL. Don't upload anything you wouldn't publish.
- **Orphaned photos:** if the app is closed between uploading a photo and saving the listing, the file stays in storage. A scheduled cleanup comes in Phase 6.
- **Dev seed listings have no photos** (cards show a placeholder). Add photos through the sell flow to test galleries.
- **Interim screens** (admin home) are listed in [feature-checklist.md](feature-checklist.md) and are replaced in later phases.

- **Device location** finds your city by name: the phone's reverse geocoder (Google on Android, Apple on iOS) returns a place name that's matched to the PSGC list. Some places may not match (for example a barangay or mall name instead of the city); the picker then asks you to search instead. Android declares both approximate and precise location (the library's default), but the app only requests low accuracy. The draft Privacy Policy describes this; have it reviewed.

- **Google sign-in** isn't available in Expo Go and is hidden until configured ([google-sign-in.md](google-sign-in.md)). It hasn't been tried with a real Google account yet. On iOS, App Store rules will also require Sign in with Apple.
- **Local stack after `supabase link`:** linking can pin local service versions to the hosted project's. A pinned PostgREST version ("v17.1") had no matching Docker image, so `supabase start` failed; deleting `supabase/.temp/rest-version` fixed it. If `supabase start` fails to pull an image after linking, delete the matching file in `supabase/.temp/`.

## Pending integrations (out of scope for v1, by design)

GCash or Maya checkout, escrow, seller payouts, courier APIs, AI recommendations or descriptions, authenticity verification, paid featured listings, subscriptions, auctions.
