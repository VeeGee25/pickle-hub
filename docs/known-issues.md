# Known issues and pending integrations

## Requires your accounts or action

- **Expo account** (free): needed for EAS builds and push notification tokens (`EAS_PROJECT_ID`).
- **Apple Developer Program** ($99/year): needed for iOS development builds, TestFlight and the App Store. Until then, test on iPhone with Expo Go.
- **Hosted Supabase project:** push migrations, set the email templates to show codes, and configure SMTP. See [supabase-setup.md](supabase-setup.md).
- **Legal review** of the draft Terms, Privacy Policy and Community Guidelines, plus NPC registration or DPO appointment and DTI e-commerce compliance.
- **App icon and splash artwork:** the app currently uses Expo template images. Provide final brand assets.

## Technical notes

- **ESLint is pinned to v9.** ESLint 10 is out, but `eslint-plugin-react` and `eslint-plugin-import` (used by Expo's and Next's configs) don't support it yet.
- **NativeWind is pinned to v4.2.** NativeWind 5 (Tailwind 4) is still a release candidate. The admin app uses Tailwind 4 independently.
- **Supabase CLI 3** offers an experimental "new local stack". The project uses the stable default stack.
- **`aes-js`** (used for session encryption) is old but stable, and is the pattern recommended in Supabase's React Native guide.
- **Push notifications** can't work in Expo Go (SDK 53+). They need a development build (Phase 3).
- **Search pagination** uses offsets (20 per page, capped at offset 1,000). That's fine for the expected catalogue size; switch to keyset pagination if it grows a lot.
- **Listing photos are in a public bucket.** URLs are unguessable random UUID paths, but a photo on a draft is reachable by anyone who has its URL. Don't upload anything you wouldn't publish.
- **Orphaned photos:** if the app is closed between uploading a photo and saving the listing, the file stays in storage. A scheduled cleanup comes in Phase 6.
- **Dev seed listings have no photos** (cards show a placeholder). Add photos through the sell flow to test galleries.
- **Interim screens** (Inbox, admin home) are listed in [feature-checklist.md](feature-checklist.md) and are replaced in later phases.

## Pending integrations (out of scope for v1, by design)

GCash or Maya checkout, escrow, seller payouts, courier APIs, AI recommendations or descriptions, authenticity verification, paid featured listings, subscriptions, auctions.
