# 10 · Notifications

| Requirement ref | D (overdue notifications), E (interviewer follow-up) | Owner | _TBD_ | Status | Draft |
|---|---|---|---|---|---|

## 1. Purpose
One service that delivers every message the system sends (**in-app and email**), keeps a record of each, respects office hours, groups non-urgent emails together, and retries failures. Other features only say *what* to send and *to whom*.

## 2. Scope
**In:**
- in-app notifications (bell icon, toasts, **on-screen banners**)
- **email** (including one-click action links)
- calendar invites (feature 04)
- templates, delivery log, retries, read/unread status
- **quiet hours and batching**

**Out:** Microsoft Teams, Slack, SMS, WhatsApp, sounds, per-user notification preferences.

## 3. Channels
| Channel | Used for |
|---|---|
| **In-app** | Everything. Bell and drawer for all users; toasts; a **sticky banner** on the security desk and for interviewers with pending actions. |
| **Email** | Anything a person must act on or know about while away from the app. Interviewers away from their desk read it on their phone, so emails are short and work well on mobile. |
| **Calendar** | Interview invites, updates and cancellations (Outlook / Google, feature 04). |

## 4. Notification types

Priority: **URGENT** = sent at once, never grouped, ignores quiet hours. **NORMAL** = may be grouped and held during quiet hours (section 5).

| Type | Trigger (feature) | To | Channels | Priority |
|---|---|---|---|---|
| `CANDIDATE_ARRIVED` | Mark IN (05) | Round 1 panelists (+ HR when late: "arrived X min late, schedule unchanged") | in-app, email | URGENT |
| `ARRIVAL_CANCELLED` | Undo mark IN (05) | Round 1 panelists | in-app, email | URGENT |
| `WALK_IN_REQUEST` | Security creates a walk-in request (05); reminder after 10 min | HR | in-app, email | URGENT |
| `WALK_IN_DECIDED` | HR approves or rejects (05) | The security user who raised it | in-app (banner on security desk) | URGENT |
| `NEXT_ROUND_READY` | Previous round completed (07) | Next round's panelists | in-app, email | URGENT |
| `ROUNDS_SHIFTED` | Earlier round overran (04) | Panelists of every shifted round | in-app, email | URGENT |
| `OVERDUE_FIRST` | Expected end passed, still IN (06) | Round panelists (+ security banner) | in-app, email **with action links** | URGENT |
| `OVERDUE_SECOND` | Reminder delay passed, still IN (06) | Panelists + HR (backup contact), or Security + HR | in-app, email **with action links** | URGENT |
| `CONFIRM_ROUND_OUTCOME` | OUT during a round (08); reminder after 30 min (+ HR) | That round's panelists | in-app, email with **[Yes, completed] [No, left early]** links | URGENT |
| `INTERVIEW_COMPLETED` | Round / all rounds completed (07) | Security | in-app (banner: "awaiting exit") | URGENT |
| `END_OF_DAY_STILL_INSIDE` | Daily job at 19:00, repeated at 09:00 if any remain (08); never marks OUT | Security + HR | in-app, email | URGENT |
| `INTERVIEWER_REASSIGNED` | HR changes a round's panel (03) | Added and removed interviewers | in-app, email, calendar | URGENT if the round is today, otherwise NORMAL |
| `INTERVIEW_CANCELLED` | Visit cancelled (04) | All panelists of all rounds | in-app, email, calendar | URGENT if today, otherwise NORMAL |
| `ROUND_NOT_HELD` | Candidate left before the round (08) | That round's panelists | in-app, email, calendar (cancel) | NORMAL |
| `EXTENDED` | Extension (07) | HR (security sees it on the dashboard) | in-app, email | NORMAL |
| `EXTENSION_LIMIT_REACHED` | 2nd extension used (07) | HR | in-app, email | NORMAL |
| `ROUND_ENDED_EARLY` | Interviewer confirms "left early" (08) | HR | in-app, email | NORMAL |
| `CALENDAR_INVITE` / `_UPDATE` / `_CANCEL` | Visit scheduled, rescheduled, reassigned, cancelled (04) | Panelists | calendar | (sent by the calendar provider) |

## 5. Business rules

### 5.1 Sending
- Other features call `notifications.send({ type, recipients, data, dedupeKey })`. The call adds the message to a BullMQ queue and **never blocks** the request that triggered it.
- `dedupeKey` (for example `OVERDUE_FIRST:{interviewId}:{expectedEndAt}`) is unique, so no duplicate messages are sent.
- In-app and email are delivered separately; a failure in one does not stop the other. Email is retried 3 times with increasing delays, then marked `FAILED` and shown on the admin page.
- In-app notifications are pushed through Socket.IO to the `user:{id}` room and stored so the user can read them later.
- **Before sending, the worker re-checks the current state** and drops time-sensitive messages that are no longer true (for example, the candidate is already OUT).

### 5.2 Email
- Sent through the company mail service (Microsoft Graph or Google Workspace, matching the company login system) or a transactional provider (SES/SendGrid) with the company domain set up (SPF, DKIM).
- **Subject lines start with the action**, for example `[Action] Round 2 with Rahul S. is 5 min over — extend or complete`, and are readable in a phone notification.
- **Action links:** `OVERDUE_*` and `CONFIRM_ROUND_OUTCOME` emails carry one-click links (Extend 30 / Extend 60 / Completed; or Yes, completed / No, left early). They are signed, single-use and short-lived, and open a confirmation page; the action happens only when the person taps Confirm (feature 07). Only the links allowed in the current state are included (for example, no Extend at 2/2).
- Every email also has a normal "Open in app" link, which requires login.
- Templates are kept in code (v1) and contain **only the information needed**: candidate first name and last initial, round, time, interviewer. No phone, ID or resume.

### 5.3 On-screen banners (instead of sound)
- **No sounds.** Urgent things show as a **sticky banner** at the top of the screen.
- **Security desk banner** (red/amber) appears when any candidate is:
  - overdue and still inside
  - awaiting exit for more than 10 min
  - still inside from an earlier day.

  It also shows when a walk-in decision arrives. Text example: "2 candidates overdue · 1 awaiting exit — View".
- **Interviewer banner** appears when they have a pending follow-up or a round to confirm.
- **HR banner** appears when walk-ins are waiting or rounds are awaiting confirmation.
- A banner **stays until the cause is resolved**. It can be collapsed to a small strip but not dismissed. It updates live and is never shown in colour alone (icon + text too).

### 5.4 Quiet hours & batching
- **Office hours** are a setting: default **Mon–Sat, 09:00–19:00**, office time zone.
- **URGENT messages are always sent immediately**, even outside office hours. If an interview runs late and the candidate is still inside at 19:30, the overdue emails still go out.
- **NORMAL messages outside office hours:** emails are **held** and sent at the start of the next office day as **one combined email per person** ("While you were away: 3 updates"). In-app notifications are still stored at once (no push is needed).
- **NORMAL messages during office hours:** emails to the same person within a **5-minute window** are **combined into one email** (for example, HR gets "3 extensions in the last 5 min" rather than 3 separate emails).
- Calendar updates are not held or grouped.

## 6. API
| Method | Path | Role |
|---|---|---|
| GET | `/notifications?unread=` | any (own) |
| POST | `/notifications/:id/read`, `/notifications/read-all` | any (own) |
| GET | `/notifications/banner` (current banner state for me) | any (own) |
| GET | `/admin/notifications/failed` | ADMIN |
| POST | `/admin/notifications/:id/retry` | ADMIN |
| GET/PATCH | `/admin/settings/notifications` (office hours, batch window) | ADMIN |

## 7. Screens
Bell icon with unread count · Notification drawer · Toasts · **Sticky banners** (security, interviewer, HR) · Email confirmation page for action links · Admin › Failed deliveries · Admin › Notification settings.

## 8. Edge cases
- The email provider is down → emails wait in the queue and are retried; in-app delivery and banners still work.
- The interviewer reads the overdue email on their phone after the round was already extended by someone else → the action link shows the current state instead of acting.
- A NORMAL email is being held overnight, and in the morning it is no longer relevant (for example, a round reassigned back) → the combined email shows only what is still true.
- A public holiday → treated as a normal weekday unless a holiday list is added (see Q2).

## 9. Acceptance criteria
- [ ] Each trigger in the table sends the correct type to the correct people, on in-app and/or email, at the correct priority.
- [ ] No Teams, Slack, SMS or sound anywhere.
- [ ] The same `dedupeKey` sent twice results in one delivery.
- [ ] When the email provider fails, the message is retried and then shows as FAILED on the admin page.
- [ ] An overdue round at 19:30 still sends its emails immediately (URGENT ignores quiet hours).
- [ ] Three `EXTENDED` events for HR within 5 min during office hours produce **one** email.
- [ ] A NORMAL email triggered at 21:00 is delivered at 09:00 the next office day, combined with others for that person.
- [ ] The security banner appears within 2 s when a candidate becomes overdue and disappears when they are marked OUT; it cannot be dismissed while the cause remains.
- [ ] No message body contains a phone number, ID proof or resume link.

## 10. Decisions
| # | Question | Decision |
|---|---|---|
| 1 | SMS / WhatsApp? | **No.** |
| 2 | Teams or Slack? | **Neither. Email only** (plus in-app). |
| 3 | Sound on the security desk? | **No sound; an on-screen banner.** |
| 4 | Quiet hours / batching? | **Yes.** URGENT always immediate; NORMAL emails held outside office hours and grouped within 5 min. |

## 11. Open questions
1. Office hours: is **Mon–Sat 09:00–19:00** right? Is Saturday a working day?
2. Should we add a **holiday list**, so held emails wait until the next working day?
3. Is the URGENT / NORMAL split in the table right? In particular, should `EXTENDED` and `ROUND_ENDED_EARLY` reach HR immediately?

## 12. Review checklist
- [ ] Sending is always queued; no direct provider calls inside the request that triggered it
- [ ] Unique `dedupeKey` constraint in the database
- [ ] The worker re-checks the state before sending, and again when sending a held or grouped email
- [ ] Priority is set by the type definition in code, not passed in by the calling feature
- [ ] Quiet-hours and batching logic uses the office time zone and is covered by fake-clock tests (19:00 boundary, overnight, weekend)
- [ ] Banner state is calculated on the server from the live data, not from notification history, so it can't get stuck
- [ ] Email action tokens are signed, single-use and expire; actions only on POST (feature 07)
- [ ] Provider secrets come from environment variables or the secret manager; never logged
- [ ] Templates are unit-tested so they cannot include personal data fields; emails tested on mobile mail apps
