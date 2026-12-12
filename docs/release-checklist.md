# Release checklist (Android, Google Play)

What's left between the tested preview APK (Phase 6e) and Pickle Hub on Google Play. Items marked 💳 cost money; ⚖️ need a professional. Nothing is built for production, submitted or published without your go-ahead.

## 1. Legal and policy

- [ ] ⚖️ Have the draft Terms, Privacy Policy and Community Guidelines reviewed (Data Privacy Act: NPC registration or a DPO; DTI e-commerce rules). Remove the "draft" labels in the app afterwards.
- [ ] Decide the minimum age and add it to the Terms (they don't state one yet). Google Play asks for it.
- [ ] Publish the Privacy Policy at a public web address. Google Play requires the URL.
- [ ] Publish a web page that explains how to delete an account (in the app: Profile → Account → Delete account) and how to ask for deletion by email. Google Play requires a web link for account deletion, not just the in-app button.

## 2. Hosted Supabase

Already done: all migrations, `delete-account`, `cleanup-storage` and `send-push`, their secrets and Vault entries, email confirmation, Google provider ([supabase-setup.md](supabase-setup.md)).

- [ ] **Custom SMTP** (Authentication → SMTP). The built-in sender only allows a few emails an hour, so sign-up codes stop arriving with real traffic. A transactional provider with a free tier is enough to start.
- [ ] Check the email templates show the 6-digit code and use the Pickle Hub name.
- [ ] 💳 **Plan.** Free projects pause after a week without activity and have no downloadable backups. For a live marketplace, the Pro plan (daily backups, no pausing) is the safe choice.
- [ ] Run **Advisors → Security** and **Performance** in the dashboard and fix anything new.

## 3. Admin dashboard

- [ ] Host it on Vercel: [admin-hosting.md](admin-hosting.md) (💳 check Vercel's terms: Hobby is non-commercial only).
- [ ] Click through each action once against the hosted project (suspend and restore a test account, feature a listing, resolve a test report).

## 4. Production build (EAS)

- [ ] Create the **production** environment variables on EAS. Only `preview` has them now:
  ```powershell
  cd apps/mobile
  npx eas-cli@latest env:create --environment production --name EXPO_PUBLIC_SUPABASE_URL --value https://<project-ref>.supabase.co --visibility plaintext
  npx eas-cli@latest env:create --environment production --name EXPO_PUBLIC_SUPABASE_ANON_KEY --value <anon key> --visibility plaintext
  npx eas-cli@latest env:create --environment production --name EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID --value <web client id> --visibility plaintext
  ```
- [ ] Set the app version in `apps/mobile/app.config.ts` (`version: '1.0.0'` for the first release). The Android `versionCode` is managed by EAS and goes up by one on every production build (`autoIncrement`, `appVersionSource: remote`).
- [ ] Build: `npx eas-cli@latest build --profile production --platform android`. This makes an `.aab` (app bundle) signed with the same EAS key as the preview APK.
- [ ] Push: the FCM credentials already uploaded to EAS belong to the app (`ph.picklehub.app`), so production builds use them too. Check a push arrives on the production build.

## 5. Google Play Console

- [ ] 💳 Create a developer account ($25, one-time) and the app (name, default language, free).
- [ ] **New personal accounts must run a closed test** with at least 12 testers for 14 days before they can publish to production. Plan for it; an organisation account (needs a D-U-N-S number) doesn't have this rule.
- [ ] Store listing: short and full description, 512×512 icon, 1024×500 feature graphic, at least 2 phone screenshots.
- [ ] App content forms:
  - **Data safety:** the app collects email, name and username, approximate location (optional), photos, messages, and the push token. Data is encrypted in transit; users can delete their account.
  - **Content rating** questionnaire (users can chat and trade with each other).
  - **Target audience:** pick the minimum age (18+ is usual for a marketplace with chat and in-person meetups). The draft Terms don't state one yet; add it there first (section 1).
  - Privacy Policy URL and account deletion URL (section 1).
- [ ] Upload the first `.aab` by hand to the internal testing track. After that, `eas submit -p android` can upload builds, but it needs a Google service-account key (stored on EAS, never in the repo).
- [ ] **Play App Signing:** Google re-signs the app with its own key. Copy that key's SHA-1 (Play Console → Test and release → App integrity), create a **second Android OAuth client** with it ([google-sign-in.md](google-sign-in.md)), and add its client ID to the Supabase Google provider. Without it, Google sign-in fails in the Play Store version only.

## 6. Final checks on the Play build

- [ ] Install from the testing track on a real phone and repeat the 6e smoke test: Google and email sign-in, browse and search, sell with a photo, a full deal with a second account, push.
- [ ] Delete a test account from the app and check it's gone in the admin dashboard.

## Later: iPhone

- 💳 Apple Developer Program ($99/year), then an iOS build and TestFlight.
- App Store rules require **Sign in with Apple** when Google sign-in is offered (Guideline 4.8).
- An iOS OAuth client for Google (bundle ID `ph.picklehub.app`) and `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID`.
- APNs credentials for push (`eas credentials`).
