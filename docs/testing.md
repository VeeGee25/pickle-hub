# Testing

| Layer                                              | Tool                                                                    | Location                              | Run                                    |
| -------------------------------------------------- | ----------------------------------------------------------------------- | ------------------------------------- | -------------------------------------- |
| Database rules (RLS, privileges, business logic)   | pgTAP                                                                   | `supabase/tests/*.sql`                | `pnpm db:test`                         |
| Shared logic (schemas, formatting, state machines) | Vitest                                                                  | `packages/shared/test`                | `pnpm --filter @picklehub/shared test` |
| Mobile units and components                        | Jest (`jest-expo`) and React Native Testing Library 14 (async `render`) | `apps/mobile/src/**/__tests__`        | `pnpm --filter @picklehub/mobile test` |
| Admin                                              | Vitest                                                                  | `apps/admin`                          | `pnpm --filter @picklehub/admin test`  |
| End-to-end                                         | Maestro (Android emulator)                                              | `apps/mobile/.maestro` (later phases) | —                                      |

Static checks: `pnpm typecheck`, `pnpm lint`, `pnpm --filter @picklehub/mobile doctor` (expo-doctor).

## Phase 1 results (2026-12-07)

- Typecheck passes in all 3 packages. Lint passes. expo-doctor: 20/20 checks.
- Unit tests: 16 passed (8 shared, 8 mobile). pgTAP: 24 passed.
- Android production bundle (`expo export`) compiles.
- API-level end-to-end checks against the local stack: 10/10 for sign-up, code verification and profile setup (including privilege-escalation attempts), and 6/6 for password reset.
- **Not yet performed:** emulator or physical-device runs, Maestro flows, EAS builds.

## Phase 2 results (2026-12-07)

- Typecheck, lint and Prettier pass across the repo. expo-doctor: 20/20 checks. The Android production bundle (`expo export`) compiles.
- Unit tests: 22 passed (8 shared, 14 mobile; the new ones cover the save/upload/publish pipeline, including retry without duplicates). pgTAP: 59 passed (35 new for listings, search, validation, publishing, status changes, favorites, recommendations, rate limit and suspended sellers).
- API-level end-to-end check against the local stack, 14/14: a seller creates a draft, uploads a real JPEG, syncs and publishes; a guest finds it through search and downloads the cover; the bucket rejects non-images and files over 5 MB; another user can't upload into, attach to, or delete from the seller's listing; favorites work.
- **Android emulator smoke test (Expo Go, 2026-12-07):** first launch shows onboarding; later launches open Home with listings from the local backend; the Explore grid shows two columns. This run found and fixed three bugs: (1) the app opened an empty legal page ("Document not found") or Sign in at launch, because protected route groups had no explicit `redirectTo` and the root stack had no anchor; (2) the Home banner rendered white on white, because `Card` colour overrides conflicted (cards now take a `variant`); (3) the Explore grid's right column collapsed (`flex-1` on the card).
- **Not yet performed:** the sell flow on an emulator or physical device (camera and gallery pickers need manual testing; see [device-testing.md](device-testing.md)), Maestro flows, EAS builds.
