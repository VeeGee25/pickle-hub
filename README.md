# Pickle Hub

**Your Court. Your Gear. Your Marketplace.**

Pickle Hub is a peer-to-peer marketplace for new and pre-owned pickleball gear in the Philippines (prices in PHP, PSGC cities and municipalities). One account can both buy and sell.

| Part                         | Stack                                                                              | Path                                 |
| ---------------------------- | ---------------------------------------------------------------------------------- | ------------------------------------ |
| Mobile app (Android and iOS) | Expo SDK 58, React Native 0.88, Expo Router, NativeWind 4, TanStack Query, Zustand | [`apps/mobile`](apps/mobile)         |
| Admin dashboard              | Next.js 16, Tailwind CSS 4                                                         | [`apps/admin`](apps/admin)           |
| Shared code                  | Zod schemas, domain constants, state machines, generated DB types                  | [`packages/shared`](packages/shared) |
| Backend                      | Supabase (Postgres 17, Auth, Storage, Realtime), migrations, pgTAP tests           | [`supabase`](supabase)               |

## Quick start (Windows)

Prerequisites: Node 20.19 or later (24 recommended), pnpm (`npm i -g pnpm`), Git, and Docker Desktop (WSL 2 backend). For the Android emulator you also need Android Studio. Full details are in [docs/windows-setup.md](docs/windows-setup.md).

```powershell
pnpm install                 # install all workspaces
pnpm db:start                # start local Supabase in Docker (first run downloads images)
pnpm db:reset                # apply migrations and load the DEV seed data
copy apps\mobile\.env.example apps\mobile\.env   # then fill it in (see below)
pnpm mobile                  # start Expo; scan the QR code with Expo Go
```

`apps/mobile/.env` for local development:

```
EXPO_PUBLIC_SUPABASE_URL=http://<your PC's LAN IP>:54321   # Android emulator: http://10.0.2.2:54321
EXPO_PUBLIC_SUPABASE_ANON_KEY=<"Publishable" key printed by `pnpm exec supabase status`>
```

Local test accounts (seed data, local stack only, password `PickleHub123`): `admin@picklehub.test`, `seller@picklehub.test`, `buyer@picklehub.test`. Emails sent locally, including verification codes, appear in Mailpit at http://127.0.0.1:54324.

## Everyday commands

| Command          | What it does                                                                   |
| ---------------- | ------------------------------------------------------------------------------ |
| `pnpm typecheck` | TypeScript in every package                                                    |
| `pnpm lint`      | ESLint (mobile and admin)                                                      |
| `pnpm test`      | Vitest (shared, admin) and Jest (mobile)                                       |
| `pnpm db:test`   | pgTAP database and RLS tests (local stack must be running)                     |
| `pnpm db:types`  | Regenerate `packages/shared/src/database.types.ts` after a migration           |
| `pnpm admin`     | Run the admin dashboard on http://localhost:3000 (see docs/admin-dashboard.md) |
| `pnpm test:api`  | API end-to-end checks against the local stack                                  |
| `pnpm e2e`       | Maestro end-to-end flows on an Android emulator (see docs/testing.md)          |

## Documentation

- [Architecture](docs/architecture.md)
- [Database schema](docs/database.md)
- [Supabase setup (local and hosted)](docs/supabase-setup.md)
- [Windows development setup](docs/windows-setup.md)
- [Android and iOS testing](docs/device-testing.md)
- [EAS build and deployment](docs/eas-build.md)
- [Admin dashboard](docs/admin-dashboard.md) and [hosting it on Vercel](docs/admin-hosting.md)
- [Google sign-in](docs/google-sign-in.md) and [push notifications](docs/push-notifications.md)
- [Accessibility](docs/accessibility.md)
- [Release checklist (Google Play)](docs/release-checklist.md)
- [Security](docs/security.md)
- [Testing](docs/testing.md)
- [Feature checklist](docs/feature-checklist.md)
- [Known issues and pending integrations](docs/known-issues.md)
