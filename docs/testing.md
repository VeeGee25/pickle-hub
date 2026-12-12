# Testing

| Layer                                              | Tool                                                                    | Location                       | Run                                    |
| -------------------------------------------------- | ----------------------------------------------------------------------- | ------------------------------ | -------------------------------------- |
| Database rules (RLS, privileges, business logic)   | pgTAP                                                                   | `supabase/tests/*.sql`         | `pnpm db:test`                         |
| Shared logic (schemas, formatting, state machines) | Vitest                                                                  | `packages/shared/test`         | `pnpm --filter @picklehub/shared test` |
| Mobile units and components                        | Jest (`jest-expo`) and React Native Testing Library 14 (async `render`) | `apps/mobile/src/**/__tests__` | `pnpm --filter @picklehub/mobile test` |
| API end-to-end (local stack only)                  | Node + supabase-js, signs in as the dev seed accounts                   | `scripts/api-e2e.mjs`          | `pnpm db:reset` then `pnpm test:api`   |
| Admin                                              | Vitest                                                                  | `apps/admin`                   | `pnpm --filter @picklehub/admin test`  |
| Mobile end-to-end (local stack only)               | Maestro on an Android emulator with Expo Go                             | `apps/mobile/.maestro`         | `pnpm e2e:metro`, then `pnpm e2e`      |

Static checks: `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm --filter @picklehub/mobile doctor` (expo-doctor).

## Continuous integration (GitHub Actions)

[`.github/workflows/ci.yml`](../.github/workflows/ci.yml) runs on every push to `main` and every pull request:

- **Code checks:** formatting, typecheck, lint, all unit tests and the admin production build.
- **Database checks:** starts a throwaway local Supabase stack inside the runner (which applies every migration and the seed), then runs the pgTAP tests, `supabase db lint --fail-on warning` and the security advisor (`--fail-on warn`).

It uses no secrets and never touches the hosted project. The API end-to-end script and Maestro aren't in CI yet; run them locally.

## Mobile E2E (Maestro)

Six flows in [`apps/mobile/.maestro`](../apps/mobile/.maestro) drive the real app in Expo Go on an Android emulator against the **local** Supabase stack:

| Flow                | What it proves                                                                                                         |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `01-guest-browse`   | A guest sees Home rails and listing details; "Chat with seller" sends them to sign in.                                 |
| `02-sign-up`        | Email sign-up, the 6-digit code (read from the local Mailpit inbox), profile setup with a city.                        |
| `03-search-filters` | Search suggestions, the category and condition filters, Clear all.                                                     |
| `04-create-listing` | The seed seller lists a paddle: gallery photo, details, specs, price, preview, publish (photo and thumbnail uploaded). |
| `05-deal-loop`      | Buyer messages and offers, seller accepts and confirms, buyer confirms (listing sold) and leaves a review.             |
| `06-suspension`     | A suspended buyer gets the "Account suspended" pop-up on Sell, Chat with seller and Edit profile; nothing opens.       |

**One-time setup**

1. Android Studio with an emulator (any recent Pixel image). Start it, then run `pnpm android` once so Expo Go gets installed.
2. Maestro: see https://docs.maestro.dev/getting-started/installing-maestro (on Windows, unzip the release into `%USERPROFILE%\.maestro`). It needs Java; the runner falls back to the JDK that ships with Android Studio when `JAVA_HOME` isn't set.

**Each run**

1. `pnpm db:start` (and `pnpm db:reset` for clean seed data; the flows also work on a used database).
2. `pnpm e2e:metro` in its own terminal. It starts Metro with the app pointed at the local stack, whatever `apps/mobile/.env` says.
3. `pnpm e2e` runs every flow in order. `pnpm e2e 03-search-filters.yaml` runs one; `pnpm e2e --large-text` runs them at Android's largest font size and restores the setting afterwards.

The runner ([`scripts/e2e-mobile.mjs`](../scripts/e2e-mobile.mjs)) refuses any non-local Supabase URL, forwards Metro and the API into the emulator with `adb reverse`, puts a test photo in the emulator's gallery, grants Expo Go's permissions, and passes `RUN_ID` (unique listing titles, so reruns don't clash) plus the local API URL and anon key. `06-suspension` suspends and restores the seed buyer through `admin_set_user_status`, signed in as the seed admin, the same path the admin dashboard uses; it restores the buyer even when a step fails. Screenshots and logs go to `apps/mobile/.maestro/output/` (git-ignored).

**Writing flows:** target visible text and accessibility labels (the app has no `testID`s). Inputs share their name with their label, so `subflows/fill-field.yaml` taps the second match. Avoid `pressKey: Enter` and `hideKeyboard` on the Explore screen. Both send key events, which take Android out of touch mode; Android then gives focus back to the search field and its suggestion list covers the results. Real users on the on-screen keyboard don't see this.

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

## Phase 6a results (2026-12-11): security review

- pgTAP: 233 passed (16 new in `06_security_hardening.sql`): `pg_net` schema, the cleanup job, orphan detection per bucket (recent and referenced files kept), guests and other users can't list storage, owners can see their own folder, the cleanup functions can't be called from the app, and suspended sellers can't change listing photos.
- `pnpm test:api`: all checks passed after the migration.
- Storage, checked through the API against the local stack: for both public buckets, owners can upload and delete their own files and files still load by public URL; guests and other users can't list or delete them.
- `cleanup-storage`, checked locally: a wrong secret gets 401; an old orphan is removed while a recent one is kept; the scheduled path (`dispatch_storage_cleanup` → pg_net → function) works.
- `supabase db lint` and the security advisor: no findings.
- Not yet done: the GitHub Actions workflow hasn't run on GitHub (it runs on the next push); nothing in 6a has been applied to the hosted project.

## Rubber-band scrolling, Phase 1 (2026-12-11)

`BouncyScrollView` (`apps/mobile/src/components/ui/BouncyScrollView.tsx`) gives Android an iOS-style rubber band at both ends of a list and runs pull-to-refresh from the same pull. On Android it replaces the native swipe-refresh, which would otherwise take over the pull at the top. iOS keeps its native bounce and `RefreshControl`. Phase 1 covers the `Screen` scroll wrapper (home and every other `scroll` screen), `ProductGrid` (Explore, search results, My listings and other grids), Inbox, Notifications, Offers and Transactions.

- Typecheck and lint pass. Android and iOS bundles (`expo export`) compile.
- **Not yet performed:** a device run. Gestures can't be checked without one. Manual checklist on an Android phone (Expo Go):
  1. Home: at the top, drag down. The page follows with growing resistance and springs back on release.
  2. Home: drag down past about 70 pt and let go. A spinner appears, the page waits below it until the refresh finishes, then springs back. A short pull (under the threshold) doesn't refresh.
  3. Home: scroll to the bottom and keep dragging up. It stretches and springs back the same way.
  4. Pull down, then reverse without lifting the finger. The stretch shrinks, then the list scrolls normally, without jumping.
  5. Swipe sideways on the category row and the listing rails on Home. They still scroll horizontally and don't stretch the page.
  6. Explore/search grid: refresh still works, infinite scroll still loads more, and dragging still hides the keyboard.
  7. Inbox, Notifications, Offers, Transactions: pull to refresh works. A short list (or an empty state) still bounces.
  8. Fling quickly to the top. It stops at the edge without a bounce (known gap, see below).
  9. iOS, if available: behaviour is unchanged (native bounce and refresh spinner).
- Known gap: on Android a fast fling into an edge stops dead rather than bouncing, because the native overscroll effect is turned off so it doesn't stack with the rubber band.

## Rubber-band scrolling, Phase 2 (2026-12-11)

Now also on: blocked users, a user's profile (reviews tab; the listings tab already used `ProductGrid`), the chat thread (an inverted list, so the bounce follows what's on screen), `Sheet` and every sheet built on it, the search filter sheet, `SelectField` and `LocationPicker`. `ModalSafeArea` now wraps Android modal content in a `GestureHandlerRootView`: a Modal is a separate native window there, and gestures inside it don't work without one.

- Typecheck, lint and Prettier pass for the changed files. Android and iOS bundles compile.
- **Not yet performed:** a device run. Checklist on an Android phone:
  1. Chat: at the newest message, drag up. The thread stretches up and springs back. Scroll to the oldest loaded message and drag down: it stretches down. Older messages still load when you reach the top. Sending a message still lands at the bottom.
  2. User profile → Reviews: bounces at both ends. Listings tab: pull to refresh still works.
  3. Blocked users: bounces even with one or two rows.
  4. Search → Filters: the sheet bounces. Chips and the price inputs still respond to taps, and typing in a price field still works.
  5. A select field (e.g. a category or condition picker when listing an item) and the location picker: lists bounce, rows are still tappable, the search box still filters. In the location picker, "Use my location" still works.
  6. Any `Sheet` (e.g. make an offer, report): content bounces and the footer buttons still work. The Android back button still closes the sheet.

## Rubber-band scrolling, Phase 3 (2026-12-11)

Horizontal scrollers now bounce at both ends too: the Home category row, the listing rails (Recently listed, Brand new, Pre-owned and the rest), the listing photo gallery (paged) and the photo strip on the listing preview. Onboarding keeps `bounces={false}` on purpose and still uses a plain FlatList.

- Typecheck, lint and Prettier pass for the changed files. Android and iOS bundles compile.
- **Not yet performed:** a device run. Checklist on an Android phone:
  1. Home category row and each rail: at the first item, drag right. It stretches and springs back. The same happens at the last item when you drag left.
  2. Dragging up or down while your finger is on a rail still scrolls the Home page, and the page's own bounce and pull-to-refresh still work there.
  3. Tapping a category tile or a product card still opens it, also right after a stretch.
  4. Listing details gallery: swiping still moves one photo per page and the "1 / N" counter updates. Swiping past the first or last photo stretches and snaps back to that photo. A single photo also bounces.
  5. Listing preview (sell flow): the photo strip bounces at both ends.

## Phase 6b results (2026-12-11): performance

Measured with `EXPLAIN ANALYZE` on the local stack loaded with synthetic data (5,000 users, 50,000 listings with 150,000 photos, 20,000 chats, 800,000 messages, 100,000 notifications), as a guest or as the seed buyer. Times are execution times on a developer laptop; the hosted database will differ, but the plans are what matter.

| Query                                   | Before    | After  |
| --------------------------------------- | --------- | ------ |
| Home: recent / brand new / pre-owned    | 44–110 ms | ~2 ms  |
| Similar items                           | 15 ms     | 2.6 ms |
| Search with text                        | 1,070 ms  | 18 ms  |
| Search, newest, no filters              | 550 ms    | 1.7 ms |
| Search, category + price range by price | 205 ms    | 2.1 ms |
| Search, page 50 (offset 980)            | 425 ms    | 9 ms   |
| Search suggestions                      | 79 ms     | ~35 ms |
| Recommendations                         | 680 ms    | 8 ms   |
| Inbox (300 chats)                       | 102 ms    | 10 ms  |
| Unread badge counts                     | 150 ms    | 7 ms   |

Chat pages, notifications, favorites, a seller's listings, offers and deal lookups were already under 1 ms. See [database.md](database.md#performance-phase-6b) for why.

- pgTAP: 253 passed (19 new in `07_performance.sql`): the new indexes; search returns the same public set as the `listing_cards` view; drafts and suspended sellers' listings never appear in search, suggestions or recommendations; guests can't call recommendations; the inbox and badge counts only cover the caller's own chats. `06_security_hardening.sql` also covers thumbnails now.
- `pnpm test:api`: all checks passed.
- Mobile: 64 tests passed, including the thumbnail step of the save pipeline (a failed thumbnail never fails the save). Thumbnail upload and removal were also checked against local Storage.
- **Test setup fix:** the rubber-band scrolling commit (`BouncyScrollView`) made 4 component test suites fail, because Jest couldn't load Gesture Handler and Reanimated. `jest.setup.js` now uses Gesture Handler's own Jest mocks and a fuller Reanimated/Worklets stand-in.
- Not yet done: checking scrolling and image loading on a real device.

## Phase 6c results (2026-12-11): accessibility

Details and conventions are in [accessibility.md](accessibility.md).

- **Contrast:** every text colour on every background, in both themes, computed with the WCAG formula. All passed 4.5:1 except light-mode warning badges (4.0:1), fixed by darkening `warning`. Control outlines were 1.3–1.6:1; a new `border-strong` token (3:1 or more) is now used for text fields, dropdowns, code boxes, switches and the Home search bar.
- **Screen readers:** a scan of every tappable element found all of them with a role and a label, except two. The menu sheet's backdrop wrapped the whole sheet, so VoiceOver would have read it as a single "Close menu" button and hidden the actions; it's now a sibling and the sheet is modal. The code entry now has a role and reads the digits entered. Section titles are now announced as headings.
- **Touch targets:** five controls under 44pt had no extended touch area (Explore's filter button, the Appearance switcher, small buttons and two text links); all now use `hitSlop`.
- Mobile: 67 tests passed (3 new in `Accessibility.test.tsx`). Typecheck and lint pass.
- Not yet done: TalkBack/VoiceOver on a device, and screens at the largest font size (planned with Maestro screenshots in 6d).

## Phase 6d results (2026-12-11): Maestro end-to-end

Run on an Android emulator (Android 17, 1080×2400) in Expo Go against the local stack.

- **All 6 flows pass** in one run from a fresh `pnpm db:reset` (about 21 minutes). The created listing's photo and thumbnail were checked in Storage, and the deal loop's result in the database (listing sold, deal completed at ₱4,000, 5-star review stored).
- **Bug found and fixed: sheet buttons hidden behind the keyboard (Android).** In every sheet with a text field (make offer, counteroffer, cancel or report a deal, review, dropdown and location search), the keyboard was compensated twice, so "Send offer" and similar buttons were hidden while typing. `ModalSafeArea` now drops its bottom padding while the keyboard is open. Covered by a new test (`ModalSafeArea.test.tsx`), and checked on the emulator.
- **Large text (Android font size 2.0):** flows 01, 03 and 06 pass. Fixed: bottom tab labels were cut off ("Explo..", "Profil..") and ran into the gesture bar; they're now capped at 1.3× so all five fit. Still cosmetic at this size: category tiles truncate ("Padd.."), and "Browse categories" touches its "View all" link. Everything stays usable.
- Mobile: 68 tests pass (15 suites). Typecheck, lint and formatting pass.
- Not done: iOS (Maestro needs a Mac for the simulator), TalkBack or VoiceOver, and a physical phone.

## Phase 6e results (2026-12-12): Android preview build

- **Build:** EAS preview APK, build `e7e113f5-19ff-45e1-a332-0165134df161` (profile `preview`, cloud keystore, versionCode 1). It runs against the hosted Supabase project. See [eas-build.md](eas-build.md).
- **Hosted backend before the build:** both Phase 6 migrations were already applied, so the history was fixed with `supabase migration repair`, and a dry-run push reported "Remote database is up to date". `delete-account`, `cleanup-storage` and `send-push` are deployed, and their secrets and Vault entries are set.
- **Google sign-in on Android:** Android OAuth client created with the EAS signing SHA-1 and added to the Supabase Google provider.
- **Tested by the user on a real Android phone (2026-12-12). Everything passed:**
  - Google sign-in
  - Email sign-up with the code, and sign-in
  - Browse, search, and listing details
  - Create a listing with a photo
  - The full deal with a second account: chat, offer, accept, confirm on both sides
  - Push notification for a new message
- **Not tested:** iOS (no iOS build yet); Google Play's app-signing key (needs its own Android OAuth client when the app goes on Play).

## Phase 6f results (2026-12-12): final checks

All run on a fresh local stack (`pnpm db:reset` before each database run).

- `pnpm typecheck` and `pnpm lint`: pass in every package.
- `pnpm test`: shared 15, admin 40, mobile 68 (15 suites). All pass.
- `pnpm db:test`: 253 pgTAP checks pass.
- `pnpm test:api`: all 50 checks pass, including account deletion through the `delete-account` Edge Function (with `SERVICE_ROLE_KEY` from the local stack).
- Admin production build passes. The production server sends the new security headers, and signed-out visitors are redirected to `/login`.
- `pnpm format:check` on Windows flags 5 files whose working copies have CRLF line endings (Git's `core.autocrlf`). Git stores them with LF, so CI is unaffected.

**Gotchas found while running them:**

- **The database tests need clean seed data.** After a Maestro run or manual testing, `pnpm db:test` fails with wrong counts (for example "have 7, want 6" listings). Run `pnpm db:reset` first.
- **`pnpm test:api` refuses the hosted URL.** It reads `apps/mobile/.env`, which now points at the hosted project. Point it at the local stack instead (Git Bash):
  ```bash
  eval "$(pnpm exec supabase status -o env | grep -E '^(API_URL|ANON_KEY|SERVICE_ROLE_KEY)=')"
  export API_URL ANON_KEY SERVICE_ROLE_KEY
  pnpm test:api
  ```
- **Local Edge Functions stop after a Docker restart.** If the deletion checks fail with HTTP 503 ("name resolution failed"), the edge runtime container has exited. Run `docker start supabase_edge_runtime_pickle-hub`, or `pnpm exec supabase stop` and `pnpm db:start`.
