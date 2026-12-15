# 08 · Candidate Exit (Mark OUT)

| Requirement ref | F. Candidate Exit Management | Owner | _TBD_ | Status | Draft |
|---|---|---|---|---|---|

## 1. Purpose
Security marks the candidate OUT when they leave. The system records the exit time, completes the visit, and keeps the record for history. If the candidate leaves in the middle of a round, the interviewer is asked to confirm how the round ended.

## 2. Scope
**In:**
- the "Currently inside" list
- **scanning the visitor-card QR code** to find the visit
- mark OUT, and **recording whether the visitor card was returned**
- recording the exit time and completing the visit
- **asking the interviewer to confirm** a round that was still in progress at exit
- **late (manual) exit time** entered by security or HR
- **automatic end-of-day alert** for candidates still IN
- stopping monitoring
- visit history

**Out:** exit feedback forms; automatic OUT (never done automatically).

## 3. Who uses it
SECURITY (main user), HR, ADMIN. INTERVIEWER confirms rounds that were interrupted by the exit.

## 4. Business rules

### 4.1 Mark OUT
- Mark OUT is allowed only when the visit is `IN`.
- **Finding the visit:** security scans the QR code on the visitor card (feature 05) with the tablet camera or a USB scanner, which opens that visit's Mark OUT screen. Searching by name or card number works too.
- **Visitor card return:** security ticks "Card returned" (ticked by default). If it is not returned, Mark OUT still works, but the visit is flagged `CARD_NOT_RETURNED` for HR and the card's QR code stops working.
- **In one transaction:**
  - the visit: `status = COMPLETED`, `exitAt = server now`, `markedOutBy = user`, `cardReturned`
  - write a `VisitEvent(MARKED_OUT)`
  - any round still `IN_PROGRESS` → **`AWAITING_CONFIRMATION`** (see 4.2). It is **not** auto-completed.
  - any rounds still `SCHEDULED` → `NOT_HELD`; their panelists are told "Candidate has left; your round will not take place".
- **After it commits:** cancel all monitoring jobs for the visit (feature 06), close any open `FollowUp`, and emit `visit.updated`.
- Visits are never deleted. Entry and exit times, extensions and the event trail stay available for reports.
- Visit duration = `exitAt − entryAt`; time over schedule = `exitAt − last round's scheduledEndAt` (for reports).

### 4.2 Interviewer confirms an interrupted round
- When the candidate leaves while a round is in progress, that round's panelists get **"Candidate has left. Was the interview completed?"** The message (in-app + email) has one-click buttons, using the same signed email links as feature 07:
  - **[Yes, completed]** → round `COMPLETED`, `completionSource = INTERVIEWER`, `completedAt = visit.exitAt`.
  - **[No, candidate left early]** → round `ENDED_EARLY`, with an optional note (e.g. "candidate withdrew", "emergency"). HR is told.
- The first panelist to answer decides. HR/ADMIN can confirm on the interviewer's behalf.
- **Reminder:** if nobody answers within `CONFIRMATION_REMINDER_MINUTES` (default 30), the panel gets a reminder and HR is copied in. Unconfirmed rounds stay on the HR dashboard ("Rounds awaiting confirmation") until answered.
- The visit itself is already `COMPLETED` (the exit is recorded); only the round's outcome is pending.

### 4.3 Late (manual) exit time: security and HR
- If the candidate left without being marked OUT (noticed later), **SECURITY or HR** (and ADMIN) can mark OUT with a **manual exit time** and a **required reason**. This is logged as `MARKED_OUT_MANUAL` with both the time entered and the time it was recorded.
- The time must be **after the entry time and not in the future**.
- **How far back:**
  - SECURITY: **same day only** (since midnight, office time zone).
  - HR/ADMIN: up to **7 days** back (see Q1).
- Otherwise it follows the same rules as 4.1: rounds in progress go to `AWAITING_CONFIRMATION`, and scheduled rounds go to `NOT_HELD`.

### 4.4 Automatic end-of-day alert (no automatic OUT)
- A daily job at `END_OF_DAY_TIME` (default **19:00** office time, see Q2) finds every visit still `IN`.
- It sends **one alert to SECURITY and HR** (in-app banner and email) listing each candidate, entry time, current round and interviewers, with a link to Mark OUT.
- **The system never marks anyone OUT automatically.** A person must confirm, using the late exit time from 4.3 if needed.
- Visits still IN from an earlier day appear at the **top of the needs-attention list** as "Still IN from <date>" until they are resolved. The alert repeats at the start of the next day (`START_OF_DAY_TIME`, default 09:00) if any remain.

### 4.5 Undo OUT
- An OUT done by mistake can be undone by HR/ADMIN only, within 10 min, with a reason. The visit returns to `IN`, and rounds return to their previous status. It is logged.

## 5. API
| Method | Path | Role |
|---|---|---|
| GET | `/exit/inside?search=` (all visits currently IN, with overdue flag) | SECURITY, HR, ADMIN |
| GET | `/exit/scan/:qrToken` (find the visit from the card's QR code) | SECURITY, HR, ADMIN |
| POST | `/exit/visits/:visitId/mark-out` `{ cardReturned, remarks? }` | SECURITY, HR, ADMIN |
| POST | `/exit/visits/:visitId/mark-out-manual` `{ exitAt, reason, cardReturned }` | SECURITY (same day), HR, ADMIN (≤ 7 days) |
| POST | `/interviews/:id/confirm-outcome` `{ outcome: COMPLETED \| ENDED_EARLY, note? }` (also via one-click buttons) | INTERVIEWER (panel), HR, ADMIN |
| GET | `/interviews/awaiting-confirmation` | INTERVIEWER (own), HR, ADMIN |
| POST | `/exit/visits/:visitId/undo-mark-out` `{ reason }` | HR, ADMIN |
| GET | `/visits?from=&to=&status=&interviewerId=` (history) | HR, ADMIN |
| GET | `/visits/:id/events` (full timeline) | HR, ADMIN |
| GET | `/visits/export?from=&to=` (CSV) | HR, ADMIN |

## 6. Screens
- **Security desk › "Currently inside":**
  - Each card shows the entry time, the current round ("Round 2 of 3 · Technical · interviewer names") and a status badge: In interview / Overdue / Between rounds / Interviews done — awaiting exit / **Still IN from yesterday**.
  - Big **Mark OUT** button with a confirm step and the "Card returned" tick.
  - **"Left earlier? Enter exit time"** option.
- **Interviewer:** "Candidate has left. Was the interview completed?" card (also by email).
- **HR:**
  - Visit history: filters, table, CSV export, timeline drawer.
  - "Rounds awaiting confirmation" list.
  - End-of-day "Still inside" list.

## 7. Edge cases
- Double press, or two guards → conditional update `WHERE status = 'IN'`; the second gets 409.
- Security enters a manual exit time from yesterday → 403 "Ask HR: security can only enter today's times".
- A manual exit time is earlier than a round's recorded completion → allowed, but the round's completion time is shown with a warning for HR to check.
- The interviewer answers "completed" after HR already confirmed on their behalf → the first answer stands; the second sees it.
- The candidate leaves between rounds (the previous round completed, the next not started) → nothing to confirm; the next rounds become `NOT_HELD`.
- The end-of-day job runs while security is marking someone OUT → the job reads the state when it runs; a candidate who just left is not in the alert.

## 8. Acceptance criteria
- [ ] Marking OUT records the server time, sets the visit to COMPLETED, and the candidate leaves "Currently inside" on all screens within 2 s.
- [ ] OUT during a round → the round becomes AWAITING_CONFIRMATION (not COMPLETED), and its panelists get the confirmation request with buttons.
- [ ] "Yes, completed" → COMPLETED; "No, left early" → ENDED_EARLY and HR is told; no answer in 30 min → reminder + HR copied.
- [ ] Security can enter a manual exit time for today, with a reason; a time from yesterday is rejected for security but accepted for HR (≤ 7 days).
- [ ] At 19:00, security and HR get one alert listing everyone still IN; nobody is marked OUT automatically.
- [ ] A visit still IN the next morning shows as "Still IN from <date>" at the top of the needs-attention list.
- [ ] No overdue notification is sent after OUT.
- [ ] Marking OUT a visit that is not IN returns 409.
- [ ] Visit history shows entry time, exit time (and whether it was entered manually), duration, extensions, round outcomes and who marked IN and OUT.

## 9. Decisions
| # | Question | Decision |
|---|---|---|
| 1 | Candidate leaves mid-round: auto-complete or confirm? | **Confirm with the interviewer** ("completed" or "left early"); HR can confirm on their behalf. |
| 2 | Who can enter a manual/late exit time? | **Security and HR** (and ADMIN). Security: same day; HR: up to 7 days. |
| 3 | End of day: alert or automatic OUT? | **Automatic alert only.** Never an automatic OUT. |

## 10. Open questions
1. How far back may HR enter a late exit time: is **7 days** right? (Security is limited to the same day.)
2. What time is "end of day" for the alert: **19:00** (assumed)? Does it differ by office or weekday?
3. Should the confirmation reminder repeat after the first one, or stay only on the HR dashboard? (Assumed: one reminder, then dashboard.)

## 11. Review checklist
- [ ] The conditional update prevents a double OUT (concurrency test)
- [ ] Monitoring jobs are cancelled after the commit; and even if a job is not cancelled, it exits safely because it re-checks the status
- [ ] A round interrupted by exit is **never** auto-completed; it is AWAITING_CONFIRMATION until a person answers
- [ ] The manual exit time is validated on the server (entry < exit ≤ now, how far back depends on the role) and requires a reason; both the time entered and the time recorded are stored
- [ ] The end-of-day job is idempotent (one alert per day, by key) and timezone-correct; it never changes visit status
- [ ] History queries are paginated and indexed on (`entryAt`) and (`status`)
- [ ] The CSV export streams rows (no memory spike) and is limited to HR/ADMIN
