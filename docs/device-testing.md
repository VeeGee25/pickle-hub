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

**Status as of Phase 2:** no physical-device or emulator run has been performed yet. Verification so far is typecheck, lint, unit tests, database tests, an Android Metro production bundle (`expo export`), and API-level tests against the local backend (auth, and the sell/upload/search path).

## Connecting a phone to the local backend (Expo Go)

- `pnpm mobile` starts in Expo Go mode (`expo start --go`). Scan the QR code from inside Expo Go on Android, or with the Camera app on iPhone. Use `pnpm --filter @picklehub/mobile start:dev-client` only once a development build is installed.
- The phone must reach ports **8081** (app server) and **54321** (Supabase) on your PC. On Windows, allow them in the firewall (admin PowerShell): `New-NetFirewallRule -DisplayName "Pickle Hub dev (Expo + Supabase)" -Direction Inbound -Protocol TCP -LocalPort 8081,54321 -Action Allow -Profile Any`. Third-party security suites (such as 360 Total Security) may block them too.
- `EXPO_PUBLIC_SUPABASE_URL` in `apps/mobile/.env` must use your PC's current Wi-Fi IP. If the QR code shows a `172.x` address (WSL/Hyper-V adapter), start with `$env:REACT_NATIVE_PACKAGER_HOSTNAME="<your Wi-Fi IP>"; pnpm mobile` or enter `exp://<your Wi-Fi IP>:8081` manually in Expo Go.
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
