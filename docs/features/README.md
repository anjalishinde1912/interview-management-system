# Feature Review Docs: Interview Candidate Entry & Exit Management System

Each feature has one review doc. Use it to agree on scope **before** building and as the checklist **during** code review.

| # | Feature | Requirement ref | Backend module | Frontend feature |
|---|---------|-----------------|----------------|------------------|
| 01 | [Auth & Roles](01-auth.md) | Cross-cutting ("authorized users") | `modules/auth` | `features/auth` |
| 02 | [Candidates](02-candidates.md) | A | `modules/candidates` | `features/candidates` |
| 03 | [Interviewers](03-interviewers.md) | B | `modules/interviewers` | `features/interviewers` |
| 04 | [Interviews](04-interviews.md) | B | `modules/interviews` | `features/interviews` |
| 05 | [Candidate Entry](05-candidate-entry.md) | C | `modules/candidate-entry` | `features/candidate-entry` |
| 06 | [Interview Monitoring](06-interview-monitoring.md) | D | `modules/interview-monitoring` | `features/interview-monitoring` |
| 07 | [Follow-up & Extensions](07-follow-up-and-extensions.md) | E | `modules/follow-up-and-extensions` | `features/follow-up-and-extensions` |
| 08 | [Candidate Exit](08-candidate-exit.md) | F | `modules/candidate-exit` | `features/candidate-exit` |
| 09 | [Dashboard & Monthly Report](09-dashboard.md) | Section 3 | `modules/dashboard` | `features/dashboard` |
| 10 | [Notifications](10-notifications.md) | D, E (delivery) | `modules/notifications` | `features/notifications` |

**Suggested build order:** 01 → 02 → 03 → 04 → 05 → 08 → 10 → 06 → 07 → 09. Entry and exit come before monitoring, because monitoring needs real IN/OUT data to work with.

---

## Tech stack (agreed)

React + TypeScript (Vite), Tailwind + shadcn/ui · NestJS · PostgreSQL + Prisma · Socket.IO · Redis + BullMQ · Company SSO (OIDC) + roles · **In-app + Email only** (no Teams/Slack/SMS; see [10](10-notifications.md)) · Outlook/Google calendar invites · Docker on AWS/Azure.

## Roles

| Role | Main job in the system |
|------|------------------------|
| `SECURITY` | Sees expected candidates, marks IN / OUT, sees who is overdue |
| `INTERVIEWER` | Sees rounds they are on, answers follow-ups, extends (max 2 per round), marks the round completed |
| `HR` | Manages candidates, interviewers and schedules; receives escalations; can extend or complete interviews on the interviewer's behalf |
| `ADMIN` | Everything HR can do, plus user/role management and settings |

> The tech-stack discussion said "Reception". The requirements say **Security**, so we use `SECURITY`.
>
> Roles are **assigned automatically from the person's organization position** at each SSO login. Idle timeout: SECURITY 15 min, others 8 h. See [01-auth](01-auth.md).

## Shared data model (Prisma, simplified)

```
User            id, name, email, position, role, roleSource (MAPPED|OVERRIDE), phone, isActive
RoleMapping     id, position, role                  ← roles come from organization position (see 01)
Interviewer     id, userId → User, department, designation, isActive
Candidate       id, fullName, email, phone, positionApplied, idProofType, idProofLast4, photoUrl?, resumeUrl?, notes
Visit           id, candidateId, scheduledDate, status, entryAt?, exitAt?, markedInBy?, markedOutBy?,
                lateByMinutes?, visitorCardNo?, qrToken, cardReturned?, exitEnteredManually, exitRecordedAt?,
                outcome? (COMPLETED|VISITED_NOT_COMPLETED|PENDING_CONFIRMATION|NO_SHOW|CANCELLED)   ← see 09
WalkInRequest   id, fullName, phone, idProofType, idProofLast4, purpose, status (PENDING|APPROVED|REJECTED),
                requestedBy, decidedBy?, reason?, visitId?           ← security → HR, see 05
Interview       id, visitId, roundNumber, title, scheduledStartAt, durationMinutes,        ← one ROUND; a visit has 1..N
                scheduledEndAt, expectedStartAt, expectedEndAt, shiftMinutes, extensionCount (0..2), status,
                startedAt?, completedAt?, completedBy?, completionSource?, calendarEventId?,
                wasOverdue, maxOverdueMinutes                                         ← overdue history, see 09
InterviewPanelist  interviewId, interviewerId, isLead                                  ← 1..N interviewers per round, one lead
Extension       id, interviewId, kind (FOLLOW_UP|EARLY), sequence (1|2, null for EARLY), previousEndAt, newEndAt,
                minutesAdded (≤60), reason?, extendedBy, onBehalfOf?, channel (APP|TEAMS|SLACK|EMAIL), createdAt
ActionToken     id, tokenHash, recipientUserId, followUpId, action, forExpectedEndAt, expiresAt, usedAt?   ← one-click email links
FollowUp        id, interviewId, forExpectedEndAt, firstNotifiedAt, secondNotifiedAt?, response?, respondedAt?, respondedBy?, onBehalfOf?
Notification    id, type, recipientUserId, channel, payload, sentAt, readAt?, status
VisitEvent      id, visitId, type, actorUserId, at, data (JSON)   ← append-only audit trail
MonthlyStats    month, metrics (JSON), perInterviewer (JSON), calculatedAt   ← monthly report, see 09
```

**Times:** store all times in UTC (`timestamptz`) and show them in the office's time zone.

## Status flow

```
Visit:      EXPECTED ──mark IN──▶ IN ──mark OUT──▶ COMPLETED
               │
               ├─▶ NO_SHOW     (not arrived by end of day / marked by HR)
               └─▶ CANCELLED   (visit cancelled)

Round:      SCHEDULED ──becomes active while candidate IN──▶ IN_PROGRESS ──interviewer/HR "completed"──▶ COMPLETED
               │                                                   │
               │                                                   └─candidate OUT mid-round─▶ AWAITING_CONFIRMATION
               │                                                                                 ├─ "yes, completed" ─▶ COMPLETED
               │                                                                                 └─ "left early"     ─▶ ENDED_EARLY
               └─▶ NOT_HELD (candidate left before it / removed)    CANCELLED / NO_SHOW (whole visit)
```

- **Rounds:** a visit has one or more rounds. They never overlap (checked when scheduling). Each round has one or more interviewers with one lead.
- **Active round:** round 1 starts when the candidate is marked IN. Each next round starts when the previous one is completed.
- **Overdue** is calculated, not stored: `visit.status = IN AND round.status = IN_PROGRESS AND now() > round.expectedEndAt`.
- **Extensions** (max 2, up to 60 min each) are counted **per round**. Early adjustments made before the time runs out don't count (max 1 per round as a safeguard). HR can reopen a completed round. See [07](07-follow-up-and-extensions.md).
- **Overrun shift:** if a round finishes after the next round's expected start, all later rounds move by the same delay automatically. This is not an extension.
- **Calendar invites** (Outlook/Google) go to every panelist for each round.

## Common review checklist (applies to every feature)

- [ ] Every endpoint has a role guard; every list is scoped (for example, an interviewer sees only their own interviews)
- [ ] Inputs are validated with DTOs (`class-validator`); clear 400/403/404/409 errors
- [ ] Every state change writes a `VisitEvent` in the **same transaction**
- [ ] State changes check the current status first (no double IN, no OUT before IN, etc.)
- [ ] Times stored in UTC, displayed in the office time zone
- [ ] Personal data (phone, ID, resume) shown only to roles that need it; never logged
- [ ] State changes emit a Socket.IO event so dashboards update without a refresh
- [ ] Unit tests for business rules; e2e test for the main happy path and at least one rejection path
- [ ] Loading, empty and error states handled in the UI
- [ ] No hard-coded times or limits; they come from settings or config
