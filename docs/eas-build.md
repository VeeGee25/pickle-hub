# EAS build and deployment

Profiles in `apps/mobile/eas.json`:

| Profile       | Android             | iOS                                                   | Use                                            |
| ------------- | ------------------- | ----------------------------------------------------- | ---------------------------------------------- |
| `development` | APK with dev client | Device build (needs Apple Developer)                  | Daily development with native modules and push |
| `preview`     | Internal APK        | Ad hoc (needs Apple Developer and registered devices) | Testers                                        |
| `production`  | AAB for Google Play | App Store or TestFlight                               | Store release                                  |

## First-time setup (requires your accounts)

```powershell
cd apps/mobile
npx eas-cli@latest login            # your Expo account (free)
npx eas-cli@latest init             # done: project @admin.picklehub/pickle-hub (ID in app.config.ts)
npx eas-cli@latest env:create       # add EXPO_PUBLIC_SUPABASE_URL / _ANON_KEY for each environment
npx eas-cli@latest build --profile preview --platform android
```

Identifiers are `ph.picklehub.app` (Android package and iOS bundle ID) and the URL scheme `picklehub://`. Change these **before** the first store submission; they can't be changed afterwards.

Store submission needs a Google Play Console account ($25 one-time) and the Apple Developer Program ($99/year). Nothing is built, submitted or published without your explicit go-ahead.

## Status (2026-12-11)

- EAS project: `@admin.picklehub/pickle-hub` (ID `a9efc2f1-8463-481e-b849-b7e85fdd1c5d`, set in `app.config.ts`; `EAS_PROJECT_ID` overrides it).
- `preview` environment variables on EAS (plaintext, public values copied from `apps/mobile/.env`): `EXPO_PUBLIC_SUPABASE_URL` (hosted project), `EXPO_PUBLIC_SUPABASE_ANON_KEY`, `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`. Change them with `npx eas-cli@latest env:update` (or on expo.dev); a new build picks them up.
- Android signing key: generated and stored by EAS (Expo servers). SHA-1 `39:72:99:5A:26:C9:ED:D4:F0:BA:0D:2F:EC:2D:1F:69:67:10:2A:66` (read from the APK with `apksigner verify --print-certs`; the expo.dev project sidebar has no Credentials item); Google sign-in on Android needs an Android OAuth client with that fingerprint ([google-sign-in.md](google-sign-in.md)).
- First preview APK: build `e7e113f5-19ff-45e1-a332-0165134df161`, finished 2026-12-11 (~20 min). Download link and install QR are on the build page on expo.dev (Builds). On a real phone (2026-12-12, by the user): all smoke checks passed (see testing.md, Phase 6e results).
