# Admin dashboard

The admin dashboard (`apps/admin`, Next.js 16) is where you moderate Pickle Hub and manage the catalog. It's built for one admin, with no staff roles or permission levels.

## Run it locally

1. Start the local stack: `pnpm db:start` (Docker Desktop must be running).
2. Copy `apps/admin/.env.example` to `apps/admin/.env.local`. Fill in `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` using `API_URL` and `ANON_KEY` from `npx supabase status`.
3. Run `pnpm admin` and open http://localhost:3000.
4. Sign in as `admin@picklehub.test` with password `PickleHub123`. This seed account exists on the local stack only.

To run it against the hosted project, use the hosted URL and anon key (the same values as in `apps/mobile/.env`). The Phase 5 migration was pushed there on 2026-12-11. Before you can sign in, add your admin row as described below.

## Make your own account an admin

Admin access comes from a row in `public.user_roles`. The app never writes to that table, so you add the row once by hand:

1. Sign up in the mobile app with **email and password**. The dashboard only accepts email and password, so an account that signs in with Google only can't log in here.
2. In the Supabase dashboard, open **SQL Editor** and run:

   ```sql
   insert into public.user_roles (user_id, role)
   select id, 'admin' from auth.users where email = 'you@example.com';
   ```

To remove admin access, delete that row. Admin accounts can't be suspended from the dashboard, and you can't change your own account's status there.

## How access is checked

- **`src/proxy.ts`** runs on every request. It refreshes the session cookie and sends signed-out visitors to `/login`. This is only a quick first check.
- **`requireAdmin()`** (`src/lib/auth.ts`) runs on every page and every server action. It checks the session with Supabase Auth and calls `is_admin()`. A non-admin is sent to the login page with a "not an admin" message.
- **Every change goes through a database function** (`admin_*`, migration `20261211000100_admin_dashboard.sql`). Each function checks `is_admin()` itself, applies the change, notifies the people affected and writes an `audit_logs` entry. So even a direct API call by a non-admin is rejected.
- **No service-role key.** The dashboard acts as the signed-in admin with the public anon key, so Row Level Security still applies to every read.

## What each page does

| Page                 | What you can do                                                                                                                                                                                                                                                                                                                                                                                                                   |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Overview**         | Live counts: open reports, open disputes, suspended accounts, open deals, users, active and featured listings, and completed deals with their total agreed value. Also charts of sign-ups per day (last 30 days) and active listings per category. Everything is counted by the database (`admin_overview`).                                                                                                                      |
| **Reports**          | The queue shows open and in-review reports, oldest first. You can filter by reason and by what was reported. A report's page shows the reported listing, user, review or chat, how many other reports exist about the same thing, and shortcut actions. Moving a report to **reviewing** needs no note. **Resolving** or **dismissing** needs an internal note, and the reporter gets a generic "we reviewed your report" notice. |
| **Reported chats**   | You can read a chat only through a report about it (`admin_reported_conversation`). Each time you open one, an audit entry is written. Photos aren't shown.                                                                                                                                                                                                                                                                       |
| **Deals & disputes** | Disputed deals are listed first. **Close as completed** marks the listing sold and lets both people review each other. **Cancel deal** puts a reserved listing back on sale. Both options need a note, which is posted in the chat and sent to both people. You can also close an open deal that is stuck, for example after one side was suspended.                                                                              |
| **Users**            | Search by username, name, email or id, and filter by status. A user's page shows their email, sign-in methods, last sign-in, deals, reports, listings and reviews. **Suspend** needs a reason, which is sent to the user. It also cancels their pending offers, hides their listings, and blocks them from selling, chatting and making offers. **Restore** reverses it.                                                          |
| **Listings**         | Search by title or id, and filter by status or featured. **Feature** puts an active listing in the Home "Featured" rail. **Remove** needs a reason, which the seller sees; it isn't allowed while the listing has an open deal. **Restore** puts a removed listing back in the state it was in before removal.                                                                                                                    |
| **Reviews**          | **Hide** needs a reason, which is sent to the reviewer. **Republish** reverses it. Ratings are recalculated from published reviews automatically.                                                                                                                                                                                                                                                                                 |
| **Catalog**          | Add and edit categories (name, slug, icon, order, active) and their attributes (label, type, choices, unit, min and max, required, filterable). An attribute's key and type can't change after it's created, and it can only be deleted while no listing has a value for it. Add brands, rename them, or turn them off.                                                                                                           |
| **Audit log**        | Every admin action and every account deletion: who did it, when, the reason, and the before and after values. You can filter by table or target id. Entries can't be edited.                                                                                                                                                                                                                                                      |

## Tests

- `supabase/tests/05_admin.sql` (53 pgTAP checks) covers:
  - every admin function rejects regular users and guests;
  - suspending and restoring accounts, including cancelling pending offers, notifying the user and writing the audit log;
  - featuring, removing and restoring listings;
  - closing deals and resolving disputes;
  - hiding reviews, and the rating recalculation that follows;
  - resolving reports and reading reported chats;
  - catalog validation.
- `src/lib/__tests__/` (Vitest, 40 tests) covers form validation, URL parameters, formatting and error messages.

Checked against the local stack only, with a script that signed in through Supabase Auth and loaded the pages:

- Every page loads for the seeded admin.
- Signed-out visitors are sent to `/login`.
- A regular user gets no admin data.
- The report, deal and audit pages show real data correctly.

Not yet done:

- No one has clicked through the actions in a browser. The database functions behind them are covered by the pgTAP tests.
- Nothing has been tested against the hosted project.

## Not done yet

- **Your admin row on the hosted project:** the migration is there (pushed 2026-12-11), but no hosted account is an admin until you run the SQL above.
- **Hosting the dashboard** (for example on Vercel) isn't set up; for now it runs locally.
