# PrimeCare Massage Therapy

Public website, booking, and portals for PrimeCare Massage Therapy (SE Calgary).

Stack: Next.js 16 (App Router, Cache Components), TypeScript, Tailwind CSS 4, Prisma 7 with PostgreSQL (Supabase), Better Auth (email/password with Prisma sessions), Resend for email, Google reCAPTCHA v3 for public forms.

The authoritative specification is `.examples/primecare-massage-project-spec.md` (local only; not committed).

## Requirements

- Node.js 20.9 or newer (Next.js 16 requires it; development uses Node 24).
- A PostgreSQL database. Supabase is used in development and production.
- A Resend account with a verified sending domain.
- Google reCAPTCHA v3 keys.

## Local setup

1. Install dependencies:

   ```bash
   npm install
   ```

   This also generates the Prisma client into `src/generated/prisma` (ignored by Git).

2. Create your local environment file:

   ```bash
   cp .env.example .env
   ```

   Fill in every value. Never commit `.env`.

   | Variable | Purpose |
   | --- | --- |
   | `NEXT_PUBLIC_SITE_URL` | Public site URL, for example `http://localhost:3000` locally. |
   | `RESEND_API_KEY`, `RESEND_FROM` | Transactional email. `RESEND_FROM` must use a verified domain. |
   | `NEXT_PUBLIC_RECAPTCHA_SITE_KEY`, `RECAPTCHA_SECRET_KEY` | reCAPTCHA v3 on the contact and auth forms. |
   | `DATABASE_URL` | Pooled PostgreSQL connection used by the app at runtime (Supabase transaction pooler, port 6543). |
   | `DIRECT_URL` | Direct or session connection used only by Prisma CLI migrations (port 5432). |
   | `BETTER_AUTH_URL` | Base URL Better Auth uses for links in emails. |
   | `BETTER_AUTH_SECRET` | Session and token signing secret. Generate with `openssl rand -base64 32`. |

   Passwords in `DATABASE_URL` and `DIRECT_URL` must not contain `, @ ? % & #` unless percent-encoded.

3. Apply the database migrations and seed the reference data:

   ```bash
   npm run db:migrate:deploy
   npm run db:seed
   ```

   The seed is safe to run more than once. It creates the three roles (ADMIN, STAFF, CLIENT) and the clinic settings (`America/Edmonton`, CAD). It creates no accounts, services, prices, or therapists.

4. Create the first Admin account. Run this in a real interactive terminal (PowerShell, Terminal, or a shell in your editor's external terminal). It will not run in a non-interactive terminal because the password could be echoed:

   ```bash
   npm run admin:create
   ```

   You will be asked for an email, first and last name, and a password (at least 12 characters, with a letter and a number). The password is hidden while you type and is stored only as a hash.

5. Start the development server:

   ```bash
   npm run dev
   ```

   Open <http://localhost:3000>. Sign in at `/login`; Admins are sent to `/admin`.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server. |
| `npm run build` | Generates the Prisma client, then builds the production app. |
| `npm run start` | Serves the production build. |
| `npm run lint` | ESLint. |
| `npx tsc --noEmit` | Type check. |
| `npm run db:generate` | Regenerate the Prisma client. |
| `npm run db:migrate:dev` | Create and apply a new migration in development. Requires `DIRECT_URL`. |
| `npm run db:migrate:deploy` | Apply committed migrations (development or production). Requires `DIRECT_URL`. |
| `npm run db:seed` | Idempotent seed: roles and clinic settings. |
| `npm run admin:create` | Interactive, terminal-only creation of an Admin account. |

## Schema changes

Edit `prisma/schema.prisma`, then run `npm run db:migrate:dev -- --name <short_name>`. Commit the generated folder under `prisma/migrations/`. Never edit a migration that has already been applied; add a new one instead.

Better Auth tables use database-generated UUIDs (`gen_random_uuid()`), which is why the auth tables carry `dbgenerated` defaults.

## Roles and access

- **ADMIN**: manages booking services and categories, therapists and their service assignments, and reads the audit log.
- **STAFF**: therapists. Sees their own portal (`/staff`). Staff calendars and availability controls are still future work.
- **CLIENT**: every new registration. Sees `/account`.

Authorization is enforced on the server in every page, server action, and data function. `src/proxy.ts` only redirects unauthenticated requests to `/login`; it is not the authorization boundary. All application tables in the exposed `public` schema have RLS enabled without public-client policies; Supabase's Data API is not used. Application reads/writes use the server-only Prisma connection.

New accounts can only receive CLIENT. ADMIN and STAFF are granted by Admins or the bootstrap command, never by public registration.

## Admin portal

- `/admin`: dashboard with links to each section.
- `/admin/services`: the bookable services (name, duration, tax-exclusive price in CAD, buffers, category, active status, and the therapists who offer each service). Create and edit open in a dialog. Deleting a service removes its therapist assignments only if it has no booking history; otherwise deactivate it.
- `/admin/service-categories`: service categories (name, slug, sort order, active status). Deactivating a category makes its services unavailable for new bookings; it does not change each service's own active switch.
- `/admin/staff`: add a therapist (an email is sent so they can set their own password), edit display name and gender, activate or deactivate, and assign services from the therapist edit dialog. The same assignments are available from each service edit dialog. Admins who also provide services use **Add my therapist profile** (shown until they have one); it keeps Admin access and creates their StaffProfile on the same account.
- `/admin/client`: create and edit client profiles, activate/deactivate, and send or resend a seven-day account invitation. Admin-created accounts are trusted and marked email-verified when the client accepts the invitation and sets a password.
- `/admin/bookings`: create bookings for existing clients, assign a qualified therapist, review upcoming and past bookings, and open booking details.
- `/admin/bookings/[id]`: view client/service details and tax snapshots, reassign a therapist, and cancel a booking. Reassignment checks therapist service assignment, gender preference, and conflicts.
- `/admin/availability`: clinic-wide weekly opening windows (multiple windows per weekday), lead time, advance booking window, cancellation cutoff, and client manage-link lifetime. Hours and lead/advance values start unset; configure real clinic values before enabling booking.
- `/admin/blackouts`: add/edit and activate/deactivate clinic closure date/time ranges. Dates and times use `America/Edmonton`.
- `/admin/taxes`: create/edit tax names and rates, set sort order, and activate/deactivate rates. Active tax percentages are summed and applied to tax-exclusive service prices; each booking stores immutable name/rate/amount tax snapshots and displays subtotal, tax, and total.
- `/admin/audit`: the audit log of Admin actions.

The Admin layout uses a fixed left sidebar on desktop. On small screens it becomes a slide-in drawer opened by the hamburger button. The avatar in the top-right opens the account menu (My profile, Log out).

Every Admin mutation writes an audit record with the actor, action, target, and safe metadata. Passwords, tokens, and client details are never written to the audit log.

## Booking

- `/book`: public booking; one service per booking, start times on a 15-minute grid. Signed-in clients see their details prefilled. Guests do not need an account or email verification; guest booking submission is protected by reCAPTCHA v3 and per-IP/per-email rate limits. (A hidden honeypot field was removed: browser autofill silently triggered it, causing real bookings to be discarded with a success screen.)
- A guest receives a confirmation email followed immediately by a separate account invitation if no account exists for their email. Invitations are single-use, expire in 7 days, and let the client set a password without email verification. Admin-created client profiles can also be invited.
- `/book/manage?token=...`: guest booking details and online cancellation. The link token is random and only its SHA-256 hash is stored. Online rescheduling is not offered; clients cancel and book again. The cancellation cutoff defaults to 24 hours and is editable; manage-link lifetime defaults to appointment start.
- New and cancelled bookings notify `primecare_massage@outlook.com`. Admin-created bookings send the client a confirmation email. Email delivery attempts are logged; failed mail does not roll back a saved booking.
- Clinic-wide availability and blackouts use the `America/Edmonton` timezone. Per-therapist schedules are deferred. A confirmed booking snapshots service, price, buffers, client details, and each active tax. PostgreSQL's GiST exclusion constraint prevents overlapping buffered appointments for the same therapist.

## My profile

Every signed-in user can open `/my-profile` from the account menu to update their first name, last name, and phone, and to change their password. Changing the password signs out every other session and keeps the current one. The email address cannot be changed yet; that requires a verification flow.

## Deployment (Vercel)

1. Connect the repository to a Vercel project. Build command: `npm run build` (default). Install command: `npm install`.
2. Add every variable from `.env.example` in **Project Settings → Environment Variables**, for the Production environment and separately for Preview if used.
3. Use a **separate** Supabase project for production. Its `BETTER_AUTH_SECRET` must differ from development.
4. Apply migrations to production from a machine with the production `DIRECT_URL`:

   ```bash
   DIRECT_URL="<production direct url>" npm run db:migrate:deploy
   DIRECT_URL="<production direct url>" DATABASE_URL="<production pooled url>" npm run db:seed
   ```

   Do not run `db:migrate:dev` against production.
5. Create the production Admin account with `npm run admin:create` using the production `DATABASE_URL` and `DIRECT_URL` (interactive terminal only).
6. Set `NEXT_PUBLIC_SITE_URL` and `BETTER_AUTH_URL` to the production origin.

The canonical domain and redirects are configured separately; see the spec, section 14 (Phase 1A).

## Current status

Implemented: public website; contact form; authentication and portals; Admin service/category/staff management and service assignment; self-service Admin therapist profiles; Admin client profiles and trusted invitations; audit log; clinic availability, blackouts, and tax configuration; Admin booking management; public guest/signed-in booking; overlap prevention, tax snapshots, confirmations, cancellations, guest manage links, and account bookings.

Not implemented yet: per-therapist schedules, payment collection, Google Calendar integration, and invitation/booking-email retry management.

The development schedule and tax table are intentionally empty; configure actual clinic hours, lead time, advance window, and tax rates in Admin before accepting bookings. Booking confirmation/cancellation/invitation email templates were exercised with a non-delivering Resend key in automated tests; verify delivery to a real inbox before production.

Open owner decisions are listed in section 20.7 of the specification.
