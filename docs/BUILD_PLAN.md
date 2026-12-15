# Build Plan

How we turn the 10 feature review docs into working code. This file is the single place to see **what is built, what is next, and the steps every feature goes through**. Update the status table at the end of each feature.

- Scope and rules for each feature: [docs/features/](features/README.md) (the review docs are the source of truth; this plan never overrides them).
- Where code goes and the coding conventions: [README.md](../README.md).

---

## 1. Status

| Phase | Feature | Status | Notes |
|---|---|---|---|
| 0 | Foundation (scaffold, schema, guards, socket, queues, local setup) | ✅ Done | DB migrated and seeded; API and web app run locally |
| 1 | [01 Auth & Roles](features/01-auth.md) | ✅ Built | Real SSO untested until IT gives OIDC details; guard e2e tests added with 02 |
| 2 | [02 Candidates](features/02-candidates.md) | ✅ Built | Browser click-through still to do by a person (see 02 notes below) |
| 3 | [03 Interviewers](features/03-interviewers.md) | 🔨 Next | |
| 4 | [04 Interviews](features/04-interviews.md) | ⏳ | Visits + rounds; calendar invites stubbed |
| 5 | [05 Candidate Entry](features/05-candidate-entry.md) | ⏳ | |
| 6 | [08 Candidate Exit](features/08-candidate-exit.md) | ⏳ | |
| 7 | [10 Notifications](features/10-notifications.md) | ⏳ | In-app + email (dev: log / Mailpit) |
| 8 | [06 Interview Monitoring](features/06-interview-monitoring.md) | ⏳ | |
| 9 | [07 Follow-up & Extensions](features/07-follow-up-and-extensions.md) | ⏳ | |
| 10 | [09 Dashboard & Monthly Report](features/09-dashboard.md) | ⏳ | |

Legend: ✅ done · 🔨 in progress · ⏳ not started · ⛔ blocked

Order follows the README: entry and exit come before monitoring, because monitoring needs real IN/OUT data. Notifications come right before monitoring, because monitoring is its first heavy user. Until then, features call `NotificationsService.send(...)` and the queue simply holds the jobs.

---

## 2. The process for every feature

Each feature goes through the same eight steps, in order. Don't start the next feature until step 8 is done.

1. **Read** the feature's review doc: business rules, API table, edge cases, acceptance criteria.
2. **Decide open questions.** For each open question, use the working assumption in [section 4](#4-working-assumptions-for-open-questions). If there is none, write one there before coding.
3. **Schema.** Change `backend/prisma/schema.prisma` only if needed, then run `npx prisma migrate dev --name <feature>-<what>`. Keep [docs/features/README.md](features/README.md#shared-data-model-prisma-simplified) in step with it.
4. **Backend** in `backend/src/modules/<feature>/`:
   - DTOs with `class-validator` in `dto/`.
   - Every route has `@Roles(...)`, or is deliberately open to any role. "Own" scoping goes in the service.
   - Every state change: check the current status in the `WHERE` clause (conditional update → 409 if no row changed), write a `VisitEvent` in the **same transaction**, then emit a Socket.IO event **after** the commit.
   - Limits and times come from `SettingsService` or env, never literals.
5. **Tests:** unit tests (`*.spec.ts`) for each business rule; an e2e test for the main happy path and at least one rejection (403 or 409).
6. **Frontend** in `frontend/src/features/<feature>/`: `api/` (fetch functions), `hooks/` (React Query), `components/`, `pages/`. Add the route in `app/router.tsx` behind `<RequireAuth roles={[...]}>` and the link in `shared/layout/nav-items.ts`. Handle loading, empty and error states.
7. **Verify by hand** in the running app as each role that the feature touches (dev login, [section 5](#5-local-development-and-verification)). Walk through every acceptance criterion.
8. **Close out:** run `npm run lint`, `npm test` and `npm run build` in both apps. Tick the review checklist in the feature doc, set its status to "Built", and update the table in section 1.

### Definition of done (per feature)

- All acceptance criteria in the feature doc pass by hand.
- The [common review checklist](features/README.md#common-review-checklist-applies-to-every-feature) is ticked.
- Lint, tests and builds are clean in `backend` and `frontend`.
- No personal data (phone, ID, resume) in logs or socket payloads.

---

## 3. Work breakdown by feature

### Shared pieces (built once, inside the first feature that needs them)

| Piece | Location | Built in |
|---|---|---|
| `SettingsService`: reads the `Setting` table, cached for 30 s, typed getters | `backend/src/common/settings/` | 01 |
| Session store (`Session` table) and `AuthGuard` that loads the user from the DB on every request | `common/guards`, `modules/auth` | 01 |
| `AuditLog` table for changes that aren't tied to a visit (role changes, settings) | schema | 01 |
| `VisitEventsService.record(tx, visitId, type, actor, data)` helper | `backend/src/common/visit-events/` | 04 |
| Office-time-zone helpers (start/end of office day in UTC) | `backend/src/common/time/` | 04 |
| Phone normalisation to E.164 | `backend/src/common/phone/` | 02 |
| shadcn/ui components (button, input, table, dialog, badge, toast…) | `frontend/src/shared/ui/` | 01, added as needed |

### 01 · Auth & Roles

- **Schema:** `Session` (tokenHash, userId, lastSeenAt, revokedAt), `AuditLog`, `User.roleOverrideReason`, notification type `UNMAPPED_POSITION`.
- **Backend:**
  - `GET /auth/login` → OIDC redirect (authorization code + PKCE). `GET /auth/callback` → upsert the user, sync the role, create the session, set an httpOnly cookie.
  - **Dev login** `POST /auth/dev-login { email, name, position }`: only when `AUTH_DEV_LOGIN=true`, and refused at start-up in production. It lets us build and test every feature before IT provides SSO details.
  - `POST /auth/logout`, `GET /auth/me`.
  - Role resolution on every login: **admin override → position mapping → active interviewer record (INTERVIEWER) → no role**. Changes are written to `AuditLog`. An unmapped position alerts admins.
  - `AuthGuard`: cookie → session → user (from the DB). Rejects inactive users. Idle timeout comes from the role-based setting (`auth.idleTimeoutMinutes`).
  - `RealtimeGateway`: authenticate from the cookie, join `user:{id}` and `role:{ROLE}`. Disconnect the user's sockets when they are deactivated.
  - `/users` (list, role override, active) and `/role-mappings` CRUD, ADMIN only.
- **Frontend:** login page with the SSO button and a dev-login form (dev only); "No access yet"; Admin › Users; Admin › Role mappings; signs out on a 401 (idle timeout).
- **Tests:** role resolution precedence, position normalisation, idle timeout per role, guards (403 for no role, 401 for no session).
- **Built notes (2026-12-15):**
  - Verified against the running API as ADMIN, SECURITY, HR and a user with an unmapped position (sign-in, 401/403, mapping, override, deactivation, logout, socket auth). 27 unit tests pass.
  - Still open: an automated e2e suite (needs `supertest` and a test database; add it with feature 02); real SSO, once IT supplies `OIDC_*` values; delivery of the unmapped-position alert (queued now, delivered by feature 10).
  - Moved to later features: "interviewer can't see another interviewer's round" (04), HR acting on someone's behalf (07).

### 02 · Candidates

- **Backend:** `/candidates` list/search/detail/create/update/archive; duplicate warning by phone or email (warn, don't block); E.164 phone; ID proof stored as type + last 4 only. Files: a local upload adapter in dev (`uploads/` folder), behind a `FileStorage` interface so S3 or Azure Blob can replace it.
- **Frontend:** candidate list (search, status filter), form, profile with the visit timeline (filled in as 04/05/08 land).
- **Scoping:** INTERVIEWER sees only candidates on a round they are on (works once 04 exists).
- **Built notes (2026-12-15):**
  - New shared pieces: `common/phone` (E.164 via libphonenumber-js, masking), `common/storage` (`FileStorage` interface, `LocalFileStorage` in `UPLOAD_DIR`, file-type detection from magic bytes), `app.setup.ts` (HTTP pipeline shared by `main.ts` and e2e).
  - New settings: `candidates.idProofTypes`, `files.limits` (resume 5 MB pdf/doc/docx, photo 2 MB jpeg/png/webp). New env: `PHONE_DEFAULT_COUNTRY`, `UPLOAD_DIR`, `UPLOAD_MAX_BYTES`. Migration `candidates_search_index` (pg_trgm GIN on name).
  - **e2e suite exists now:** `npm run test:e2e` uses a separate `ivm_test` database (created and migrated automatically) and signs in through dev login. `openid-client` is stubbed there because it is ESM-only.
  - Decisions 3–7 in the 02 doc (upload through the API, what interviewers see, list semantics, archive rules, audit).
  - Verified: 31 candidate unit tests, 10 candidate and 3 auth e2e tests, and a smoke run against the live API through the Vite proxy (create, search by last 4, long ID → 400, upload and download, SECURITY → 403, archive). **Not yet done:** a person clicking through the pages in a browser.
  - Shared `Button/Input/Select/Textarea` moved from `features/auth/components` to `shared/ui/form.tsx`.

### 03 · Interviewers

- **Backend:** `/interviewers` (from an existing user; adding someone gives them the INTERVIEWER role through the role resolution in 01), deactivate (flags future rounds), self-edit of contact fields. `PUT /interviews/:id/panelists` is built in 04, because it needs rounds.
- **Frontend:** list, add (user picker), detail, "My profile".

### 04 · Interviews (visits and rounds)

- **Backend:** `POST /visits` with rounds; no overlapping rounds; exactly one lead per round; add, reschedule or remove rounds; cancel or no-show a visit; reassign panelists; `GET /visits/:id/schedule`. Overrun shift logic (`expectedStartAt`/`expectedEndAt`/`shiftMinutes`) as a pure function with unit tests, because 05, 06 and 07 all reuse it.
- **Calendar:** a `CalendarService` interface with a no-op/logging adapter for now. The real Outlook/Google adapter comes once IT answers 04 Q3.
- **Frontend:** schedule list and day view, schedule-visit form with timeline preview and overlap highlighting, visit detail timeline.

### 05 · Candidate Entry

- **Backend:** expected list for today (office day), identity panel, mark IN (conditional update `WHERE status = 'EXPECTED'`; round 1 → IN_PROGRESS; `lateByMinutes`; visitor card number + QR token), undo within the window, visitor card data and reprint, walk-in requests (create, list, approve → pre-filled visit, reject).
- **Frontend:** security desk view (large search, expected cards, late badge, currently-inside tab, Mark IN confirm, printable visitor card with QR, undo, walk-in strip); HR "Walk-ins waiting" panel.

### 08 · Candidate Exit

- **Backend:** currently-inside list, QR scan lookup, mark OUT (conditional `WHERE status = 'IN'`), manual exit time (security: same day; HR: ≤ 7 days), round in progress → `AWAITING_CONFIRMATION`, remaining rounds → `NOT_HELD`, confirm outcome, undo mark OUT, visit history, events timeline, CSV export, end-of-day "still inside" job.
- **Frontend:** "Currently inside" with status badges and Mark OUT; "Left earlier?" dialog; interviewer confirmation card; HR history table with timeline drawer and CSV; awaiting-confirmation list.

### 10 · Notifications

- **Backend:** finish `NotificationsProcessor`: re-check state, one `Notification` row per recipient and channel (dedupeKey), in-app push to `user:{id}`, email with URGENT now / NORMAL held for office hours and batched, 3 retries then FAILED. An `EmailSender` interface; in dev it logs the email, or sends to Mailpit (added to `docker-compose.yml`). Bell, read/read-all, banner state, admin failed list and retry, notification settings.
- **Frontend:** bell with unread count, drawer, toasts, sticky role banners, Admin › Failed deliveries, Admin › Notification settings.

### 06 · Interview Monitoring

- **Backend:** when a round becomes active, schedule the delayed `check-overdue` job at `expectedEndAt` (+ grace setting); the job creates a `FollowUp` (unique per round and `forExpectedEndAt`) and sends the 1st notification, then the `second-reminder` job; a backup sweeper every minute; cancel and reschedule jobs on extension, completion or shift. `GET /monitoring/overdue`, follow-ups per round. Records `wasOverdue` and `maxOverdueMinutes` for 09.
- **Frontend:** "Needs attention" panel (shared with the dashboard).

### 07 · Follow-up & Extensions

- **Backend:** extend (server decides FOLLOW_UP vs EARLY; max 2 follow-up extensions and 1 early per round; ≤ 60 min; row lock `SELECT … FOR UPDATE`), complete (starts the next round + overrun shift), reopen (HR), on-behalf actions with `onBehalfOf`, signed single-use email action tokens (`/a/:signedToken`: a GET shows the confirm page, a POST acts).
- **Frontend:** follow-up card and "My interviews" banner, email confirm/result pages, HR reopen dialog.

### 09 · Dashboard & Monthly Report

- **Backend:** summary tiles and drill-downs built from the **same query functions** (counts always match lists), needs-attention list, overdue history, monthly stats job (office time zone), trend, per-interviewer table, CSV.
- **Frontend:** tiles, drill-down lists, live indicator, 30 s client re-check, monthly report with trend chart and CSV.

---

## 4. Working assumptions for open questions

These let us build without waiting. Each one is stored as a **setting or an adapter**, so changing it later is configuration, not a rewrite. Replace the assumption with the real answer when it arrives, and note it in the feature doc's Decisions table.

| Feature · question | Working assumption | Where it lives |
|---|---|---|
| 01 Q1 · Which identity-provider field holds the position? | A configurable claim, default `jobTitle` | env `OIDC_POSITION_CLAIM` |
| 01 Q2 · How do interviewers get the INTERVIEWER role? | Anyone with an active interviewer record (feature 03) gets INTERVIEWER when no position mapping applies | role resolution in `AuthService` |
| 01 Q3 · Several roles per user? | No, one role per user in v1 | schema |
| 01 · No SSO details yet | Dev login for local work, refused in production | env `AUTH_DEV_LOGIN` |
| 02 Q1 · Data retention | Not built in v1; tracked as a follow-up | none |
| 04 Q1 · Automatic NO_SHOW time | End of the office day | setting `visits.autoNoShowAt` |
| 04 Q2 · Overrun shift updates calendar events? | No; panelists get in-app and email messages | none |
| 04 Q3 · Outlook or Google? | Logging adapter until IT confirms | `CalendarService` adapter |
| 05 Q1 · Security undo window | 10 min | setting `entry.undoWindowMinutes` |
| 05 Q2 · Visitor card | Printed fresh per visit | none |
| 06 Q1 · Grace before the 1st notification | 0 min | setting `monitoring.overdueGraceMinutes` (exists) |
| 06 Q2 · After the 2nd reminder | No more repeats; stays on dashboards | none |
| 07 Q1 · Extend from the expected end or from now? | From the current expected end | `FollowUpService` |
| 07 Q2 · Early adjustments per round | 1 | setting `extensions.maxEarlyAdjustments` (exists) |
| 07 Q3 · "1 hr" a maximum or fixed? | Maximum; any amount up to 60 min | setting `extensions.maxMinutes` (exists) |
| 08 Q1 · HR late-exit limit | 7 days | setting `exit.hrManualExitMaxDays` |
| 08 Q2 · End-of-day time | 19:00 office time | setting `exit.endOfDayAt` |
| 10 Q1 · Office hours | Mon–Sat 09:00–19:00 | setting `notifications.officeHours` (exists) |
| 10 Q2 · Holiday list | Not in v1 | none |

---

## 5. Local development and verification

Start everything (see [README](../README.md) for first-time setup):

```bash
docker compose up -d redis              # PostgreSQL 17 runs locally on 5432
cd backend  && npm run start:dev        # http://localhost:3000/api/health
cd frontend && npm run dev              # http://localhost:5173
```

**Signing in during development.** Set `AUTH_DEV_LOGIN=true` in `backend/.env`. The login page then shows a dev form: enter an email, a name and a position. The position goes through the same role mapping as SSO. Seeded positions:

| Position | Role |
|---|---|
| `Security Officer` | SECURITY |
| `HR Executive` | HR |
| `System Administrator` | ADMIN |

Use one browser profile (or a private window) per role to test multi-role flows such as security marking IN while the interviewer watches.

**Checks before closing a feature:**

```bash
cd backend  && npm run lint && npm test && npm run build
cd frontend && npm run lint && npm run build
```
