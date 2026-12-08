# Android and iOS testing

| Capability                                              | Expo Go                                                                                 | Development build |
| ------------------------------------------------------- | --------------------------------------------------------------------------------------- | ----------------- |
| All Phase 1–2 screens (auth, browsing, selling, images) | ✅                                                                                      | ✅                |
| Real-time chat (Phase 3)                                | ✅                                                                                      | ✅                |
| **Push notifications** (Phase 3)                        | ❌ (not supported in Expo Go since SDK 53; the app detects this and skips registration) | ✅                |
| Final app icon, splash and name                         | ❌                                                                                      | ✅                |

- **Android dev build:** run `pnpm --filter @picklehub/mobile exec expo run:android` locally (Android Studio), or `eas build --profile development --platform android` (free Expo account).
- **iOS on a physical iPhone:** Expo Go works without any paid account. **Development builds, TestFlight and the App Store require the Apple Developer Program ($99/year).** EAS builds iOS in the cloud, so no Mac is needed.
- **Maestro E2E** (later phases) runs against the Android emulator on Windows. Running Maestro against iOS requires macOS.

**Status as of Phase 3:** Android emulator runs in Expo Go were performed for Phases 2 and 3 (see [testing.md](testing.md)). No physical-device run, development build or push delivery to a phone has been performed by me.

## Connecting a phone to the local backend (Expo Go)

- `pnpm mobile` starts in Expo Go mode (`expo start --go`). Scan the QR code from inside Expo Go on Android, or with the Camera app on iPhone. Use `pnpm --filter @picklehub/mobile start:dev-client` only once a development build is installed.
- The phone must reach ports **8081** (app server) and **54321** (Supabase) on your PC. On Windows, allow them in the firewall (admin PowerShell): `New-NetFirewallRule -DisplayName "Pickle Hub dev (Expo + Supabase)" -Direction Inbound -Protocol TCP -LocalPort 8081,54321 -Action Allow -Profile Any`. Third-party security suites (such as 360 Total Security) may block them too.
- `EXPO_PUBLIC_SUPABASE_URL` in `apps/mobile/.env` must use your PC's current Wi-Fi IP. If the QR code shows a `172.x` address (WSL/Hyper-V adapter), start with `$env:REACT_NATIVE_PACKAGER_HOSTNAME="<your Wi-Fi IP>"; pnpm mobile` or enter `exp://<your Wi-Fi IP>:8081` manually in Expo Go.
- **"Failed to download remote update"** in Expo Go means the phone opened a connection to the app server but couldn't download the app from it. Usually the firewall or security suite blocks the port, or the phone is on a different network or guest Wi-Fi with client isolation. Check that `http://<your Wi-Fi IP>:8081/status` opens in the phone's browser.
- **Android emulator:** `adb reverse tcp:8081 tcp:8081`, then open `exp://127.0.0.1:8081` in Expo Go. This avoids the firewall entirely. The emulator reaches Supabase at your LAN IP as usual.
- Opening `http://localhost:8081` in a desktop browser shows a blank page: the web target isn't set up (the app targets Android and iOS only).
- Expo Go's floating gear button can cover the onboarding "Skip" link. It exists only in development.

## Manual checklist for Phase 2

Sign in as `seller@picklehub.test` / `PickleHub123`. The phone must reach your PC's local Supabase (`EXPO_PUBLIC_SUPABASE_URL` set to your LAN IP), or point the app at a hosted project.

1. Home shows the six "DEV ·" listings in the rails. Change the location chip, and "Near you" updates.
2. Explore: search "selkirk", try filters (price 5000–10000, category Paddles, a face material), and clear them.
3. Tap Sell: take a photo and pick two from the gallery, reorder them, fill in details, specs and pricing, then preview and publish. The listing opens with the gallery.
4. Close the sell flow halfway, tap Sell again, and choose "Continue" when asked to continue your listing, and confirm the draft is restored.
5. My Listings: mark reserved, then sold. Archive and relist another listing.
6. Sign in as `buyer@picklehub.test` on a second device or after signing out: save the new listing, and check Saved items and "Recommended for you".
7. Deny camera permission once and confirm the app explains how to enable it.

## Manual checklist for Phase 3

Use two phones (or a phone and the emulator), one signed in as `seller@picklehub.test` and one as `buyer@picklehub.test` (password `PickleHub123`). Run `pnpm db:reset` first for a clean state.

1. Buyer: open a seller listing → **Chat with seller** → send a text. Seller: the Inbox tab shows a badge and the chat updates live; open it, and the buyer sees "Seen".
2. Buyer: send a photo from the camera and one from the gallery. Both appear for the seller; tap one to view it full screen.
3. Buyer: **Make an offer** below the price. Seller: the offer card shows Accept, Counter and Decline. Counter with a higher amount; the buyer sees the counteroffer and can accept or decline.
4. Accept. Both sides see "Deal reserved" in the chat, and the listing shows Reserved.
5. Open the deal: set handover details, then both confirm. The deal completes and the listing shows Sold. Notifications appear under the bell on Home.
6. On another listing, make an offer, then cancel the deal after accepting (with a reason): the listing returns to active.
7. Profile → Notification settings: turn categories off and on. In Expo Go the push card explains that push needs the installed app.
8. Turn off Wi-Fi in a chat, send a message (it fails and is removed, with an error), turn Wi-Fi back on, and send again.

## Manual checklist for Phase 4

Accounts as in Phase 3 (`seller@`, `buyer@`, password `PickleHub123`). Run `pnpm db:reset` first.

1. As a guest, open a listing → tap the seller card. The public profile shows listings and "No reviews yet".
2. Sign in as the buyer → Profile → **Edit profile**. Change the photo (camera, then library), then **Remove photo**. Change the bio and save.
3. Complete a deal (Phase 3 checklist steps 3–5). On the completed deal, both sides see **Leave a review**; submit stars and a comment. The other side's profile shows the review and rating, and they get a notification.
4. On the review, tap the flag → report it. Reporting again shows "already reported".
5. Listing details → flag → report the listing with "Other" and short details (refused), then longer details (accepted).
6. In a chat → ⋯ → **Block**. The composer is replaced by a blocked notice; the other phone can't send messages or offers. Profile → **Blocked users** → **Unblock**; contact works again.
7. Profile → **Help**: the FAQ opens and links to the guidelines.
8. Profile → **Account** → **Delete account** with a throwaway account (create one by signing up): a wrong password is refused; with an open deal it's refused with a message; otherwise you're signed out, and signing in again fails. The account's profile shows "Deleted user". Locally the Edge Function runs automatically with `supabase start`; on a hosted project deploy it first (see [supabase-setup.md](supabase-setup.md)).
9. Suspension: in Studio, set a test user's `profiles.status` to `suspended`. The app shows a notice on Home and Profile, and selling, chatting and offers are refused with a clear message.

## Manual checklist: device location

1. Fresh install (or clear app data): after onboarding, Home asks for location permission once. Allow it: the location chip shows your city and "Nearby" uses it.
2. Deny it instead: Home keeps your profile city (or "Set your location") and doesn't ask again on its own.
3. Tap the location chip → **Use my current location**: it finds your city, or explains why not (permission off, location services off, no match). When permission was permanently denied, **Open Settings** opens the app's settings.
4. Profile setup, Edit profile and the sell flow's location field have the same option.
