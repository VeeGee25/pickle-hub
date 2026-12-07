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
- ✅ Admin app scaffold (builds; features in Phase 5)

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
- 🟡 Listing details: Chat with seller and Make offer come in Phase 3. Report listing and the public seller profile come in Phase 4.

## Phase 3: Communication and transactions ⬜

- 🟡 Inbox with real-time chat: currently an empty state
- ⬜ Chat and Make offer buttons on listing details
- ⬜ Offers state machine, transactions, notifications, push

## Phase 4: Community and safety ⬜

- ⬜ Report listing, public seller profiles, edit profile and avatar, reviews, reporting, blocking, account deletion, notification preferences screen

## Phase 5: Admin dashboard ⬜

## Phase 6: Production preparation ⬜
