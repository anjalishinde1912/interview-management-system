# 03 · Interviewers

| Requirement ref | B. "Maintain interviewer information" | Owner | _TBD_ | Status | Draft |
|---|---|---|---|---|---|

## 1. Purpose
Keep a list of the staff who conduct interviews, so they can be assigned to interview rounds (alone or as a panel) and follow-ups reach the right people.

## 2. Scope
**In:** interviewer profiles linked to an SSO `User`, contact details for notifications (email), active/inactive status, list of the interviewer's interviews, **HR reassigning an interviewer** (including during an interview).
**Out:** availability calendar, slot booking and conflict checks. **HR confirms availability verbally** with interviewers before scheduling.

## 3. Who uses it
HR/ADMIN: manage. INTERVIEWER: view and edit their own contact preferences. SECURITY: sees the interviewer's name and extension number only.

## 4. Data
`Interviewer`: `userId` (unique), `department`, `designation`, `deskLocation`, `phoneExtension`, `isActive`. (Email comes from `User`; notifications are in-app + email only, see feature 10.)

An interviewer is linked to interview rounds through `InterviewPanelist` (`interviewId`, `interviewerId`, `isLead`). One round can have **one or more** interviewers. See [04-interviews](04-interviews.md).

## 5. Business rules
- An interviewer must be an existing `User` (they need to log in to respond to follow-ups). Adding someone as an interviewer gives them the INTERVIEWER role (see feature 01, open question 2).
- **No availability check in the system.** HR agrees times with interviewers verbally. The system only checks that a candidate's own rounds don't overlap (feature 04).
- An inactive interviewer cannot be assigned to new rounds. Their existing future rounds are listed for HR to reassign.
- Deactivating an interviewer who is on a round in progress is blocked until that round is completed or they are reassigned.
- **Backup contact = HR.** If the interviewers do not respond to the overdue follow-up, the second reminder goes to HR (feature 06). HR can then:
  - respond, extend or complete on the interviewers' behalf (feature 07), or
  - **check another interviewer's availability (verbally) and reassign** the round to them. The new interviewer is notified and becomes the follow-up contact; the change is logged.

## 6. API
| Method | Path | Role |
|---|---|---|
| GET | `/interviewers?search=&active=` | HR, ADMIN (SECURITY: names only) |
| GET | `/interviewers/:id` (with today's and upcoming rounds) | HR, ADMIN, self |
| POST | `/interviewers` (from an existing user) | HR, ADMIN |
| PATCH | `/interviewers/:id` | HR, ADMIN, self (contact fields only) |
| POST | `/interviewers/:id/deactivate` | HR, ADMIN |
| PUT | `/interviews/:id/panelists` `{ interviewerIds[], leadId, reason }` (reassign, also while in progress) | HR, ADMIN |

## 7. Screens
Interviewer list · Add interviewer (pick a user) · Interviewer detail (today's and upcoming rounds) · "My profile" for interviewers · **Reassign interviewer** dialog (opened from the follow-up / needs-attention list).

## 8. Edge cases
- An interviewer leaves the company (SSO account disabled) → flag their future rounds for reassignment.
- HR reassigns a round while it is overdue → the follow-up moves to the new interviewer; the extension count stays the same (the limit of 2 is per round, not per interviewer).
- The lead interviewer is removed from a panel → HR must pick a new lead.

## 9. Acceptance criteria
- [ ] HR can turn an existing user into an interviewer.
- [ ] An inactive interviewer does not appear in the "assign interviewer" dropdown.
- [ ] Deactivating an interviewer on an in-progress round returns 409 with a clear message.
- [ ] HR can reassign an in-progress round; the new interviewer gets a notification and sees the follow-up.
- [ ] Reassigning does not reset the extension count.

## 10. Decisions
| # | Question | Decision |
|---|---|---|
| 1 | Availability / conflict checks? | **No.** HR checks availability verbally. |
| 2 | Panels with more than one interviewer? | **Yes.** A candidate can have several interviewers; their time slots are planned not to overlap. See the round and panel model in feature 04. |
| 3 | Backup contact if the interviewer doesn't respond? | **HR.** HR can act on the interviewer's behalf or reassign to another available interviewer. |

## 11. Review checklist
- [ ] `Interviewer.userId` is unique; there is no second copy of the name/email (read from `User`)
- [ ] The deactivation check runs inside a transaction
- [ ] Self-edit can change only the allowed fields
- [ ] Reassignment is one transaction, writes a `VisitEvent(INTERVIEWER_REASSIGNED)` with the reason, and moves any pending notifications to the new interviewer
