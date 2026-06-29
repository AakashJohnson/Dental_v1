# Deliverable 02 — Functional Requirement Specification (FRS)

**Convention:** `FR-<MODULE>-<n>`. Priority: **M** (must) / **S** (should) / **C** (could). Trace = source document / requirement.

Modules: A. Identity & Access · B. Application Intake · C. Document Management · D. Workflow Engine · E. Scrutiny · F. Inspection Scheduling · G. DantaDrishti AI Inspection · H. Compliance Rule Engine · I. Review & Decision (Assessor/EC/Govt) · J. Deficiency & Compliance-Verification · K. Document Generation & e-Sign · L. Fees & Payments · M. Notifications · N. Audit · O. Reporting & Dashboards · P. Master-Data Administration.

---

## A. Identity & Access Management

V
| ID | Requirement | Pri | Trace |
|---|---|---|---|
| FR-IAM-1 | Support all roles in Del. 04 with RBAC; a user may hold multiple roles scoped by institution/region. | M | A2 |
| FR-IAM-2 | Institution self-registration with verification (Society/Trust/University/Govt) and KYC of authorised signatory (Principal/Dean). | M | Reg. 6 |
| FR-IAM-3 | Consultant accounts may act for one or many institutions under explicit delegation. | S | A2 |
| FR-IAM-4 | Assessor & Observer accounts carry **specialty, region, and conflict-of-interest** attributes for assignment. | M | Minutes (assessor specialties) |
| FR-IAM-5 | MFA for all officer/EC/Govt/admin roles; session & device controls. | M | NFR security |
| FR-IAM-6 | Super Admin can configure roles/permissions; System Administrator manages environment/integrations. | M | A2 |

## B. Application Intake

| ID       | Requirement                                                                                                                                                                | Pri | Trace                 |
| -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --- | --------------------- |
| FR-APP-1 | Provide digital **Form 1** (new college), **Form 2** (new/higher course), **Form 3** (increase capacity) with all Parts/sections from Regulation.                          | M   | Reg. 4, Forms 1–3     |
| FR-APP-2 | Capture mandatory annexures: Essentiality Certificate (Form 4), University Affiliation (Form 5), land documents, hospital/medical-college MOU, financials, project report. | M   | Reg. 6(2); Forms 4–5  |
| FR-APP-3 | **Completeness validation** before submission; block & itemise missing items ("incomplete applications will be returned").                                                 | M   | Reg. 7(2)/14(2)/20(2) |
| FR-APP-4 | Workflow-type selection or derivation (new/increase/renewal/recognition/pre-PG/periodic) + intake capacity + course + specialty.                                           | M   | Q8                    |
| FR-APP-5 | Enforce **application window dates** by workflow & course; lock submission outside window unless admin-relaxed (with reason).                                              | M   | Schedule              |
| FR-APP-6 | Compute & attach **fee** per schedule; government colleges exempt.                                                                                                         | M   | Fee letters           |
| FR-APP-7 | Pre-fill from institution master & prior cases (for renewal/periodic, carry forward last approved profile).                                                                | S   | A9                    |
| FR-APP-8 | Capture undertakings (e.g., phased-construction, bank-guarantee commitment) as structured, signable items.                                                                 | M   | Reg. 10/17/23         |

## C. Document Management System (DMS)

| ID       | Requirement                                                                                                   | Pri | Trace                 |
| -------- | ------------------------------------------------------------------------------------------------------------- | --- | --------------------- |
| FR-DMS-1 | Versioned storage of all uploads with type, validity dates, issuing authority, and "valid-upto" tracking.     | M   | Proforma "valid upto" |
| FR-DMS-2 | Enforce **English/certified-translation** rule; flag non-compliant docs.                                      | M   | Proforma note         |
| FR-DMS-3 | Bind each document to entity (institution/faculty/case/department) and to rule-engine checks that consume it. | M   | Engine design         |
| FR-DMS-4 | Expiry alerts for gating documents (Essentiality, Affiliation, MOU, Bank Guarantee, Fire/AERB certs).         | M   | RC-11/BR-11           |
| FR-DMS-5 | Indexed, searchable repository; "spiral-bound building layout" equivalent = indexed PDF set.                  | S   | Proforma              |

## D. Workflow Engine

| ID      | Requirement                                                                                                                              | Pri | Trace                    |
| ------- | ---------------------------------------------------------------------------------------------------------------------------------------- | --- | ------------------------ |
| FR-WF-1 | Implement the **11-state machine** with per-workflow variants & guards (Del. 03 state-transition matrix).                                | M   | Prompt + Reg.            |
| FR-WF-2 | Each transition enforces **entry/exit criteria, validations, required role, and required artefacts**; illegal transitions blocked.       | M   | Del. 03                  |
| FR-WF-3 | Support **parallel** sub-tasks (multi-specialty MDS assessed in parallel; multiple assessors) and **sequential** gates (LOI before LOP). | M   | Minutes (MDS items 9–20) |
| FR-WF-4 | Support **loop-backs**: ask-compliance → re-verification → back to review.                                                               | M   | Reg. 8(2); minutes       |
| FR-WF-5 | Attach **SLA timer** to each state from the statutory schedule; auto-escalate on breach.                                                 | M   | Schedule                 |
| FR-WF-6 | Maintain per-case **state history** with actor, timestamp, reason.                                                                       | M   | Audit                    |
| FR-WF-7 | Configurable workflow definitions (BPMN-style) editable by Super Admin without redeploy.                                                 | S   | NFR config               |

## E. Scrutiny (Technical)

| ID       | Requirement                                                                                                               | Pri | Trace                         |
| -------- | ------------------------------------------------------------------------------------------------------------------------- | --- | ----------------------------- |
| FR-SCR-1 | Present a **technical-scrutiny checklist** (eligibility, completeness, gating docs, fee, window) to the Scrutiny Officer. | M   | Reg. 8/15/21                  |
| FR-SCR-2 | Auto-run deterministic checks (eligibility category, land ≥5 acres, valid affiliation/EC, fee paid) and surface results.  | M   | Reg. 6; engine                |
| FR-SCR-3 | Allow **return-for-clarification** to applicant with itemised queries and a clock.                                        | M   | Schedule note (clarification) |
| FR-SCR-4 | On scrutiny pass, mark case ready for inspection and trigger scheduling.                                                  | M   | Pipeline                      |

## F. Inspection Scheduling & Team Assignment

| ID       | Requirement                                                                                                                          | Pri | Trace                    |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------ | --- | ------------------------ |
| FR-SCH-1 | Schedule a **joint assessment** (≥2 Assessors) with date(s); BDS/MDS proforma expects multi-day (both-days clinical-material check). | M   | Proforma checklist 11–12 |
| FR-SCH-2 | Assign Assessors by **specialty + region + conflict-of-interest exclusion** (no assessor from same state/related institution).       | M   | Minutes; best practice   |
| FR-SCH-3 | Assign an **Observer** for independent verification (the "AI + Observer" state).                                                     | M   | Prompt                   |
| FR-SCH-4 | Notify institution, assessors, observer; generate visit credentials for on-site app.                                                 | M   | Notifications            |
| FR-SCH-5 | Support re-scheduling and **re-assessment** scheduling (Workflow 7) linked to original case.                                         | M   | Reg. 8(2)                |

## G. DantaDrishti AI Video Inspection

| ID       | Requirement                                                                                                                                     | Pri | Trace                                       |
| -------- | ----------------------------------------------------------------------------------------------------------------------------------------------- | --- | ------------------------------------------- |
| FR-AI-1  | On-site capture of **geo-tagged, timestamped video** per inspection checklist location (clinics, labs, library, hostel, hospital, departments). | M   | A3; proforma sections                       |
| FR-AI-2  | **Auto-detect & count** dental chairs per department and validate against required count & specification.                                       | M   | Proforma VIII/IX                            |
| FR-AI-3  | **Estimate room/area** measurements and compare to required sq ft (administrative block, lecture halls, labs, library, clinics).                | S   | Proforma V/VII                              |
| FR-AI-4  | **Equipment presence detection** per department equipment list (Required vs detected).                                                          | S   | Proforma IX; minutes equipment deficiencies |
| FR-AI-5  | **OPD patient-census capture** at OPD open/close with timestamp to validate new-patients/day norm and flag registration-vs-department mismatch. | M   | Proforma III; minutes (census mismatch)     |
| FR-AI-6  | **Faculty attendance** via biometric/face-match across both inspection days; flag absentees (minutes flag "absent on both days").               | M   | Proforma VI; minutes                        |
| FR-AI-7  | **Distance verification** (dental↔medical college, ↔hospital, satellite centres) via geo-coordinates/route, replacing "taxi-meter" method.      | M   | Proforma II; minutes (>10 km)               |
| FR-AI-8  | Verify presence/operation of **CCTV, biometric device, fire/safety, STP/incinerator** via tagged capture.                                       | S   | Checklist 17–29                             |
| FR-AI-9  | Produce a **compliance score** per section and overall, with each finding linked to its evidence clip and to the rule it satisfies/violates.    | M   | Engine                                      |
| FR-AI-10 | **Observer verification** UI to accept/flag each AI finding; **Assessor human-override** with mandatory reason; both recorded.                  | M   | Prompt (human override)                     |
| FR-AI-11 | **Exception handling**: low-confidence detections routed to mandatory human determination; never silently dropped.                              | M   | Prompt (exception)                          |
| FR-AI-12 | Offline capture with later secure sync; integrity hash on upload.                                                                               | S   | A8/NFR                                      |

## H. Compliance Rule Engine

| ID       | Requirement                                                                                                                                            | Pri | Trace                       |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | --- | --------------------------- |
| FR-CRE-1 | Evaluate **every proforma data point** as a rule: `required (from norm master) vs available (AI / document / human)` → Compliant / Deficient / Review. | M   | Proformas                   |
| FR-CRE-2 | Load norms as **versioned master data** keyed by (regulation version, course, intake, purpose).                                                        | M   | A4; 50-vs-100 proof         |
| FR-CRE-3 | Support rule types: numeric-threshold, count, boolean (Yes/No), validity-date, ratio (% of intake), presence, and cross-entity (ghost-faculty).        | M   | Proforma variety            |
| FR-CRE-4 | Produce a **structured deficiency list** matching the EC table schema: Requirement / Deficiency (quantified) / College Reply / Inspector Observation.  | M   | Minutes                     |
| FR-CRE-5 | Compute a **risk score** and severity classification (minor / major / gross) per Del. 06 methodology.                                                  | M   | Minutes outcomes            |
| FR-CRE-6 | Emit an **EC recommendation suggestion** from the decision-logic table (advisory; EC decides).                                                         | S   | Minutes vocabulary          |
| FR-CRE-7 | Re-evaluate on **compliance re-submission** and show **delta** vs prior deficiency list (resolved/outstanding) — mirrors strikethrough in minutes.     | M   | Minutes (~~strikethrough~~) |

## I. Review & Decision (Assessor → EC → Government)

| ID       | Requirement                                                                                                                                                                           | Pri | Trace                            |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --- | -------------------------------- |
| FR-REV-1 | **Assessor Review**: assemble Joint Assessment Report from captured data + AI findings + overrides; require **both assessors' e-signatures**; enforce 24h/midnight finalisation rule. | M   | Proforma note/checklist 1        |
| FR-REV-2 | **EC Review** workspace: agenda of cases grouped by workflow type (as in minutes "Item No. x–y"), each with deficiency list, evidence, risk score.                                    | M   | Minutes structure                |
| FR-REV-3 | EC records outcome from the **standard vocabulary** (see Del. 03 Approval Matrix) with rationale; can add/strike deficiencies.                                                        | M   | Minutes                          |
| FR-REV-4 | EC can require **undertaking** from Principal as a condition (capture signed undertaking).                                                                                            | M   | Minutes (renewal on undertaking) |
| FR-REV-5 | Generate **EC Recommendation** to Government; route to **Government Decision**.                                                                                                       | M   | Reg. 9/16/22                     |
| FR-REV-6 | **Government Decision**: record LOI issuance with conditions; on acceptance + bank guarantee, record LOP/Recognition.                                                                 | M   | Reg. 10/17/23                    |
| FR-REV-7 | Support **partial approval** (e.g., restrain 100→50 seats) and **adverse actions** (stoppage/withdrawal under §16A/Reg.11A) with hearing hook (Q5).                                   | M   | Minutes (Item 6, Item 20)        |
| FR-REV-8 | Multi-member EC sign-off (minutes show two members signing).                                                                                                                          | M   | Minutes                          |

## J. Deficiency & Compliance-Verification Loop

| ID       | Requirement                                                                                                                                           | Pri | Trace                   |
| -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | --- | ----------------------- |
| FR-DEF-1 | Issue a **Deficiency Letter** itemising quantified deficiencies and a response deadline (schedule stage 4: reply within 2 months, not after cut-off). | M   | Schedule; minutes       |
| FR-DEF-2 | Applicant submits **compliance** (replies + evidence) per deficiency line.                                                                            | M   | Minutes (College Reply) |
| FR-DEF-3 | Trigger **Compliance Verification assessment** (Workflow 7) — re-enter at Inspection Scheduled, linked to source case.                                | M   | Reg. 8(2)               |
| FR-DEF-4 | Re-verification shows only **outstanding** items + re-checks resolved ones; engine recomputes verdict & risk.                                         | M   | Minutes delta           |
| FR-DEF-5 | Loop continues until cleared, accepted-on-undertaking, or escalated to adverse decision.                                                              | M   | Minutes                 |

## K. Document Generation & e-Signature

| ID       | Requirement                                                                                                                                                                                      | Pri | Trace          |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --- | -------------- |
| FR-DOC-1 | Template-driven generation of: **Deficiency Letter, Joint Assessment Report, Compliance Report, EC Recommendation, Letter of Intent, Letter of Permission, Recognition Letter, Approval Order**. | M   | Reg. + minutes |
| FR-DOC-2 | Merge case data, deficiency tables, evidence references; output PDF with QR/verification ID.                                                                                                     | M   | Derived        |
| FR-DOC-3 | **Digital signature** of officers/EC/Govt on issued documents; wet-ink fallback.                                                                                                                 | M   | A5             |
| FR-DOC-4 | Maintain document register with issue date, signatory, version, and immutable copy.                                                                                                              | M   | Audit          |

## L. Fees & Payments

| ID       | Requirement                                                                                                                                 | Pri | Trace       |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------- | --- | ----------- |
| FR-FEE-1 | Compute fee by workflow/course/specialty per fee schedule (e.g., new college, increase, starting/recognition/compliance-verification fees). | M   | Fee letters |
| FR-FEE-2 | Online payment + receipt; reconcile; **government-college exemption**.                                                                      | M   | Fee letters |
| FR-FEE-3 | Additional-inspection fee beyond the included inspections (Reg. 7: fee covers three inspections).                                           | S   | Reg. 7      |

## M. Notifications & Alerts

| ID       | Requirement                                                                                               | Pri | Trace    |
| -------- | --------------------------------------------------------------------------------------------------------- | --- | -------- |
| FR-NOT-1 | Email + SMS + in-app notifications on every state change, assignment, deficiency, deadline, and decision. | M   | Derived  |
| FR-NOT-2 | **SLA/deadline alerts** (approaching & breached) to owners and escalation chain.                          | M   | Schedule |
| FR-NOT-3 | Configurable templates per event & role.                                                                  | S   | Config   |

## N. Audit & Integrity

| ID       | Requirement                                                                                    | Pri | Trace              |
| -------- | ---------------------------------------------------------------------------------------------- | --- | ------------------ |
| FR-AUD-1 | Append-only audit of every action (who/what/when/before-after/reason), including AI overrides. | M   | NFR                |
| FR-AUD-2 | Evidence chain-of-custody: capture device, geo, time, hash, uploader, verifier.                | M   | Evidence integrity |
| FR-AUD-3 | Legal hold & tamper-evident export for disputes/§16A actions.                                  | M   | Q5/Q7              |

## O. Reporting & Dashboards

| ID       | Requirement                                                                                                                                         | Pri | Trace      |
| -------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | --- | ---------- |
| FR-RPT-1 | Role dashboards (applicant status; officer queue; assessor schedule; EC agenda; government decisions; compliance backlog).                          | M   | Derived    |
| FR-RPT-2 | Statutory/MIS reports: pipeline by stage & deadline, deficiency analytics, approval outcomes, fraud flags, capacity (seats approved) by state/year. | M   | Goals/KPIs |
| FR-RPT-3 | Export & scheduled distribution.                                                                                                                    | S   | —          |

## P. Master-Data Administration

| ID       | Requirement                                                                                                                              | Pri | Trace             |
| -------- | ---------------------------------------------------------------------------------------------------------------------------------------- | --- | ----------------- |
| FR-MDM-1 | Manage versioned **norm sets** (areas, counts, beds, equipment lists, faculty matrices) by course/intake/purpose/regulation-version.     | M   | A4                |
| FR-MDM-2 | Manage **fee schedule**, **SLA dates**, **document templates**, **decision rules**, **geography**, **institutions**, **faculty master**. | M   | Multiple          |
| FR-MDM-3 | Effective-dating so a case is evaluated under the norms valid at submission.                                                             | M   | Legal correctness |

---

_End of Deliverable 02. Continue to `03_Workflow_and_State_Machine.md`._
