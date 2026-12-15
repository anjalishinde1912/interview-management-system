# 07 · Interviewer Follow-up & Time Extension

| Requirement ref | E. Interviewer Follow-up and Time Extension | Owner | _TBD_ | Status | Draft |
|---|---|---|---|---|---|

## 1. Purpose
When an interview round runs past its time, the interviewer confirms whether it is **still ongoing** (and extends it) or **completed**. Each round can be extended **at most twice, up to 1 hour each time**. Interviewers can respond with **one click** from the email (or in the app).

## 2. Scope
**In:**
- the follow-up response screen in the app
- **one-click action links** in email
- "Ongoing → extend" and "Completed" actions
- the hard limit of 2 extensions
- **early adjustments** (made before the time runs out)
- **HR reopening a completed round**
- extension history

**Out:** sending the notifications themselves (features 06 and 10).

## 3. Who uses it
**Any panelist on the round** (the lead is the main contact; the first response wins). HR/ADMIN can also respond, extend and complete **on the interviewer's behalf** (feature 01). Those actions are saved with HR as the actor and `onBehalfOf = interviewer`, and the interviewer gets an in-app notice. **Only HR/ADMIN can reopen** a completed round.

## 4. Business rules

### 4.1 Complete
- **Respond "Completed":** the round's `status = COMPLETED`, `completedAt`, `completedBy`; `FollowUp.response = COMPLETED`. Then:
  - **If there is a next round:** it becomes `IN_PROGRESS` (`startedAt = now`), later rounds shift if needed (feature 04), its panelists get "Candidate is ready for your round", and monitoring starts for it (feature 06).
  - **If it was the last round:** the candidate stays IN until security marks OUT. Security sees "Interviews done — awaiting exit".
- A round can be marked "Completed" at any time, not only after a follow-up (for example, it finishes early).

### 4.2 Extension length
- **Each extension (and each early adjustment) is at most 60 minutes.**
- Quick options: **15 / 30 / 45 / 60 min**. The app also accepts a custom value in 5-minute steps, up to 60.
- So the most a round can be extended by follow-ups is **2 × 1 h = 2 h**.
- `MAX_EXTENSION_MINUTES = 60` is a setting.

### 4.3 Follow-up extensions (these count: max 2)
- An extension made **once the round is overdue** (its expected end has passed, or a follow-up is open for the current expected end) **counts** towards the limit.
- Allowed only if `extensionCount < 2`, the round is `IN_PROGRESS` and the candidate is IN.
- The extension is added to the **current expected end** (see Q1). The new end must be in the future; options that would end in the past are not offered.
- **In one transaction:**
  - lock the round's row (`SELECT … FOR UPDATE`) and re-check the count
  - insert `Extension(kind = FOLLOW_UP, sequence = count + 1, previousEndAt, newEndAt, minutesAdded)`
  - set `expectedEndAt = newEndAt` and increment `extensionCount`
  - set `FollowUp.response = ONGOING`
  - write a `VisitEvent(EXTENDED)`.
- After it commits: restart the monitoring cycle (feature 06) and emit `interview.extended`.
- **No 3rd extension:** the API returns 409 `EXTENSION_LIMIT_REACHED`, and the UI and message buttons show "Maximum extensions reached (2/2)". The database also enforces it: `CHECK (kind = 'EARLY' OR sequence IN (1,2))` + a unique index on (`interviewId`, `sequence`).
- After the 2nd extension expires, the interviewer can only mark "Completed". Overdue reminders continue (feature 06), and HR is copied in.

### 4.4 Early adjustments (do NOT count towards the limit)
- An extension made **before the time runs out** (now < `expectedEndAt` and no open follow-up) is an **early adjustment**. It does **not** count towards the 2-extension limit.
- It is saved as `Extension(kind = EARLY, sequence = null)`, moves `expectedEndAt`, is also at most 60 min, and restarts monitoring.
- **Safeguard (my addition, see Q2):** at most **1 early adjustment per round** (`MAX_EARLY_ADJUSTMENTS = 1`). Without a cap, an interviewer could keep extending just before each deadline and the "max 2" rule would never apply.
- Early adjustments are shown separately in the history and on the dashboard ("Adjusted +30 min · Extensions 1/2").

### 4.5 One-click actions in email (no Teams/Slack; decided in feature 10)
The `OVERDUE_FIRST` and `OVERDUE_SECOND` emails carry buttons: **[Extend 30 min] [Extend 60 min] [Completed]**, plus "More options" which opens the app. Buttons are left out when they are not allowed (for example, no Extend at 2/2).
- Each button is a **signed, single-use link**:
  - It is valid only for that recipient, that follow-up and that expected end time, and expires after **2 h** or as soon as the round's state changes.
  - The link opens a **one-tap confirmation page**: viewing the page (GET) only shows it, and the confirm button (POST) does the action. This stops email security scanners, which open links automatically, from triggering actions.
  - No login is needed for that one action only.
- The confirmation page works well on a phone, since interviewers away from their desk will mostly use their phone.
- Email links and the in-app card call **the same service methods**, so the same rules apply: locks, limits, the 60-min cap, a candidate who is already out.
- An email can't be changed after it is sent, so a link on an older email **shows the current state instead of acting**, for example "Already extended +30 min by Priya at 11:05". The in-app card updates live.

### 4.6 HR reopens a completed round
- **HR/ADMIN** can reopen a round that was marked completed by mistake. A reason is required.
- **Allowed only if:**
  - the candidate is still IN
  - the round was completed by an interviewer or HR (not automatically at exit)
  - **the next round has not started yet** (or this is the last round).
- **Effect:**
  - the round goes back to `IN_PROGRESS`; `completedAt` is cleared (the completion event stays in history); a `VisitEvent(ROUND_REOPENED)` is written
  - the extension count and early adjustments are **kept**
  - `expectedEndAt` is unchanged. If it has already passed, the overdue cycle starts at once. HR can extend at the same moment, under the normal rules.
- Monitoring restarts, the panel is told "Round reopened by HR", and security's view goes from "awaiting exit" back to "in interview".

## 5. API
| Method | Path | Role |
|---|---|---|
| GET | `/follow-ups/pending` (my open follow-ups) | INTERVIEWER (own), HR, ADMIN |
| POST | `/interviews/:id/extend` `{ minutes (≤60), reason? }` (the server decides FOLLOW_UP vs EARLY) | INTERVIEWER (own), HR, ADMIN (on behalf; reason required) |
| POST | `/interviews/:id/complete` | INTERVIEWER (own), HR, ADMIN (on behalf) |
| POST | `/interviews/:id/reopen` `{ reason, extendMinutes? }` | HR, ADMIN |
| GET | `/interviews/:id/extensions` | HR, ADMIN, INTERVIEWER (own) |
| GET / POST | `/a/:signedToken` (email action: confirm page / confirm) | holder of a valid, unused token |

## 6. Screens
- **Follow-up card** (works well on mobile): candidate name, expected end, minutes over, "Extensions 1/2 · Adjusted +30", buttons **[Still ongoing — extend ▾ 15/30/45/60]** **[Interview completed]**. Also shown as a banner in "My interviews".
- **Email** with the same one-click buttons, and an "Open in app" link.
- **Email confirmation page:** "Extend Round 2 for Rahul S. by 30 min → new end 11:45?" with a **[Confirm]** button, then a result page.
- **HR:** a **Reopen round** button on completed rounds (only shown when allowed), with a reason field.

## 7. Edge cases
- Two clicks, two devices or two channels at the same time → the row lock lets only one succeed; the others see the updated state.
- The interviewer extends after security has already marked OUT → 409 "Candidate has already exited".
- The interviewer says "Completed" then wants to extend → only HR can reopen (4.6).
- HR tries to reopen round 1 after round 2 has started → 409 "Next round already started".
- The email link is forwarded to someone else → it still works only for its single action, and is logged with the original recipient. Links expire after 2 h or on any state change.
- An email scanner opens the link → only the confirmation page loads; nothing changes.
- The interviewer never responds → reminders continue (feature 06); HR can respond on their behalf or reassign (feature 03).
- Panelists respond differently at the same moment ("extend" vs "completed") → the first wins; the second sees a message.

## 8. Acceptance criteria
- [ ] Extensions are limited to 60 min each; 61 min returns 400.
- [ ] Extension 1 and 2 (made after the round is overdue) succeed; a 3rd returns 409 `EXTENSION_LIMIT_REACHED`; the UI and cards show 2/2.
- [ ] An extension made before the expected end is saved as EARLY and does **not** change the 0/2 count; a 2nd early adjustment returns 409 (safeguard).
- [ ] Tapping "Extend 30 min" in the email and confirming extends the round; the in-app card updates live.
- [ ] The email link shows a confirmation page; only Confirm acts; a reused or expired link shows "This link has already been used / expired" plus the current state.
- [ ] HR can reopen a completed round while the candidate is IN and the next round hasn't started; it returns to IN_PROGRESS with its counts unchanged.
- [ ] A concurrency test that fires 5 extend requests at once ends with `extensionCount ≤ 2`.

## 9. Decisions
| # | Question | Decision |
|---|---|---|
| 1 | Extension length | **Up to 1 hour each, 2 times** (quick options 15/30/45/60). |
| 2 | Does an early extension count towards the limit? | **No.** Early adjustments don't count (with a safeguard of 1 per round, see Q2). |
| 4 | One-click buttons? | **Yes, in email** (no Teams/Slack, per feature 10). Signed single-use links with a confirmation page. |
| 5 | HR can reopen a completed round? | **Yes**, with a reason, while the candidate is IN and before the next round starts. |

## 10. Open questions
1. *(Unanswered)* Extend from the **current expected end** (assumed) or from **"now"** when the response comes late? Example: expected end 11:00, the interviewer responds at 11:20 and extends 30 min. Is the new end 11:30 or 11:50?
2. **Please confirm the early-adjustment safeguard.** If early adjustments are unlimited, the "max 2 extensions" rule can be bypassed. Is **1 early adjustment per round** OK, or should it be a different number?
3. Is "1 hr" a **maximum** (any amount up to 60 min, as assumed) or a **fixed 1-hour** extension each time?

## 11. Review checklist
- [ ] The limit is enforced in three places: UI, service (inside the locked transaction) and database constraint
- [ ] FOLLOW_UP vs EARLY is decided **on the server** from the current state, never sent by the client
- [ ] The 60-min cap is checked in the DTO and the service
- [ ] Email tokens are signed (HMAC), single-use (stored as a hash, marked used), expire, and are tied to recipient + follow-up + expected end; actions happen only on POST
- [ ] All channels call the same service methods; no rules are duplicated in the integration code
- [ ] Reopen checks: candidate IN, not completed at exit, next round not started; the original completion event is kept
- [ ] Monitoring jobs are restarted only after the transaction commits
- [ ] The error codes (`EXTENSION_LIMIT_REACHED`, `EARLY_ADJUSTMENT_LIMIT_REACHED`, `EXTENSION_TOO_LONG`, `CANDIDATE_ALREADY_OUT`, `INTERVIEW_NOT_IN_PROGRESS`, `NEXT_ROUND_STARTED`, `ACTION_LINK_EXPIRED`) are documented and shown with clear messages
