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
npx eas-cli@latest init             # creates the EAS project; put the printed project ID in EAS_PROJECT_ID
npx eas-cli@latest env:create       # add EXPO_PUBLIC_SUPABASE_URL / _ANON_KEY for each environment
npx eas-cli@latest build --profile preview --platform android
```

Identifiers are `ph.picklehub.app` (Android package and iOS bundle ID) and the URL scheme `picklehub://`. Change these **before** the first store submission; they can't be changed afterwards.

Store submission needs a Google Play Console account ($25 one-time) and the Apple Developer Program ($99/year). Nothing is built, submitted or published without your explicit go-ahead.
