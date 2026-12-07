# Windows development setup

| Tool               | Notes                                                                                                                                                                |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Node.js 24 LTS     | https://nodejs.org. Check with `node -v`.                                                                                                                            |
| pnpm               | `npm install -g pnpm`. The repo pins pnpm 12 in `package.json`.                                                                                                      |
| Git                | https://git-scm.com                                                                                                                                                  |
| Docker Desktop     | Per-user install with the **WSL 2** backend. Needed for local Supabase.                                                                                              |
| Android Studio     | Optional. Provides the Android emulator and local Android dev builds. In SDK Manager, install an API 35+ system image, then create a Pixel device in Device Manager. |
| VS Code extensions | ESLint, Tailwind CSS IntelliSense, Expo Tools                                                                                                                        |

No Mac or Xcode is needed. iOS builds run in the cloud on EAS.

Then follow the Quick start in the [README](../README.md).

## Running on devices

- **Physical phone with Expo Go** (fastest): install Expo Go, connect the phone to the same Wi-Fi as the PC, run `pnpm mobile` and scan the QR code. Set `EXPO_PUBLIC_SUPABASE_URL` to your PC's LAN IP. Windows Firewall may ask to allow Node and Docker on private networks; allow it.
- **Android emulator:** start it from Android Studio, then press `a` in the Expo terminal. Use `http://10.0.2.2:54321` as the Supabase URL.
