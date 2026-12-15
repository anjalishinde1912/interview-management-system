# 01 · Auth & Roles

| Requirement ref | Cross-cutting: "authorized users" in A, B, C, F | Owner | _TBD_ | Status | Built (SSO untested) |
|---|---|---|---|---|---|

## 1. Purpose
Only staff can use the system, and each person sees and does only what their role allows.

## 2. Scope
**In:** company SSO login (Azure AD or Google, via OIDC), session handling, roles (`SECURITY`, `INTERVIEWER`, `HR`, `ADMIN`), backend role guards, frontend route guards, admin user/role management.
**Out (v1):** candidate login, self-registration, multiple organizations.

## 3. Permissions matrix

| Action | SECURITY | INTERVIEWER | HR | ADMIN |
|---|:-:|:-:|:-:|:-:|
| View expected candidates (today) | ✅ | own | ✅ | ✅ |
| Create / edit candidates & interviews | ❌ | ❌ | ✅ | ✅ |
| Mark candidate IN / OUT, print visitor card | ✅ | ❌ | ✅ | ✅ |
| Undo mark IN | ✅ (within 10 min) | ❌ | ✅ | ✅ |
| Enter a late (manual) exit time | ✅ (same day) | ❌ | ✅ (≤ 7 days) | ✅ |
| Confirm a round interrupted by exit | ❌ | own | ✅ (on behalf) | ✅ |
| Create walk-in request | ✅ | ❌ | ✅ | ✅ |
| Approve / reject walk-in | ❌ | ❌ | ✅ | ✅ |
| Respond to follow-up / extend / complete | ❌ | own | ✅ (on the interviewer's behalf) | ✅ |
| View full candidate profile (resume, notes) | ❌ | own | ✅ | ✅ |
| Dashboard | ✅ | own | ✅ | ✅ |
| Manage users & roles, settings | ❌ | ❌ | ❌ | ✅ |

## 4. Business rules
- **Roles are assigned automatically from the person's position in the organization.** At every SSO login we read the position from the identity provider (job title, department or group) and look it up in a `RoleMapping` table, for example `Security Officer → SECURITY`, `HR Executive → HR`.
  - The first login creates the `User` with the mapped role. Every later login updates the role, so a promotion or transfer takes effect on the next login.
  - If the position matches no mapping, the user gets no role and sees "No access yet". Admins are alerted so they can add the missing mapping.
  - ADMIN manages the mapping table. An admin can also **override** one user's role (with a required reason). The override stays in place until it is removed, and is logged.
- A user without a role, or who is inactive, gets 403 on every endpoint.
- The backend checks the role on every request. Frontend hiding is only for convenience, never for security.
- "own" means the signed-in user is a **panelist on that round** (`InterviewPanelist`), or on any round of that visit when viewing the visit or candidate.
- **HR (and ADMIN) can respond to follow-ups, extend and complete interviews on the interviewer's behalf.** The action is recorded with HR as the actor and marked `onBehalfOf = interviewer`. The 2-extension limit still applies.
- **Session idle timeout:** SECURITY = 15 min (shared desk computer); all other roles = 8 h (one working day). Both values are settings.

## 5. API
| Method | Path | Role |
|---|---|---|
| GET | `/auth/login` → SSO redirect, `/auth/callback` | public |
| POST | `/auth/logout` | any |
| GET | `/auth/me` | any signed-in user |
| GET | `/users` | ADMIN |
| PATCH | `/users/:id/role-override` (set or clear, reason required), `/users/:id/active` | ADMIN |
| GET/POST/PATCH/DELETE | `/role-mappings` (position → role) | ADMIN |

## 6. Screens
Login (SSO button) · "No access yet" page · Admin › Users (list, role source "mapped" or "override", deactivate) · Admin › Role mappings (position → role) · Role-based navigation.

## 7. Edge cases
- The user's role changes while they are signed in (new position, or an admin change) → the next request uses the new role (read the role from the database, or use short-lived tokens).
- The position field is empty or spelled differently in the identity provider → no match, "No access yet" and an admin alert. Positions are compared ignoring case and extra spaces.
- An interviewer's position changes to one that maps to no role while they still have future interviews → HR is alerted to reassign those interviews (feature 03).
- HR acts on the interviewer's behalf at the same moment the interviewer responds → the row lock in feature 07 lets only one succeed.
- A deactivated user's open Socket.IO connection is disconnected.
- A shared security desk computer → short idle timeout (see Q3).

## 8. Acceptance criteria
- [x] Given a user with no role, when they open any page, then they see "No access yet" and the API returns 403.
- [ ] Given an INTERVIEWER, when they request another interviewer's interview, then the API returns 403. *(checked when feature 04 adds rounds)*
- [x] Given a user whose position is mapped to `SECURITY`, when they log in for the first time, then they get the SECURITY role with no admin action.
- [x] Given a user's position changes in the identity provider, when they next log in, then their role matches the new position (unless an admin override is set).
- [x] Given a position with no mapping, when that user logs in, then they see "No access yet" and admins are alerted.
- [ ] Given HR extends an interview on the interviewer's behalf, then the extension is saved with HR as the actor and `onBehalfOf` set to the interviewer. *(feature 07)*
- [x] Given a SECURITY user is idle for 15 min, or any other user for 8 h, then they are signed out.

## 9. Decisions
| # | Question | Decision |
|---|---|---|
| 1 | Can HR extend or complete an interview on the interviewer's behalf? | **Yes.** HR and ADMIN can; logged as "on behalf of". |
| 2 | Automatic role mapping or manual assignment? | **Automatic, from the person's organization position.** Admin manages the mapping and can override one user. |
| 3 | Idle timeout | **SECURITY 15 min, all others 8 h (one working day).** |

## 10. Open questions
1. Which identity-provider field holds the position: job title, department, or a group? (Ask IT; this decides how the mapping table is keyed.)
2. Interviewers are usually regular employees (developers, managers) rather than one job title. Should INTERVIEWER be given to **anyone HR adds as an interviewer** (feature 03), instead of coming from the position mapping?
3. Some people need two roles, for example an HR person who also interviews. Do we allow several roles per user?

## 11. Review checklist
- [x] A global guard denies by default; public routes are listed explicitly. The **only** routes that work without login are the SSO callback and the one-click email action links (`/a/:signedToken`, feature 07), which are protected by a signed single-use token instead
- [x] Tokens are in httpOnly, secure cookies (not localStorage)
- [x] Socket.IO connections are authenticated and joined to rooms by role/user
- [x] Role changes are audited (who or "position sync", when, old → new)
- [x] The role is synced from the position on **every** login, not only the first; an admin override always wins
- [x] The idle timeout is decided by the role on the server, not only a front-end timer
- [ ] Actions taken on someone's behalf store both the actor and `onBehalfOf` *(feature 07)*
