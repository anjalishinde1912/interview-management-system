# 02 · Candidates

| Requirement ref | A. Candidate Management | Owner | _TBD_ | Status | Draft |
|---|---|---|---|---|---|

## 1. Purpose
Keep the details of candidates coming for interviews, and show each candidate's visit status.

## 2. Scope
**In:** **manual entry by HR** (create / edit / view / search candidates), attach a resume and photo, show visit status and visit history on the candidate profile.
**Out:** syncing with an applicant-tracking system, CSV / bulk upload, candidate self check-in, deleting candidates (we archive instead).

## 3. Who uses it
HR/ADMIN: full access. INTERVIEWER: read-only, only candidates assigned to them. SECURITY: limited view (name, photo, masked phone, last 4 digits of ID proof) through the Entry feature, not this screen.

## 4. Data
`Candidate`: `fullName`*, `phone`*, `email`, `positionApplied`*, `idProofType`, `idProofLast4`, `photoUrl`, `resumeUrl`, `notes`, `isArchived`. (* = required)

`idProofType` (government-issued photo ID only): `AADHAAR`, `PAN`, `PASSPORT`, `DRIVING_LICENCE`, `VOTER_ID`. The list is a setting, so types can be added later.

## 5. Business rules
- **Candidates are entered manually by HR**, one at a time, through the candidate form, or created by HR when **approving a walk-in request** raised by security (feature 05). The form is filled in from the request, and HR links to an existing candidate if the phone matches.
- Phone is required, normalised to E.164 format, and searchable. Show a duplicate warning when the phone or email already exists (don't block, because a candidate may come back for another role).
- **ID proof must be a government-issued ID** from the list above. HR may fill it in when creating the candidate (optional); security **must** record it at entry if it is missing (feature 05).
- Store only the **type + last 4 characters** of the ID number, never the full number, and **never a scan or photo of the ID card**.
  - Aadhaar: Indian law (the Aadhaar Act and UIDAI rules) does not let organizations like us store full Aadhaar numbers, so storing only the last 4 digits keeps us compliant.
  - Light format check on the last 4 entered: Aadhaar = 4 digits; PAN = last 4 characters of the `ABCDE1234F` pattern (3 digits + 1 letter).
- The visit status shown here is read from the candidate's latest `Visit` and is not stored on `Candidate`.
- Archiving hides a candidate from lists but keeps their history (F: "historical records").

## 6. API
| Method | Path | Role |
|---|---|---|
| GET | `/candidates?search=&status=&date=` | HR, ADMIN, INTERVIEWER (own) |
| GET | `/candidates/:id` (with interviews & visits) | HR, ADMIN, INTERVIEWER (own) |
| POST | `/candidates` | HR, ADMIN |
| PATCH | `/candidates/:id` | HR, ADMIN |
| POST | `/candidates/:id/files` (resume, photo; pre-signed upload URL) | HR, ADMIN |
| POST | `/candidates/:id/archive` | HR, ADMIN |

## 7. Screens
Candidate list (search, status filter) · Candidate form · Candidate profile (details, files, interview + visit timeline).

## 8. Edge cases
- The same person comes for two interviews on different days → one candidate, two interviews, two visits.
- Editing a candidate while they are IN → allowed; the security view refreshes.
- Resume upload fails → the candidate is still saved, and the upload can be retried.

## 9. Acceptance criteria
- [ ] HR can create a candidate with only the required fields.
- [ ] Searching by part of a name or the last 4 digits of the phone finds the candidate.
- [ ] An interviewer cannot open a candidate who is not assigned to them (403).
- [ ] The profile shows each visit with entry and exit times.

- [ ] The ID type dropdown offers only the government ID types; an ID number longer than 4 characters is rejected by the API.

## 10. Decisions
| # | Question | Decision |
|---|---|---|
| 1 | Applicant-tracking-system sync or manual entry? | **Manual entry only** by HR. No sync, no CSV upload. |
| 2 | Accepted ID proof | **Government-issued ID:** Aadhaar, PAN, Passport, Driving Licence, Voter ID. Security must record one at entry (feature 05). Only type + last 4 stored. |

## 11. Open questions
1. How long do we keep candidate personal data before anonymising it (data-retention policy)? *Suggestion:* keep visit records (times, interviewer) permanently, but remove the name, phone, email, photo and resume **12 months** after the last visit, unless the candidate was hired. Needs sign-off from HR or legal.
2. Is a Passport or Driving Licence enough on its own, or are only Aadhaar and PAN accepted? (Assumed: any type in the list.)

## 12. Review checklist
- [ ] Resume/photo files are private (pre-signed URLs with a short expiry); the API checks the file type and size
- [ ] No full ID number anywhere: database, logs or API responses
- [ ] No upload of ID card images is possible anywhere (the photo field is for the candidate's face only)
- [ ] `idProofType` is an enum checked by both the DTO and the database
- [ ] Search is indexed (trigram index on name, plain index on phone)
- [ ] List endpoints are paginated
