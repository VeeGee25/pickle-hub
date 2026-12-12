# Feature implementation checklist

Legend: ✅ done and verified · 🟡 interim screen (replaced in the noted phase) · ⬜ not started

## Phase 1: Foundation ✅

- ✅ pnpm monorepo (mobile, admin, shared, supabase)
- ✅ TypeScript strict, ESLint, Jest, Vitest, pgTAP
- ✅ Design tokens, light and dark mode with persisted preference, Inter font, UI primitives
- ✅ Supabase migrations: helpers, reference data (1,634 PSGC locations, 12 categories with attributes, brands), profiles, roles, notification preferences, audit logs, avatars bucket, RLS
- ✅ Encrypted session persistence, sign-up with 6-digit email verification, sign-in, forgot and reset password, sign-out
- ✅ Onboarding (first launch), profile setup (username availability, PSGC location picker), route guards, guest browsing
- ✅ Five tabs with a raised Sell action; Profile with appearance setting and legal links
- ✅ Draft Terms, Privacy Policy and Community Guidelines (marked as drafts)
- ✅ `app.config.ts` (bundle IDs, scheme, permissions, splash), `eas.json` profiles
- ✅ Admin app scaffold (features added in Phase 5)

## Phase 2: Core marketplace ✅

- ✅ `listings`, `listing_images` and `favorites` tables with RLS, column privileges, attribute validation against the category definition, and a rate limit of 30 listings a day
- ✅ `listing-images` bucket (public read, 5 MB, JPEG/PNG/WebP); uploads only into `<own user id>/<own listing id>/`
- ✅ RPCs: `publish_listing`, `set_listing_status`, `sync_listing_images`, `search_listings` (full-text, trigram, brand, filters, 4 sort orders), `search_suggestions`, `recommended_listings`
- ✅ Home: greeting, browse-location chip (PSGC), search entry, safety and selling banner, categories, and rails for Recently listed, Featured (admin-curated), Near you (same city, then province), Recommended for you (from your favorites; hidden when there's no signal), Brand new, and Pre-owned
- ✅ Explore: debounced search, suggestions, recent searches (on device), filter sheet (sort, category, category specs, condition, price range, location, brands), infinite 2-column grid, pull to refresh
- ✅ Listing details: photo gallery, status and condition badges, specs, description, seller card, safety note, similar items, share, favorite
- ✅ Owner actions: edit, publish, mark reserved or sold, archive, relist, delete draft
- ✅ Sell flow: photos (camera or gallery, resized to 1600 px JPEG with EXIF stripped, up to 10, reorder and remove), details, category specs, pricing and delivery, preview, then publish or save draft. The draft is kept on the device until it's saved, and a failed save can be retried without creating duplicates.
- ✅ My Listings (by status) and Saved items (favorites, optimistic updates)
- ✅ Listing details: Chat with seller and Make offer (Phase 3). 🟡 Report listing and the public seller profile come in Phase 4.

## Phase 3: Communication and transactions ✅

- ✅ Tables `conversations`, `messages`, `offers`, `transactions`, `notifications`, `push_tokens` and `blocked_users`, with RLS. All writes go through RPCs that lock rows, validate input and rate-limit: 50 new chats a day, 20 messages a minute and 1,000 a day, 20 offers a day.
- ✅ Inbox: conversations sorted by latest message, listing thumbnail, unread counts, and an unread badge on the tab. Updates live.
- ✅ Chat: live messages over Supabase Realtime, older messages loaded on scroll, optimistic sending, photos from camera or gallery in a **private** bucket (signed URLs, participants only), "Seen" receipts, listing strip, deal banner, safety reminder, and a full-screen photo viewer.
- ✅ Offers: make (from listing details or chat), accept, decline, counter (seller), and withdraw. Offers expire after 48 hours (checked by the server and by a 15-minute `pg_cron` job). One pending offer per buyer per listing. Fixed-price listings send "Buy at this price" requests. Offer cards appear in the chat. My offers screen shows Sent and Received.
- ✅ Accepting an offer reserves the listing atomically and creates the deal; competing offers are cancelled. Concurrent accepts are tested: exactly one wins.
- ✅ Deals: handover method and details (changing them resets confirmations), confirmation by each party, completion when both confirm (listing marked sold), cancel with reason (listing returns to active), report a problem (deal put on hold), and safety tips. My deals screen.
- ✅ Notifications: written by the server and filtered by preferences; in-app notification centre with unread badge on Home; Notification settings screen with push opt-in and per-category switches.
- ✅ Push: `send-push` Edge Function triggered from the database through `pg_net`, token registration and cleanup. Delivery to a real Android phone verified with the preview APK (Phase 6e). See [push-notifications.md](push-notifications.md).
- ✅ Blocking UI and reviews were added in Phase 4. ✅ Disputes are recorded and put the deal on hold; the admin closes them in the dashboard (Phase 5).

## Phase 4: Community and safety ✅

- ✅ Public profiles (`/user/<id>`, open to guests): photo, name, @username, location, join date, rating summary, bio, and Listings and Reviews tabs. Suspended and deleted accounts show a notice and no listings. Reached from listing details, the chat header and your own Profile tab.
- ✅ Edit profile: username (30-day rule, live availability check), display name, location, bio, and a profile photo (camera or library, square crop, 512 px JPEG; replace or remove).
- ✅ Reviews: after a **completed** deal, each party can review the other once (1–5 stars, optional comment) within 30 days. Ratings on profiles are computed by the database from published reviews only (no fabricated ratings; "No reviews yet" when empty). The reviewee is notified.
- ✅ Reporting: listings (flag button on listing details), users and conversations (⋯ menus), and reviews (on each review card). Reasons: counterfeit, prohibited item, scam, harassment, spam, inappropriate, other (needs details). One open report per target per user; 10 reports a day.
- ✅ Block and unblock from a profile or a chat. Blocking cancels pending offers between the two users and stops chats, messages and offers both ways. The blocked person isn't told who blocked them. **Blocked users** screen with Unblock.
- ✅ Suspension handling: suspended users see a notice on Home and Profile and get a clear message when they try to sell, chat or make offers. Deleted accounts are signed out.
- ✅ Suspended accounts are stopped at the button (`useRequireActive`): tapping a restricted action shows an "Account suspended" pop-up, and the action never starts. Restricted actions: Sell, New listing, Edit listing, Publish or Relist, saving in the listing form, Chat with seller, Make an offer, accept/counter/decline/withdraw an offer, deal actions (confirm, handover details, cancel, report a problem), Leave a review, and Edit profile. In a chat, the message box is replaced by a locked bar. Still allowed: browsing, reading messages, favorites, reports, blocking, archiving or marking your own listings, and deleting your account. The status reloads when the "Account suspended" or "Account restored" notice arrives, or when the database rejects an action, so it updates without restarting the app. Unit-tested, and checked in the app by the Maestro flow `06-suspension` (Sell, Chat with seller, Edit profile; Phase 6d).
- ✅ Help screen (FAQ on buying, selling, offers, deals, safety, reporting and accounts) with links to the draft Terms, Privacy and Guidelines.
- ✅ Account screen with **Delete account**: password plus typing DELETE. The `delete-account` Edge Function re-checks the password, refuses while deals are open, removes personal data and photos, anonymises the profile ("Deleted user") and soft-deletes the login. See [database.md](database.md#account-deletion).
- ✅ Reports are stored and visible only to moderators; the admin reviews them in the dashboard queue (Phase 5).
- 🟡 Listings from users you blocked still appear in Home and Explore (you just can't contact them). Hiding them from feeds is a possible later improvement.

## Added between Phases 4 and 5

- ✅ Brand: Pickle Hub logo (in-app, app icon, adaptive icon, splash, favicon).
- ✅ Device location: optional "Use my current location" (approximate, foreground only) and a one-time prompt on Home. See [architecture.md](architecture.md).
- ✅ Google sign-in: works on a real Android phone with the preview APK (Phase 6e). The Play Store version will need a second Android OAuth client for Google's signing key ([release-checklist.md](release-checklist.md)). See [google-sign-in.md](google-sign-in.md).

## Phase 5: Admin dashboard ✅

See [admin-dashboard.md](admin-dashboard.md).

- ✅ Sign-in with email and password; `proxy.ts` refreshes the session, and `requireAdmin()` checks `is_admin()` on every page and action. No service-role key.
- ✅ Every change goes through an `admin_*` database function that checks `is_admin()`, notifies the people affected and writes the audit log
- ✅ Overview: live counts, sign-ups per day (30 days), active listings by category
- ✅ Reports queue and report detail with the reported listing, user, review or chat (reading a chat is audit-logged); reviewing, resolving and dismissing with notes; the reporter is told it was reviewed
- ✅ Deals and disputes: close as completed (listing sold) or cancelled (listing back on sale); both people are notified
- ✅ Users: search by username, name, email or id; detail page; suspend (pending offers cancelled, user notified) and restore
- ✅ Listings: search and filter; feature or unfeature; remove with a reason (blocked while a deal is open); restore to the previous state
- ✅ Reviews: hide (reviewer notified, rating recalculated) and republish
- ✅ Catalog: categories, attributes (key and type fixed after creation; delete only when unused) and brands
- ✅ Audit log viewer with filters
- ✅ Tests: pgTAP `05_admin.sql` (53 checks), Vitest (40), page smoke test on the local stack
- ✅ Migration pushed to the hosted project on 2026-12-11, and your admin row exists there. 🟡 Hosting on Vercel is prepared but not deployed yet ([admin-hosting.md](admin-hosting.md)); until then it runs locally.
- 🟡 No one has clicked through the actions in a browser yet; the database rules behind them are tested.

## Phase 6: Production preparation ✅

Details and numbers are in [testing.md](testing.md) (Phase 6a–6e results).

- ✅ 6a Security: storage hardening (buckets can't be listed, owner-only writes), `pg_net` moved to its own schema, daily orphaned-photo cleanup (`cleanup-storage`), suspended sellers can't change photos, GitHub Actions CI (formatting, typecheck, lint, unit tests, admin build, pgTAP, `db lint`, security advisor). See [security.md](security.md).
- ✅ 6b Performance: indexes and query rewrites for Home rails, search, recommendations, inbox and badge counts (search with text 1,070 → 18 ms on 50,000 listings); listing thumbnails for cards.
- ✅ 6c Accessibility: WCAG contrast for every colour pair, a `border-strong` token for controls, screen-reader roles and labels, headings, touch targets. See [accessibility.md](accessibility.md).
- ✅ 6d Maestro end-to-end: 6 flows (guest browse, sign-up, search and filters, create listing, deal loop, suspension) pass on an Android emulator; a large-text pass. Fixed: sheet buttons hidden behind the keyboard on Android, clipped tab labels at large text.
- ✅ 6e Android preview APK on EAS against the hosted project. Hosted backend fully up to date (migrations, all three Edge Functions, secrets). The user tested it on a real phone: Google and email sign-in, browse, sell, a full deal, push. All passed.
- ✅ 6f Docs: [release-checklist.md](release-checklist.md) (steps to Google Play), [admin-hosting.md](admin-hosting.md) (Vercel), and security headers for the hosted dashboard.
- ⬜ Not done: iOS build, TalkBack/VoiceOver on a device, Vercel deployment, store submission.
