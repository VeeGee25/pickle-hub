# Testing

| Layer                                              | Tool                                                                    | Location                              | Run                                    |
| -------------------------------------------------- | ----------------------------------------------------------------------- | ------------------------------------- | -------------------------------------- |
| Database rules (RLS, privileges, business logic)   | pgTAP                                                                   | `supabase/tests/*.sql`                | `pnpm db:test`                         |
| Shared logic (schemas, formatting, state machines) | Vitest                                                                  | `packages/shared/test`                | `pnpm --filter @picklehub/shared test` |
| Mobile units and components                        | Jest (`jest-expo`) and React Native Testing Library 14 (async `render`) | `apps/mobile/src/**/__tests__`        | `pnpm --filter @picklehub/mobile test` |
| API end-to-end (local stack only)                  | Node + supabase-js, signs in as the dev seed accounts                   | `scripts/api-e2e.mjs`                 | `pnpm db:reset` then `pnpm test:api`   |
| Admin                                              | Vitest                                                                  | `apps/admin`                          | `pnpm --filter @picklehub/admin test`  |
| End-to-end                                         | Maestro (Android emulator)                                              | `apps/mobile/.maestro` (later phases) | —                                      |

Static checks: `pnpm typecheck`, `pnpm lint`, `pnpm --filter @picklehub/mobile doctor` (expo-doctor).

## Phase 1 results (2026-12-07)

- Typecheck passes in all 3 packages. Lint passes. expo-doctor: 20/20 checks.
- Unit tests: 16 passed (8 shared, 8 mobile). pgTAP: 24 passed.
- Android production bundle (`expo export`) compiles.
- API-level end-to-end checks against the local stack: 10/10 for sign-up, code verification and profile setup (including privilege-escalation attempts), and 6/6 for password reset.
- **Not yet performed:** emulator or physical-device runs, Maestro flows, EAS builds.

## Phase 2 results (2026-12-07)

- Typecheck, lint and Prettier pass across the repo. expo-doctor: 20/20 checks. The Android production bundle (`expo export`) compiles.
- Unit tests: 22 passed (8 shared, 14 mobile; the new ones cover the save/upload/publish pipeline, including retry without duplicates). pgTAP: 59 passed (35 new for listings, search, validation, publishing, status changes, favorites, recommendations, rate limit and suspended sellers).
- API-level end-to-end check against the local stack, 14/14: a seller creates a draft, uploads a real JPEG, syncs and publishes; a guest finds it through search and downloads the cover; the bucket rejects non-images and files over 5 MB; another user can't upload into, attach to, or delete from the seller's listing; favorites work.
- **Android emulator smoke test (Expo Go, 2026-12-07):** first launch shows onboarding; later launches open Home with listings from the local backend; the Explore grid shows two columns. This run found and fixed three bugs: (1) the app opened an empty legal page ("Document not found") or Sign in at launch, because protected route groups had no explicit `redirectTo` and the root stack had no anchor; (2) the Home banner rendered white on white, because `Card` colour overrides conflicted (cards now take a `variant`); (3) the Explore grid's right column collapsed (`flex-1` on the card).
- **Not yet performed:** the sell flow on an emulator or physical device (camera and gallery pickers need manual testing; see [device-testing.md](device-testing.md)), Maestro flows, EAS builds.

## Phase 3 results (2026-12-07)

- Typecheck, lint and Prettier pass across the repo. expo-doctor: 20/20 checks. Android and iOS production bundles (`expo export --platform android --platform ios`) compile.
- Unit tests: 35 passed (11 shared, 24 mobile). The new ones cover the deal state helpers and schemas, `OfferCard` (which actions each side sees, and no actions once expired) and `MessageBubble` ("Seen" only on your own delivered messages, "Sending…", system notices, opening photos). Jest now stubs Reanimated, because its native worklets can't load in Jest.
- pgTAP: 113 passed (54 new for chats, privacy, rate limits, offers, counteroffers, accept, competing offers, the deal lifecycle, cancel, dispute, expiry, notification preferences, blocking and push token validation).
- `pnpm test:api`, 25/25 against the local stack:
  - every embedded select the app uses resolves;
  - two buyers make offers and the seller accepts both **at the same moment**: exactly one succeeds, the listing is reserved, there's one deal and the other offer is cancelled;
  - chat photos: participants can upload, send and get signed URLs; an outsider can't upload, sign, download, read messages or post, and neither can a guest;
  - realtime delivers a new message live (about 0.4 s; about 3 s on the first run after `db reset`);
  - unread counts, arrangement, single confirmation, double confirmation → completed and sold, and deal notifications.
- Push: trigger → `pg_net` → `send-push` → Expo API → invalid-token cleanup, verified locally. Delivery to a phone isn't verified (needs a development build).
- **Android emulator run (Expo Go, 2026-12-07)**, as the buyer while the seller acted through the API: sign in, open a listing, make an offer (chat opens with the offer card), withdraw it, make another; the seller's accept, the system message and the seller's reply appeared live in the open chat; set handover details, confirm, and the seller's confirmation completed the deal live; the Inbox and the Notifications screen show the conversation and the deal updates. This run found and fixed:
  1. **Listing details failed to load ("Something went wrong")**, a Phase 2 bug the earlier smoke test missed: `seller:profiles(...)` was ambiguous to PostgREST because `favorites` also links listings and profiles. All embeds now name their foreign key, and `pnpm test:api` checks them.
  2. "Make an offer" stayed visible in a chat after the deal was reserved, and the listing status in the chat header didn't refresh live.
  3. A dev-only `POP_TO_TOP was not handled` error after signing in (an extra `dismissAll`).
  4. Realtime channels refetched before they were connected, so a message sent in that gap could appear only after the next refresh. They now refetch once subscribed.
  5. Messages promised features that don't exist yet ("You can now review…", "the team will review it"). They now describe what actually happens.
- **Not yet performed:** the seller side of the chat on a device, sending a chat photo from a device camera or gallery, push on a physical phone, Maestro flows, EAS builds.

## Phase 4 results (2026-12-07)

- Typecheck, lint and Prettier pass across the repo. expo-doctor: 20/20 checks. Android and iOS production bundles (`expo export`) compile. The admin app builds.
- Unit tests: 46 passed (15 shared, 31 mobile). The new ones cover the review and report schemas and review window, star rating input and summary, `ReviewCard` (report button only on other people's reviews), the deal review prompt, and `ReportSheet` (target-specific titles and "other" needing details).
- pgTAP: 164 passed (51 new): review eligibility, the 30-day window, one review per deal, rating aggregates (hidden reviews excluded), report targets, duplicates, "other" details and the daily limit, report privacy, block/unblock (offers cancelled, contact refused both ways, no direct inserts), suspended users, `delete_account_data` (open deals refuse, anonymisation, cleanup), and **the exact list of functions `anon` and `authenticated` may call**.
- `pnpm test:api`: 49 checks pass (the Phase 3 ones plus 24 new): both parties review the completed deal, duplicate and outsider reviews are refused, the seller's rating updates, guests read reviews with the app's select; reports (duplicate, vague "other", privacy, guests); block/unblock (status hides who blocked, no messages or offers while blocked, no direct inserts); internal functions not callable; and **account deletion through the `delete-account` Edge Function** (wrong password refused, right password deletes, the account can't sign in again, the profile is anonymised). The deletion checks need `SERVICE_ROLE_KEY` in the environment to create a throwaway user (`supabase status -o env`); without it they're skipped and the script says so.
- **Security fix:** writing the allowlist test exposed that internal functions from Phases 2–3 were callable by any signed-in user (see [database.md](database.md#function-privileges-security-fix-in-phase-4)). Fixed and pinned by tests.
- **Not yet performed:** an emulator or physical-device run of the Phase 4 screens (profile, edit photo, review, report, block, delete account). Use the manual checklist in [device-testing.md](device-testing.md).
