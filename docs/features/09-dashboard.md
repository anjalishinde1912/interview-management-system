# 09 · Dashboard & Monthly Report

| Requirement ref | Section 3. Dashboard Requirements | Owner | _TBD_ | Status | Draft |
|---|---|---|---|---|---|

## 1. Purpose
One live screen that shows the day's interview visits and makes **pending actions** and **candidates who need attention** easy to see. For HR, a **past-date view with overdue history** and a **monthly report** with trends.

## 2. Scope
**In:**
- count tiles, the "Needs attention" list, drill-down lists, live updates, role-based views
- **visit outcomes** (completed vs visited but not completed)
- a **past-date view with overdue history**
- a **monthly report** (v1)

**Out:** wall-mounted TV mode (security uses the normal desk view); weekly trends; custom report builder.

## 3. Visit outcome (new)
Each visit gets an outcome once it is finished:

| Outcome | Meaning | Rule |
|---|---|---|
| **COMPLETED** | Candidate came and the interview was **conducted successfully** | Visit OUT and **every** round `COMPLETED` |
| **VISITED_NOT_COMPLETED** | Candidate **came, but the interview was not fully conducted** | Visit OUT and at least one round `ENDED_EARLY` or `NOT_HELD` |
| **PENDING_CONFIRMATION** | Candidate has left; an interviewer hasn't confirmed a round yet | Visit OUT and any round `AWAITING_CONFIRMATION` (feature 08) |
| **NO_SHOW** | Candidate never came | Visit `NO_SHOW` |
| **CANCELLED** | Visit cancelled by HR | Visit `CANCELLED` |

`Visit.outcome` is stored, and is recalculated whenever a visit or round changes status (Mark OUT, round confirmation, undo).

## 4. Tiles (live day view)

| Tile | Definition (selected date, office time zone) | Click opens |
|---|---|---|
| Total scheduled | visits on that date, excluding CANCELLED | Schedule list |
| Upcoming | `EXPECTED` and first round starts in the next N hours | Expected list |
| Currently inside | visits with `status = IN` | Inside list |
| **Overdue — still inside** 🔴 | IN and the active round's `now > expectedEndAt` | Needs-attention list |
| **Needs interviewer follow-up** 🟠 | open `FollowUp` with no response, or round `AWAITING_CONFIRMATION` | Follow-up list |
| Extended interviews | rounds with `extensionCount ≥ 1` (early adjustments shown as a badge) | List with 1/2, 2/2 badges |
| Exited | visits with `exitAt` on that date | History |
| **Completed interviews** ✅ | outcome = `COMPLETED` | History (filtered) |
| **Visited — not completed** | outcome = `VISITED_NOT_COMPLETED` (pending confirmations shown as a small "+N pending" note) | History (filtered), with the reason for each round |

"Overdue" and "Needs follow-up" have **different colours** and appear first. When they are above zero, they are the main thing the user sees.

Counting rule: visit tiles count **visits (candidates)**. Round-level items (overdue, follow-up, extensions) show the round.

## 5. "Needs attention" list
One sorted list below the tiles, highest priority first:
0. **Still IN from an earlier day** (end-of-day alert not resolved)
1. Overdue, 2nd reminder sent, no interviewer response
2. Overdue, 1st notification sent
3. All rounds completed, but candidate still IN for more than 10 min ("awaiting exit")
4. Extensions used 2/2 and close to the expected end
5. **Walk-in requests waiting for HR** (HR and security only), oldest first
6. Expected candidates more than 30 min late (likely no-show)
7. Visits closed with the visitor card not returned (HR only, today)
8. **Rounds awaiting interviewer confirmation** after the candidate left mid-round (HR + that interviewer)

Each row: candidate, current round ("2 of 3") and its interviewers, entry time, expected end, minutes overdue, extension count, follow-up state, and **one action button that depends on the role** (Security: *Mark OUT*; Interviewer: *Respond*; HR: *Respond for them / Reassign interviewer*).

## 6. Past-date view with overdue history (HR/ADMIN)
- Choosing a past date shows the day **as it finished**:
  - "Currently inside" becomes "Still IN at end of day"
  - "Upcoming" is hidden
  - "Overdue — still inside" becomes **"Were overdue"**: rounds that went past their expected end at any point that day.
- Each round stores **`wasOverdue`** and **`maxOverdueMinutes`**, kept up to date by monitoring (feature 06) and finalised when the round ends. This makes history queries fast.
- The "Were overdue" drill-down shows an **overdue timeline** for each round:
  - planned end
  - when the 1st and 2nd notifications were sent
  - who responded and how (including on whose behalf)
  - extensions and early adjustments
  - actual end, and how many minutes over.
- There are no live updates on past dates.

## 7. Monthly report (HR/ADMIN, v1)
A separate **Reports › Monthly** page. Pick a month; the **last 12 months** are shown as trends. CSV export is available.

**Visit figures (for the month):**
- Scheduled, Visited, **Completed interviews**, **Visited — not completed**, No-shows, Cancelled, Walk-ins (approved / rejected)
- Completion rate = Completed ÷ Visited
- Average lateness on arrival
- Average time inside (exit − entry)
- **Average overstay** (exit − last round's planned end, counting only visits that went over)
- Visitor cards not returned

**Round and interviewer figures:**
- Rounds held; **% rounds overdue**; average minutes over
- Extensions used (1/2 and 2/2 counts); early adjustments; rounds reopened by HR
- Average follow-up response time; % of responses made by HR on the interviewer's behalf
- **Per-interviewer table**: rounds conducted, **overrun rate** (% overdue), average minutes over, extensions used, average response time, sortable

**Charts:**
- Monthly trend lines for completion rate, % overdue and average overstay
- A stacked bar of outcomes per month
- (Build them following the `dataviz` guidance.)

**Data:** figures for a closed month are calculated once by a nightly job into a `MonthlyStats` table, so the report loads instantly. The current month is calculated live.

## 8. Role views
- **SECURITY:** today only: inside / overdue / upcoming / awaiting-exit / walk-ins. No personal details beyond the masked fields. No reports.
- **INTERVIEWER:** only their own rounds; their pending follow-ups and confirmations at the top.
- **HR/ADMIN:** everything, plus the past-date view and the monthly report.

## 9. API
| Method | Path | Role |
|---|---|---|
| GET | `/dashboard/summary?date=` (all tile counts) | all (results scoped by role; past dates HR/ADMIN) |
| GET | `/dashboard/attention` (needs-attention list) | all (results scoped by role) |
| GET | `/dashboard/list/:tile?date=&page=` (drill-down) | all (results scoped by role) |
| GET | `/dashboard/overdue-history?date=` (rounds that were overdue, with timeline) | HR, ADMIN |
| GET | `/reports/monthly?month=YYYY-MM` | HR, ADMIN |
| GET | `/reports/monthly/trend?months=12` | HR, ADMIN |
| GET | `/reports/monthly/interviewers?month=YYYY-MM` | HR, ADMIN |
| GET | `/reports/monthly/export?month=YYYY-MM` (CSV) | HR, ADMIN |

**Live updates:** the client listens to `visit.updated`, `interview.extended`, `interview.overdue`, `followup.*` and re-fetches the summary (debounced 500 ms). A client-side timer re-checks overdue status every 30 s, so the tiles change at the expected end time even without a server event.

## 10. Edge cases
- The page is open for hours → re-fetch everything when the Socket.IO connection reconnects; show a "Live" / "Reconnecting…" indicator.
- Tile counts must match the drill-down list exactly → both use the **same query functions**.
- A round confirmation comes in days later (PENDING_CONFIRMATION → COMPLETED) → that day's outcome counts and the month's stats update. Closed months are recalculated when an old record changes.
- An interviewer is reassigned mid-round → for the per-interviewer table, the round counts for the interviewer who **finished** it; the overdue minutes count for whoever was assigned when it went overdue.
- Midnight and time zone: months and days are counted in the office time zone, not UTC.

## 11. Acceptance criteria
- [ ] All 9 tiles show and match their drill-down lists.
- [ ] A visit with all rounds completed counts as **Completed interviews**; a visit where the candidate left early or a round was not held counts as **Visited — not completed**.
- [ ] When a candidate becomes overdue, the tile and list update within 30 s without a refresh.
- [ ] Mark IN, Mark OUT and extend actions done elsewhere show on an open dashboard within 2 s.
- [ ] Choosing yesterday shows "Were overdue", with the full timeline for each overdue round.
- [ ] The monthly report shows the figures above for a chosen month and 12-month trends, and the CSV matches the screen.
- [ ] An interviewer sees only their own data; security sees no resume or notes and no reports.
- [ ] The summary endpoint responds in < 300 ms with 500 visits on that day; the monthly report for a closed month in < 500 ms.

## 12. Decisions
| # | Question | Decision |
|---|---|---|
| 1 | What does "Completed" mean? | **Completed = interview conducted successfully. Visited = candidate came but the interview was not completed.** Shown as separate tiles. |
| 2 | Trends in v1? | **Yes, monthly** (12-month trend + per-interviewer table). |
| 3 | Overdue history on past dates? | **Yes.** "Were overdue" with a full timeline. |
| 4 | Wall-mounted TV mode? | **No.** |

## 13. Open questions
1. You wrote "likewise" after the two outcomes. Are other outcome categories needed, for example "Rescheduled" or "Candidate withdrew", or are the five in section 3 enough?
2. Should interviewers see their **own** monthly figures (overrun rate, response time), or are these for HR/ADMIN only (assumed)?
3. Monthly report: is a CSV export enough, or is a PDF version also needed for management?

## 14. Review checklist
- [ ] One shared query function for each tile; the count and list query cannot drift apart
- [ ] `Visit.outcome` is recalculated in the same transaction as every change that affects it
- [ ] `wasOverdue` / `maxOverdueMinutes` are kept up to date by monitoring and cannot go down
- [ ] The monthly job is idempotent; it recalculates a closed month when older data changes
- [ ] Role scoping is applied in the query, not filtered afterwards in memory
- [ ] Indexes support the tile and report queries (check with `EXPLAIN` on realistic data)
- [ ] Socket events are debounced; no request storms when 20 events arrive together
- [ ] Charts follow the `dataviz` guidance; colour is not the only signal (icons and text labels too); passes basic accessibility contrast checks
