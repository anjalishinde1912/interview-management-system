# 06 · Interview Monitoring (Overdue Detection)

| Requirement ref | D. Interview Completion Monitoring | Owner | _TBD_ | Status | Draft |
|---|---|---|---|---|---|

## 1. Purpose
Watch every interview whose candidate is IN. When the expected end time passes and the candidate is still inside, send a first notification, then a second reminder, and make these candidates easy to spot.

## 2. Scope
**In:** BullMQ delayed jobs, a backup sweeper, first and second notifications, creating `FollowUp` records, the "Overdue — still inside" list and API.
**Out:** the interviewer's response and extensions (feature 07); how messages are delivered (feature 10).

## 3. Who uses it
System (background jobs). Results are seen by SECURITY, HR, ADMIN and the assigned INTERVIEWER.

## 4. How it works

```
round becomes active (candidate IN, or previous round completed)
   ─▶ schedule job "check-overdue" at that round's expectedEndAt
                    │
                    ▼  (job runs)
          still IN and not COMPLETED?
            no → stop
            yes → create FollowUp(forExpectedEndAt)
                  send 1st notification ─▶ all panelists of the round (+ security dashboard)
                  schedule "second-reminder" at now + REMINDER_DELAY (default 15 min)
                    │
                    ▼  (job runs)
          still IN?
            no → stop
            yes → send 2nd notification ─▶ panelists + HR   (if no panelist has answered; HR is the backup contact)
                                         ─▶ security + HR    (if the LAST round is completed but candidate still inside)
                  set FollowUp.secondNotifiedAt
```

- **Only the active round is monitored.** When a round is completed and a next round exists, cancel the old round's jobs and start a new cycle for the next round's `expectedEndAt`. When the **last** round is completed, the candidate is "awaiting exit"; a still-IN check runs `REMINDER_DELAY` later (security + HR path).
- **Reassignment** (feature 03) does not restart the cycle; pending and future notifications go to the new panel.
- **Extension** (feature 07) moves `expectedEndAt` → cancel the pending jobs and start a new cycle from the new end time. Each cycle has its own `FollowUp`.
- **Candidate OUT** (feature 08) → cancel all pending jobs for that interview.
- **Backup sweeper** (repeating job, every 1 min): finds overdue visits that have no `FollowUp` for the current `expectedEndAt` and runs the same check. This covers lost jobs, Redis restarts and deployments.

## 5. Business rules
- Overdue = `visit.status = IN AND round.status = IN_PROGRESS AND now() > round.expectedEndAt` (`interviewId` below = the round).
- **Overdue history:** when a round first goes overdue, set `wasOverdue = true`. Keep `maxOverdueMinutes` up to date (at each check and when the round ends). These values never go down, and feed the past-date view and monthly report (feature 09).
- At most **one first and one second notification per `expectedEndAt`**. A unique index on (`interviewId`, `forExpectedEndAt`) enforces this.
- Notification type names: `OVERDUE_FIRST`, `OVERDUE_SECOND`.
- After the second reminder there are no more automatic messages. The candidate stays at the top of the "needs attention" list with minutes overdue shown (see Q2).
- `REMINDER_DELAY_MINUTES` and the grace period (`OVERDUE_GRACE_MINUTES`, default 0) are settings, not hard-coded.

## 6. API
| Method | Path | Role |
|---|---|---|
| GET | `/monitoring/overdue` (candidates still IN after expected end, with minutes overdue, follow-up state) | SECURITY, HR, ADMIN; INTERVIEWER (own) |
| GET | `/monitoring/interviews/:id/follow-ups` | HR, ADMIN, INTERVIEWER (own) |

Socket.IO events: `interview.overdue`, `followup.created`, `followup.reminded`.

## 7. Screens
"Needs attention" panel (shared with the dashboard): red rows sorted by minutes overdue, with badges for "1st sent", "2nd sent", "Interviewer: ongoing/completed" and the extension count.

## 8. Edge cases
- A job fires a few seconds late, or twice → the check is idempotent (the unique index + re-reading the current state).
- An extension lands just as the job fires → the job reads `expectedEndAt` again; if it is now in the future, it stops.
- The server was down at the expected end time → the sweeper catches it within 1 min of restart.
- The last round was marked "completed" before its end time but security hasn't marked OUT → no "interview overdue" message; the awaiting-exit check (security + HR) applies.
- Round 1 overran → later rounds are shifted automatically (feature 04) **before** round 2's job is scheduled, so round 2 is not falsely overdue. The job for each round uses its shifted `expectedEndAt`.

## 9. Acceptance criteria
- [ ] With the candidate IN and the expected end passed, exactly one 1st notification is sent within 1 minute.
- [ ] If the candidate is still IN `REMINDER_DELAY` minutes later, exactly one 2nd notification is sent.
- [ ] If the candidate is marked OUT before either time, nothing is sent.
- [ ] After an extension, the cycle restarts from the new expected end.
- [ ] Killing Redis and restarting still produces the notification (the sweeper covers it).
- [ ] `/monitoring/overdue` matches what the dashboard counts.

## 10. Open questions
1. Grace period before the 1st notification (0 / 5 min)?
2. After the 2nd reminder, should notifications keep repeating, or escalate to a manager?
3. Who receives the 1st notification: only the panelists, or also security and HR? (The 2nd always includes HR, because HR is the backup contact; decided in feature 03.)

## 11. Review checklist
- [ ] Job IDs are predictable (`overdue:{interviewId}:{expectedEndAt}`) so they can be cancelled and duplicates are ignored
- [ ] Each job re-reads the current state from the database; it never trusts the job's stored data
- [ ] The sweeper and the delayed jobs share one `checkOverdue(interviewId)` function
- [ ] Tests use a fake clock and cover: normal, extended, OUT before end, duplicate job, lost job
- [ ] Metrics/logging: jobs processed, notifications sent, sweeper catches (a sign that jobs are being lost)
