# Google sign-in

"Continue with Google" appears on the Sign in and Create account screens. It uses Google's native account picker (`@react-native-google-signin/google-signin`, the free "Original" API). Google returns an ID token, and the app signs in to Supabase with it (`supabase.auth.signInWithIdToken`). No Google password reaches the app or the database.

**The button is hidden until it's configured, and always in Expo Go**, because the library has native code that Expo Go doesn't include. Test it in a real build: the Android APK, or a development build (see [eas-build.md](eas-build.md)).

## How it behaves

- **New Google users** skip email verification (Google already verified the address) and go through profile setup. The display name is prefilled from Google.
- **Existing email users** who pick a Google account with the same email: Supabase links the two sign-in methods to one account when the email is verified on both sides. Test this before relying on it.
- **Sign out** also signs out of Google on the device, so the account picker shows next time.
- **Delete account:** accounts created with Google have no password. They confirm by choosing their Google account again; the app refuses a different Google account, and the server only accepts the deletion within 10 minutes of that confirmation. Accounts with a password still enter it.

## What you need to set up (your Google account; free)

1. **Google Cloud project:** https://console.cloud.google.com → create a project (for example "Pickle Hub").
2. **OAuth consent screen** (Google Auth Platform → Branding / Audience): app name "Pickle Hub", support email, and links to your privacy policy and terms once you have a website. While in "Testing" mode only the test users you add can sign in; publish it before sharing the app widely.
3. **OAuth clients** (Google Auth Platform → Clients → Create client):
   - **Web application:** used by the app as `webClientId` and by Supabase. Leave **Authorized JavaScript origins** empty. Under **Authorized redirect URIs**, add `https://<project-ref>.supabase.co/auth/v1/callback`. The phone app doesn't use it, but a web sign-in (such as the admin site) would. Copy its **Client ID** and **Client secret**.
   - **Android:** package name `ph.picklehub.app` and the **SHA-1 fingerprint of the key that signs your APK**. Get it with `npx eas-cli@latest credentials -p android` (EAS builds), or `keytool -list -v -keystore <keystore>` for a local build. Create one Android client per signing key (debug/development, EAS, and later Google Play's app-signing key from the Play Console).
   - **iOS** (only when you build for iPhone): bundle ID `ph.picklehub.app`.
4. **App configuration:** in `apps/mobile/.env` (and as EAS environment variables for cloud builds):
   ```
   EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID=<web client id>.apps.googleusercontent.com
   EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID=<ios client id>.apps.googleusercontent.com   # iOS only
   ```
   Client IDs are public identifiers, not secrets. **The client secret never goes in the app.**
5. **Hosted Supabase:** Dashboard → Authentication → Sign In / Providers → **Google**: enable it; **Client IDs** = the web client ID first, then the Android and iOS client IDs, comma-separated; **Client Secret** = the web client's secret; turn on **Skip nonce check** (the native library can't pass a nonce on Android).
6. **Rebuild the app.** The native library and the iOS URL scheme are added at build time.

## Local Supabase (optional)

`supabase/config.jsonc` has an `auth.external.google` block, off by default. To test against the local stack, set `enabled: true` and `client_id`, put the web client secret in the environment as `SUPABASE_AUTH_EXTERNAL_GOOGLE_SECRET`, and restart with `supabase stop` and `supabase start`. Don't commit real client IDs or the secret.

## iOS and the App Store

If the iPhone app offers Google sign-in, App Store Guideline 4.8 requires an equivalent privacy-focused option, in practice **Sign in with Apple**. Add it together with the first iOS build (it needs the Apple Developer Program).
