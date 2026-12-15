# 02 · Candidates

| Requirement ref | A. Candidate Management | Owner | _TBD_ | Status | Built |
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
- **Visit date and time on the form (added ahead of 04):** the form has optional date, time and duration fields (office time zone). Saving creates an `EXPECTED` `Visit` with round 1 (title "Interview", no panelists yet), or moves the candidate's expected visit if it has only that one round and it has not started. The 04 rules apply: the start must be in the future, one visit per candidate per day, duration within the `interviews.roundDurationMinutes` setting (15–240). Each change writes a `VisitEvent` (`VISIT_SCHEDULED` / `VISIT_RESCHEDULED`). Feature 04 adds panelists, more rounds and cancelling on top of this.
- Archiving hides a candidate from lists but keeps their history (F: "historical records").

## 6. API
| Method | Path | Role |
|---|---|---|
| GET | `/candidates?search=&status=&date=` | HR, ADMIN, INTERVIEWER (own) |
| GET | `/candidates/:id` (with interviews & visits) | HR, ADMIN, INTERVIEWER (own) |
| POST | `/candidates` | HR, ADMIN |
| PATCH | `/candidates/:id` | HR, ADMIN |
| POST | `/candidates/:id/files` (multipart: `kind` = resume or photo, `file`) | HR, ADMIN |
| GET | `/candidates/:id/files/:kind` (streamed after the profile access check) | HR, ADMIN, INTERVIEWER (own) |
| GET | `/candidates/duplicates?phone=&email=&excludeId=` (warn-only check for the form) | HR, ADMIN |
| GET | `/candidates/id-proof-types` (the accepted-types setting) | HR, ADMIN, SECURITY |
| POST | `/candidates/:id/archive` | HR, ADMIN |

## 7. Screens
Candidate list (search, status filter) · Candidate form · Candidate profile (details, files, interview + visit timeline).

## 8. Edge cases
- The same person comes for two interviews on different days → one candidate, two interviews, two visits.
- Editing a candidate while they are IN → allowed; the security view refreshes.
- Resume upload fails → the candidate is still saved, and the upload can be retried.

## 9. Acceptance criteria
- [x] HR can create a candidate with only the required fields.
- [x] Searching by part of a name or the last 4 digits of the phone finds the candidate.
- [x] An interviewer cannot open a candidate who is not assigned to them (403).
- [x] The profile shows each visit with entry and exit times.

- [x] The ID type dropdown offers only the government ID types; an ID number longer than 4 characters is rejected by the API.

## 10. Decisions
| # | Question | Decision |
|---|---|---|
| 1 | Applicant-tracking-system sync or manual entry? | **Manual entry only** by HR. No sync, no CSV upload. |
| 2 | Accepted ID proof | **Government-issued ID:** Aadhaar, PAN, Passport, Driving Licence, Voter ID. Security must record one at entry (feature 05). Only type + last 4 stored. |
| 3 | File upload: pre-signed upload URL or through the API? | **Through the API** (multipart). The bytes are type-checked before storage, which a direct-to-bucket upload can't do. Downloads go through the API's access check; a cloud `FileStorage` adapter would answer with a short-lived pre-signed URL redirect. |
| 4 | What does an INTERVIEWER see? | Read-only: name, position, photo, resume, notes and visits. Phone **masked** to the last 4 digits; email and ID proof hidden. |
| 5 | Which visit does the list show? | The visit on the `date` filter if given, otherwise the latest. The `status` filter applies to that visit; `NONE` = no visit. |
| 6 | Archiving | Refused (409) while a visit is EXPECTED or IN. Archived candidates are read-only and listed under `?archived=true`. No un-archive in v1. |
| 7 | Audit for candidate changes | `AuditLog` rows (`CANDIDATE_CREATED/UPDATED/ARCHIVED/FILE_UPLOADED`) with **field names only**, never values. Not `VisitEvent`, because these changes aren't tied to a visit. |

## 11. Open questions
1. How long do we keep candidate personal data before anonymising it (data-retention policy)? *Suggestion:* keep visit records (times, interviewer) permanently, but remove the name, phone, email, photo and resume **12 months** after the last visit, unless the candidate was hired. Needs sign-off from HR or legal.
2. Is a Passport or Driving Licence enough on its own, or are only Aadhaar and PAN accepted? (Assumed: any type in the list.)

## 12. Review checklist
- [x] Resume/photo files are private (streamed by the API after an access check, `Cache-Control: private, no-store`; a cloud adapter would redirect to a short-lived pre-signed URL); the API checks the real file type from its bytes and the size
- [x] No full ID number anywhere: database, logs or API responses
- [x] No upload of ID card images is possible anywhere (the photo field is for the candidate's face only)
- [x] `idProofType` is an enum checked by both the DTO and the database
- [x] Search is indexed (trigram index on name, plain index on phone)
- [x] List endpoints are paginated
