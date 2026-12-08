# Architecture

## Overview

```
Mobile app (Expo)  ──┐
                     ├──► Supabase: Postgres (RLS + RPCs), Auth, Storage, Realtime, Edge Functions
Admin (Next.js)  ────┘          ▲
                                │ service-role key: ONLY in admin server code and Edge Functions
```

**Business rules live in Postgres.** Row Level Security decides who can read or write each row. Column-level `GRANT`s stop clients from writing sensitive columns such as status, ratings and roles. Any operation that touches several rows or changes state (accepting an offer, completing a transaction, moderation) is a `SECURITY DEFINER` function with a pinned `search_path`. Because of this, a modified client cannot bypass the rules, and the mobile and admin apps share the same protections.

## Repository layout

| Path                                  | Contents                                                                                               |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| `apps/mobile/src/app/`                | Expo Router routes only. Screens stay thin.                                                            |
| `apps/mobile/src/features/<feature>/` | `api.ts` (Supabase calls), `hooks.ts` (TanStack Query with query keys and invalidation), `components/` |
| `apps/mobile/src/components/ui/`      | Design-system primitives: Text, Button, Input, Card, Skeleton, EmptyState and others                   |
| `apps/mobile/src/theme/`              | Design tokens, the single source of truth, and `ThemeProvider`                                         |
| `apps/mobile/src/stores/`             | Zustand stores for client-only state (appearance, onboarding). Server data never goes here.            |
| `apps/mobile/src/lib/`                | Supabase client, encrypted session storage, query client, error mapping                                |
| `packages/shared/`                    | Zod schemas, enums and labels, PHP formatting, offer and transaction state helpers, generated DB types |
| `supabase/migrations/`                | Ordered SQL migrations, grouped by phase                                                               |
| `supabase/tests/`                     | pgTAP tests (RLS and business rules)                                                                   |

## Key decisions

- **Theming.** Colors are defined once in `tokens.ts`. They're injected as CSS variables through NativeWind's `vars()` at the root, so classes like `bg-surface` and JS colors (icons, status bar) never drift apart. The appearance setting (system, light or dark) is persisted.
- **Fonts.** Inter is loaded per weight (400, 500, 600 and 700) with one font family per weight, because Android ignores `fontWeight` for custom fonts.
- **Auth.** Email and password, with **6-digit email codes** for verification and password reset. Codes work across devices and don't depend on deep links. Sessions persist in an encrypted store: an AES key per entry lives in SecureStore and the ciphertext in AsyncStorage, because SecureStore values are limited to about 2 KB.
- **Routing.** `Stack.Protected` guards in `src/app/_layout.tsx` set access: onboarding (first launch), profile setup (signed in but no username yet), and the main tabs. Guests can browse; protected actions go through `useRequireAuth()`, which sends the user to sign-in and returns them afterwards.
- **Server state** is handled by TanStack Query. Keys starting with `'public'` hold data anyone can see; everything else is cleared on sign-in and sign-out, so one user's data never leaks to the next.
- **Locations** use the PSGC list of 1,634 cities and municipalities. "Nearby" means the same city, then the same province. Optional device location (`expo-location`, foreground and approximate only): the first time Home opens without a chosen browsing location it asks for permission, and the location picker has "Use my current location". The phone reverse-geocodes the position and the app matches the place name to a PSGC entry (`features/location/match.ts`). Coordinates are never sent to Pickle Hub's servers or stored; only the matched city is used. Picking a city by hand always works.
- **Payments.** None in v1, by design. `transactions` gets a method enum and a nullable payment reference, so a later GCash, Maya or escrow integration adds tables and Edge Functions without a redesign.
