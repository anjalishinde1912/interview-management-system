# 04 · Interviews (Scheduling)

| Requirement ref | B. Interview Management | Owner | _TBD_ | Status | Draft |
|---|---|---|---|---|---|

## 1. Purpose
Plan a candidate's visit as one or more **interview rounds**. Each round has a time slot, an expected duration and one or more interviewers. Track each round's status.

## 2. Scope
**In:** schedule a visit with 1..N rounds; assign one or more interviewers (a panel) per round; reschedule, cancel and reassign; view schedules (list and by day); round status. Scheduling creates the `Visit` (status `EXPECTED`) and its `Interview` rounds.
Also in scope: **calendar invites** (Outlook or Google) for every panelist, and **automatic shifting of later rounds** when an earlier round overruns.
**Out:** availability or conflict checks for interviewers (HR handles this verbally, see feature 03).

## 3. Who uses it
HR/ADMIN: manage. INTERVIEWER: view rounds they are on. SECURITY: today's visits through the Entry feature.

## 4. Data model

```
Visit 1 ──── N Interview (round) N ──── M Interviewer   (via InterviewPanelist)
```

- `Visit`: `candidateId`, `scheduledDate`, `status`, `entryAt`, `exitAt`, … (one per candidate per day)
- `Interview` (= one round): `visitId`, `roundNumber`, `title` (e.g. "Technical", "HR"), `scheduledStartAt`, `durationMinutes`, `scheduledEndAt`, `expectedStartAt`, `expectedEndAt`, `shiftMinutes`, `extensionCount`, `status`, `startedAt`, `completedAt`, `completedBy`, `completionSource` (`INTERVIEWER` | `HR` | `EXIT`), `calendarEventId`
  - `scheduled*` = the original plan (never changes after the round starts). `expected*` = the current estimate, moved by overrun shifts and extensions.
- `InterviewPanelist`: `interviewId`, `interviewerId`, `isLead` (exactly one lead per round)

A single interview with one interviewer is just a visit with 1 round and 1 panelist. That's the most common case, so the form keeps it simple and "Add round" / "Add interviewer" are optional extras.

## 5. Business rules
- **Rounds within one visit must not overlap.** `round[n].scheduledStartAt ≥ round[n-1].scheduledEndAt`. The API returns 400 if they overlap. Gaps between rounds are allowed.
- All rounds of a visit are on the same day.
- Each round's `durationMinutes` is 15–240 (configurable). The first round's start cannot be in the past when the visit is created.
- Each round has 1..N panelists and exactly one **lead**. The lead is the main contact for follow-ups; every panelist receives notifications and any of them can respond (feature 07).
- `scheduledEndAt` never changes after the round starts. Extensions change only `expectedEndAt`.
- **Extensions are per round:** each round may be extended at most 2 times (feature 07).
- **Which round is active:** the earliest round that is not `COMPLETED` / `NOT_HELD`. Only the active round is monitored for overdue (feature 06).
- **Round status flow:**
  `SCHEDULED → IN_PROGRESS → COMPLETED`
  - Round 1 becomes `IN_PROGRESS` when the candidate is marked IN (feature 05).
  - Round N+1 becomes `IN_PROGRESS` when round N is completed and the candidate is still IN.
  - Rounds that never happened (candidate left early, or HR removed them) become `NOT_HELD`.
  - A round in progress when the candidate leaves becomes `AWAITING_CONFIRMATION`, then `COMPLETED` or `ENDED_EARLY` once the interviewer confirms (feature 08).
  - `CANCELLED` / `NO_SHOW` apply to the whole visit.
- **Reschedule or cancel:**
  - A round can be rescheduled or removed while it is `SCHEDULED`, as long as the no-overlap rule still holds.
  - Cancelling the visit cancels all its rounds and notifies every panelist.
- **Reassign interviewers:** HR can change a round's panel at any time, even while it is in progress (feature 03). The reason is required and logged.
- **Automatic shift when an earlier round overruns:**
  - When round N is completed at time `T` and `T` is later than round N+1's `expectedStartAt`, the delay is `T − round[N+1].expectedStartAt`.
  - Round N+1 **and every round after it** move by the same delay: `expectedStartAt += delay`, `expectedEndAt += delay`, `shiftMinutes += delay`.
  - The next round then starts at once, with its expected end = start time + its planned duration. The interviewer does not need to extend just because the previous round ran long.
  - **A shift is not an extension.** It does not count towards the limit of 2.
  - Rounds are **never moved earlier**: if round N finishes early, the later rounds keep their times.
  - The panelists of every shifted round get "Your round is now expected at 12:40 (was 12:15)". A `VisitEvent(ROUNDS_SHIFTED)` records the delay and which rounds moved.
  - Monitoring (feature 06) uses the new `expectedEndAt`.
- **Calendar invites:**
  - When a visit is scheduled, every panelist gets **one calendar event per round** they are on, in Outlook (Microsoft Graph) or Google Calendar, depending on the company login system.
  - The event has the candidate's first name and last initial, the round title, time and location. **No** phone, ID or resume.
  - HR-made changes keep the calendar in sync:
    - reschedule → the event is updated
    - reassign → removed interviewers' events are cancelled, and new interviewers get events
    - remove the round, or cancel the visit → the event is cancelled.
  - **Automatic overrun shifts do not update calendar events**, to avoid a flood of calendar updates on the day. The in-app and email messages cover them instead (see Q2).
  - Calendar calls go through the background queue (feature 10). If the calendar provider fails, scheduling still succeeds, and HR sees "Invite not sent — retry".

## 6. API
| Method | Path | Role |
|---|---|---|
| GET | `/interviews?date=&interviewerId=&status=` (rounds) | HR, ADMIN, INTERVIEWER (rounds they are on) |
| GET | `/visits/:id/schedule` (all rounds with panels, extensions, follow-ups) | HR, ADMIN, INTERVIEWER (on any round) |
| POST | `/visits` `{ candidateId, rounds: [{ title, scheduledStartAt, durationMinutes, interviewerIds[], leadId }] }` | HR, ADMIN |
| POST | `/visits/:id/rounds` (add a round) | HR, ADMIN |
| PATCH | `/interviews/:id` (reschedule a round) | HR, ADMIN |
| PUT | `/interviews/:id/panelists` (reassign) | HR, ADMIN |
| DELETE | `/interviews/:id` (remove a SCHEDULED round → `NOT_HELD`) | HR, ADMIN |
| POST | `/visits/:id/cancel`, `/visits/:id/no-show` | HR, ADMIN |

## 7. Screens
- Schedule list (filter by date, interviewer, status) and day view. A visit with several rounds is shown as one row that expands into its rounds.
- **Schedule-visit form:** pick the candidate, then the rounds. Each round has a title, start, duration, interviewers and lead. The form shows a timeline preview and highlights overlaps as you type.
- Visit detail: timeline (IN → round 1 → extensions → round 2 → … → OUT).

## 8. Edge cases
- Round 1 runs 25 min into round 2's slot → round 2 cannot start until round 1 is completed; then rounds 2 and 3 both shift by 25 min and their panelists are told the new times.
- The shift pushes the last round past office hours → it is allowed, but HR gets a warning so they can decide whether to reschedule.
- A panelist declines the calendar invite → shown on the round as "Declined" so HR can reassign. The system does not reassign automatically.
- The candidate leaves after round 1 → the remaining rounds become `NOT_HELD` and their panelists are notified (feature 08).
- An interview crosses midnight → handle times as UTC timestamps, never as separate date and time fields.
- A candidate never arrives → HR (or the end-of-day job) marks the visit `NO_SHOW` (see Q3).

## 9. Acceptance criteria
- [ ] HR can schedule a visit with one round and one interviewer in a single form.
- [ ] HR can schedule a visit with 3 rounds, each with its own panel; overlapping rounds are rejected with 400.
- [ ] Marking the candidate IN starts round 1; completing round 1 starts round 2.
- [ ] Each round has its own extension count (max 2 each).
- [ ] An interviewer sees only the rounds they are a panelist on.
- [ ] The visit detail shows every round with scheduled end, current expected end and extensions.
- [ ] Round 1 completed 20 min after round 2's expected start → rounds 2 and 3 both move 20 min later; their extension counts stay 0; their panelists are notified.
- [ ] Round 1 completed early → later rounds keep their times.
- [ ] Scheduling a 2-round visit creates a calendar event for each panelist of each round; rescheduling updates it; cancelling cancels it.
- [ ] If the calendar provider is down, the visit is still saved and the invite is retried.

## 10. Decisions
| # | Question | Decision |
|---|---|---|
| — | Several interviewers per candidate? | **Yes.** Several rounds per visit and/or several interviewers per round. Rounds never overlap (feature 03, decision 2). |
| — | Availability / conflict checks | **None.** HR confirms availability verbally. |
| 1 | Calendar invites? | **Yes.** One event per round per panelist, kept in sync with HR changes. |
| 2 | Shift later rounds when an earlier one overruns? | **Yes, automatically, by the same amount.** Not counted as an extension; never moves rounds earlier. |

## 11. Open questions
1. Automatic NO_SHOW: at what time (for example, 2 h after the first round's start, or end of day)?
2. Should automatic overrun shifts also update the calendar events? (Assumed: **no**, to avoid a flood of updates; panelists get an in-app and email message instead.)
3. Outlook or Google Calendar? This follows the company login system (Azure AD → Outlook, Google → Google Calendar). Please confirm which one.

## 12. Review checklist
- [ ] Creating the visit, its rounds and their panelists happens in one transaction
- [ ] The no-overlap check runs on the server for create, add and reschedule
- [ ] `scheduledEndAt` and `expectedEndAt` are calculated on the server, never taken from the client
- [ ] Exactly one lead per round (database constraint: partial unique index on `isLead = true`)
- [ ] Rescheduling or removing a round cancels or reschedules its monitoring jobs (feature 06)
- [ ] Index on `Interview(scheduledStartAt)` and `InterviewPanelist(interviewerId)`
- [ ] The shift happens in the same transaction as completing the round (later rounds locked); `scheduledStartAt` and `scheduledEndAt` are never changed by a shift
- [ ] The shift and the extension count are separate: test that a shifted round can still be extended twice
- [ ] Calendar events are created, updated and cancelled through the queue, with retries; `calendarEventId` is saved so events can be updated rather than duplicated
- [ ] The calendar app permission is limited to creating events (no reading of users' mailboxes)
