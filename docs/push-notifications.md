# Push notifications

## How it works

1. Server-side functions (new message, offer, deal update) call `notify_user`. It checks the recipient's `notification_preferences` and inserts a row into `notifications`. Chat messages also create a notification row (category `messages`), which drives push. The in-app notification centre hides that category because chats have their own unread badges.
2. An `AFTER INSERT` trigger on `notifications` (`dispatch_push_notification`) calls the `send-push` Edge Function through `pg_net`. It reads the function URL and a shared secret from **Vault** (`push_function_url`, `push_function_secret`). If either is missing, push is skipped and the in-app notification still exists.
3. `send-push` checks the `x-push-secret` header with a constant-time comparison. It loads the notification and the recipient's tokens with the service role, sends them to the Expo Push API, and deletes tokens that Expo reports as `DeviceNotRegistered`.
4. The app registers an Expo push token after sign-in (`register_push_token`), only if permission was already granted. Otherwise the user opts in from **Profile → Notification settings**. Tapping a notification opens the screen in its `data.href`. Sign-out unregisters the device's token.

No message content beyond the short preview is sent to Expo, and no payment data exists anywhere in the system.

## Requirements

| Needed                                     | Why                                                                                                       |
| ------------------------------------------ | --------------------------------------------------------------------------------------------------------- |
| Development or store build                 | Expo Go can't receive push (SDK 53+). The app detects Expo Go and explains this in Notification settings. |
| Physical device                            | Emulators and simulators don't get Expo push tokens reliably.                                             |
| Expo account and `EAS_PROJECT_ID`          | Tokens are issued per EAS project. Run `npx eas-cli@latest init` and put the ID in `apps/mobile/.env`.    |
| Android: Firebase (FCM) credentials in EAS | Expo delivers to Android through FCM. Upload them with `eas credentials` (free).                          |
| iOS: Apple Developer Program ($99/year)    | APNs keys need a paid Apple account. EAS can create them for you.                                         |

## Local setup (already done in this repo)

- `supabase/functions/.env` (git-ignored, copied from `.env.example`) sets `PUSH_FUNCTION_SECRET=local-dev-push-secret`.
- `supabase/seed.sql` stores the matching Vault secrets and the URL `http://supabase_kong_pickle-hub:8000/functions/v1/send-push` (the API gateway inside the Docker network).
- `supabase/config.jsonc` turns off JWT verification for `send-push`, because it's called by the database with the shared secret, not by users.
- Serve functions locally with `pnpm exec supabase functions serve` (the local stack also serves them on start).

**Verified locally (2026-12-07):** inserting a notification fires the trigger, `pg_net` calls the function, the function calls Expo, and Expo's `DeviceNotRegistered` reply for a test token removes that token. **Not yet verified:** delivery to a real phone, which needs the requirements above.

## Hosted setup (you do this, with your accounts)

1. Generate a long random secret, for example in PowerShell: `[Convert]::ToBase64String((1..48 | % { Get-Random -Max 256 }))`.
2. Deploy the function and set the secret:
   ```powershell
   pnpm exec supabase functions deploy send-push --no-verify-jwt
   pnpm exec supabase secrets set PUSH_FUNCTION_SECRET=<secret>
   ```
3. In the dashboard SQL editor, store the URL and the same secret in Vault:
   ```sql
   select vault.create_secret('https://<project-ref>.supabase.co/functions/v1/send-push', 'push_function_url');
   select vault.create_secret('<secret>', 'push_function_secret');
   ```
4. Optional: if you turn on **Enhanced push security** in your Expo account, also run `supabase secrets set EXPO_ACCESS_TOKEN=<token>`.
5. Build a development build (see [eas-build.md](eas-build.md)), sign in, and turn on notifications in **Profile → Notification settings**.

To rotate the secret, update it in both places (the function secret and the Vault entry).
