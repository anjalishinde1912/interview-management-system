# 05 · Candidate Entry (Mark IN)

| Requirement ref | C. Candidate Entry Management | Owner | _TBD_ | Status | Draft |
|---|---|---|---|---|---|

## 1. Purpose
Security sees who is expected today, confirms the person's identity, marks them IN and gives them a printed visitor card. The system records the actual entry time. Candidates who arrive without a schedule can be sent to HR to be scheduled on the spot.

## 2. Scope
**In:**
- today's expected-candidates list, search, identity-check panel
- mark IN and record the entry time
- tell the panel (and HR, if late) that the candidate has arrived
- **printed visitor card** with a QR code
- **walk-in requests** to HR
- **undo mark IN** by security
- live status updates

**Out:** visitor self check-in kiosk, card printers that need special drivers (we print from the browser).

## 3. Who uses it
SECURITY (main user), HR, ADMIN. HR also handles walk-in requests.

## 4. Business rules

### 4.1 Expected list & identity check
- The expected list shows visits with status `EXPECTED` for **today** (office time zone), sorted by the first round's start.
- Security can search by name, phone (any part) or last 4 digits of the ID proof.
- The identity panel shows: photo (if any), full name, masked phone, ID type and last 4 digits, position, today's rounds (time + interviewer names). **No** resume or notes.
- **A government ID check is required before Mark IN.** Security looks at the physical ID (Aadhaar, PAN, Passport, Driving Licence or Voter ID) and either:
  - confirms it matches the type and last 4 already on file, or
  - if none is on file, selects the type and types in the last 4 characters. These are saved on the candidate.
  - If the last 4 don't match the record, Mark IN is blocked and security is told to contact HR.
  - Security never types or photographs the full ID number.

### 4.2 Mark IN
- Allowed only when the visit is `EXPECTED` and the visit date is today.
- **In one transaction:**
  - the visit: `status = IN`, `entryAt = server now`, `markedInBy = user`
  - round 1: `status = IN_PROGRESS`, `startedAt = now`
  - a `visitorCardNo` is assigned (next number for the day, e.g. `V-20261215-014`)
  - a `VisitEvent(MARKED_IN)` is written.
- **After it commits:**
  - schedule monitoring for round 1 (feature 06)
  - notify all round 1 panelists (feature 10)
  - open the visitor card for printing
  - emit `visit.updated`.

### 4.3 Late arrival: the schedule stays the same, and the team is told
- **The schedule does not change when the candidate is late.** Round 1 keeps its `expectedEndAt`, and later rounds keep their times. (Later rounds still shift automatically if a round **overruns**; see feature 04.)
- Lateness = `entryAt − round1.scheduledStartAt`. Anything over `LATE_THRESHOLD_MINUTES` (default 5) counts as late.
- If the candidate is late, the arrival message to **round 1 panelists and HR** says so: "Candidate arrived 20 min late. Schedule unchanged; round 1 is expected to end at 11:30." The panel can then mark the round completed on time, or extend it if needed (feature 07).
- Lateness is stored for reports.

### 4.4 Visitor card
- Printed straight after Mark IN, from the browser (print layout sized for a standard ID card, CR80 / 85.6 × 54 mm). Any office printer or card printer works.
- **The card shows:** "VISITOR · INTERVIEW", the candidate's full name, photo (if any), visitor card number, date, host (round 1 lead interviewer), "Valid today only", and a **QR code**.
- **The QR code contains only an unguessable visit token** (no name, phone or ID). Scanning it at the exit opens that visit's Mark OUT screen (feature 08).
- Security can **reprint** a card (for example, if the printer jams). A reprint gets the same number and is logged.
- **The card is collected at exit**, which is recorded in feature 08.

### 4.5 Walk-in candidates
For a candidate who is **not on today's list**:
1. **Security creates a walk-in request:** full name, phone, government ID type + last 4, and who they are here to see or which position (free text). Optional photo.
2. **HR is notified right away** (in-app banner + email). The request shows on the HR dashboard under "Walk-ins waiting".
3. **HR responds:**
   - **Approve & schedule:** HR links the request to an existing candidate (matched by phone) or creates a new one, then schedules the visit (rounds and panel, feature 04). The form is filled in from the request. The visit appears in security's expected list and security is notified "Walk-in approved — ready to mark IN".
   - **Reject** with a reason (for example, "no interview planned, please reschedule"). Security is notified and sees the reason.
4. Security then marks IN as usual (ID check, visitor card).
- The candidate is **not** IN while the request is pending. They wait at reception.
- A request that HR hasn't answered within `WALK_IN_REMINDER_MINUTES` (default 10) sends HR a reminder.

### 4.6 Undo mark IN (security)
- **SECURITY** (and HR/ADMIN) can undo a Mark IN, for example if the wrong person was marked IN.
- Allowed **within `UNDO_WINDOW_MINUTES` (default 10) of the Mark IN**, and only while nothing has happened since: round 1 has not been completed or extended, and the candidate is not OUT.
- A reason is required.
- **In one transaction:**
  - the visit goes back to `EXPECTED`; `entryAt` and `visitorCardNo` are cleared (the card number is marked `VOID`)
  - round 1 goes back to `SCHEDULED`
  - a `VisitEvent(MARK_IN_UNDONE)` is written with the reason. The original Mark IN event stays in the history.
- **After it commits:** cancel the monitoring jobs and tell the round 1 panelists "Arrival cancelled".
- After the undo window, only HR/ADMIN can correct the record.

## 5. API
| Method | Path | Role |
|---|---|---|
| GET | `/entry/expected?date=today&search=` | SECURITY, HR, ADMIN |
| GET | `/entry/visits/:visitId` (identity panel) | SECURITY, HR, ADMIN |
| POST | `/entry/visits/:visitId/mark-in` body: `idProofType`*, `idProofLast4`*, `idVerified: true`*, `remarks?` | SECURITY, HR, ADMIN |
| POST | `/entry/visits/:visitId/undo-mark-in` `{ reason }` | SECURITY (within window), HR, ADMIN |
| GET | `/entry/visits/:visitId/visitor-card` (print data) · POST `…/visitor-card/reprint` | SECURITY, HR, ADMIN |
| POST | `/walk-ins` `{ fullName, phone, idProofType, idProofLast4, purpose, photo? }` | SECURITY, HR, ADMIN |
| GET | `/walk-ins?status=PENDING` | SECURITY (own requests), HR, ADMIN |
| POST | `/walk-ins/:id/approve` `{ candidateId?, visit: {...} }` · `/walk-ins/:id/reject` `{ reason }` | HR, ADMIN |

New data: `Visit.visitorCardNo`, `Visit.lateByMinutes`, `Visit.qrToken` (random, unique) · `WalkInRequest` (`id, fullName, phone, idProofType, idProofLast4, purpose, photoUrl?, status PENDING|APPROVED|REJECTED, requestedBy, decidedBy?, decidedAt?, reason?, visitId?`).

## 6. Screens
**Security desk view** (tablet / desk monitor):
- Large search box and "Expected today" cards. A "Late" badge appears when the first round's start time has passed.
- "Currently inside" tab.
- Identity panel and a big **Mark IN** button with a confirm step.
- **Print visitor card** opens automatically after Mark IN, with a reprint button.
- **Undo** button on the candidate card for 10 minutes after Mark IN.
- **"Not on the list? Create walk-in request"** button, and a "My walk-in requests" strip showing pending, approved and rejected.

**HR:** "Walk-ins waiting" panel, then Approve (opens the schedule-visit form, pre-filled) or Reject.

## 7. Edge cases
- Two guards press Mark IN at the same time → the second gets 409 "Already marked IN at 10:42 by X" (conditional update `WHERE status = 'EXPECTED'`).
- The candidate arrives on the wrong day → not in today's list; the search shows "scheduled for <date>"; security can create a walk-in request if HR agrees to see them today.
- A walk-in's phone number matches an existing candidate → HR sees the match and links to it instead of creating a duplicate.
- A walk-in request is rejected after the candidate has already left → it is closed without further action.
- Security tries to undo after 10 min, or after round 1 was extended → 403 or 409 with "Contact HR to correct".
- The printer fails → Mark IN is still saved; reprint from the candidate card.
- Network drop on the tablet → the button shows an error and can be retried safely (retrying does not create a second entry).

## 8. Acceptance criteria
- [ ] Security sees only today's expected candidates by default.
- [ ] Marking IN records the server time, changes the status to IN, and the dashboard updates within 2 s with no refresh.
- [ ] Every round 1 panelist gets an "arrived" notification, and round 1 becomes IN_PROGRESS.
- [ ] A candidate 20 min late → `expectedEndAt` is unchanged, and panelists and HR get "arrived 20 min late, schedule unchanged".
- [ ] After Mark IN, a visitor card with name, card number, host, date and QR code is ready to print; scanning the QR opens that visit.
- [ ] The QR code contains no personal data.
- [ ] Security can create a walk-in request; HR is notified; on approval the visit appears in the expected list; on rejection security sees the reason.
- [ ] Security can undo Mark IN within 10 min with a reason; the visit returns to EXPECTED and the panel is told. After 10 min, security's undo returns 403.
- [ ] Marking IN a visit that is already IN returns 409; the data does not change.
- [ ] Mark IN without a government ID type and last 4 returns 400; an ID mismatch is blocked.
- [ ] The security view never shows the resume, notes or the full phone number.

## 9. Decisions
| # | Question | Decision |
|---|---|---|
| 1 | Late arrival: move the end time? | **No. The schedule stays the same; the panel and HR are told.** |
| 2 | Visitor badge / QR? | **Yes, a printed visitor card** with a QR code, collected at exit. |
| 3 | Walk-ins? | **Yes.** Security raises a request; HR approves and schedules, or rejects. |
| 4 | Undo mark IN? | **Yes, by security** (also HR/ADMIN), within a short window with a reason. |

## 10. Open questions
1. Undo window for security: is **10 minutes** right?
2. Visitor card: **printed fresh for each visit** (assumed), or reusable pre-numbered plastic cards that security hands out and records?
3. Should the team also be told **before** the candidate arrives when they are running late (e.g. at start + 10 min, "Candidate not yet arrived")?

## 11. Review checklist
- [ ] The conditional update prevents a double IN (concurrency test included)
- [ ] The entry time comes from the server clock, never the client
- [ ] Monitoring jobs are scheduled (and, on undo, cancelled) only **after** the transaction commits
- [ ] The QR token is random (≥ 128 bits), unique, not the visit ID, and only works for logged-in security/HR
- [ ] Card numbers are unique per day, even under concurrent Mark IN (database sequence or unique index)
- [ ] Undo is checked on the server (time window + nothing has happened since + role); the original event is never deleted
- [ ] Walk-in approval creates the candidate and visit in one transaction and links them to the request
- [ ] The response contains only the masked identity fields
- [ ] The tablet layout works at 768px width, with large tap targets; the print layout has been tested on a real printer
