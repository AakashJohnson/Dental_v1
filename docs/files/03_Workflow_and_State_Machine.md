# Deliverable 03 — Workflow & State-Machine Documentation

This is the reconstructed operational engine: one **11-state machine** that serves all **7 workflow types**, assembled by reconciling the statutory pipeline (`Regulation.md`), the inspection data points (proformas), and the observed behaviour in the NDC/DARB EC minutes.

---

## 1. The Canonical State Machine (text diagram)

```
                 ┌─────────┐
                 │  DRAFT  │  (Applicant/Consultant builds Form 1/2/3 + annexures)
                 └────┬────┘
        submit (completeness + window + fee gates pass)
                      ▼
                 ┌───────────┐   return-incomplete    ┌─────────┐
                 │ SUBMITTED │ ─────────────────────▶ │  DRAFT  │
                 └────┬──────┘                        └─────────┘
        govt forwards to Council
                      ▼
              ┌────────────────┐   clarification needed   ┌──────────┐
              │ UNDER SCRUTINY │ ───────────────────────▶ │ (applicant│ replies)
              └───────┬────────┘ ◀─────────────────────── └──────────┘
        scrutiny pass → order assessment
                      ▼
            ┌──────────────────────┐
            │ INSPECTION SCHEDULED │  (assign ≥2 Assessors + Observer; date(s))
            └──────────┬───────────┘
        team on-site
                      ▼
              ┌───────────────┐
              │ AI INSPECTION │  (DantaDrishti capture: geo+time video, counts, census, attendance)
              └───────┬───────┘
        AI findings produced
                      ▼
             ┌──────────────────┐
             │  AI + OBSERVER   │  (Observer verifies each AI finding; flags exceptions)
             └────────┬─────────┘
        verified evidence set
                      ▼
             ┌──────────────────┐
             │ ASSESSOR REVIEW  │  (assemble Joint Assessment Report; overrides; BOTH sign; 24h rule)
             └────────┬─────────┘
        report submitted to Council
                      ▼
             ┌──────────────┐
             │  EC REVIEW   │  (Expert Committee: deficiency list + risk score → decision vocabulary)
             └──┬───────┬───┘
   ask-compliance│       │ recommend (approve / on-undertaking / partial / not-grant / withdraw)
                 │       ▼
   ┌─────────────▼──┐  ┌─────────────────────┐
   │  DEFICIENCY    │  │ GOVERNMENT DECISION │  (Council recommendation → Central Govt)
   │  (Workflow 7   │  └──────────┬──────────┘
   │  re-verify)    │      issue LOI
   │  loops back to │             ▼
   │  INSPECTION    │     ┌──────────────────┐  conditions accepted + bank guarantee
   │  SCHEDULED     │     │ LETTER OF INTENT │ ───────────────┐
   └────────────────┘     └──────────────────┘                ▼
                                              ┌────────────────────────┐
                                              │ LETTER OF PERMISSION   │ (LOP / Recognition Letter)
                                              └───────────┬────────────┘
                                                          ▼
                                                    ┌──────────┐
                                                    │ APPROVED │  (Approval Order recorded; profile updated)
                                                    └──────────┘

  Adverse branch (from GOVERNMENT DECISION / EC REVIEW): REJECTED  or  WITHDRAWN/STOPPED (§16A, Reg.11A) → hearing hook (Q5)
```

---

## 2. Per-State Specification

For each state: **Purpose · Entry criteria · Exit criteria · Actions · Required documents · Validation rules · System-generated tasks · Notifications · Approval requirement · Audit.**

### 2.1 DRAFT
- **Purpose:** Build a complete application for the chosen workflow.
- **Entry:** Authenticated institution/consultant initiates a case; workflow type + course + intake + specialty chosen (or derived, Q8).
- **Exit:** All mandatory fields/annexures present; fee computed; within application window.
- **Actions:** Fill Form 1/2/3; upload Essentiality (Form 4), Affiliation (Form 5), land/hospital/MOU/financial docs; record undertakings.
- **Required docs:** Per workflow (see §4 matrix).
- **Validations:** Field-level + cross-field (e.g., land ≥ 5 acres; affiliation valid for session); English/translation check.
- **System tasks:** Completeness meter; fee calculation; window check.
- **Notifications:** Draft saved; submission-window reminders.
- **Approval:** None (self-service).
- **Audit:** Draft create/edit history.

### 2.2 SUBMITTED
- **Purpose:** Formal receipt by Central Government.
- **Entry:** Draft passes all submission gates; fee paid (or exemption).
- **Exit:** Either **return-incomplete → Draft**, or **forward to Council → Under Scrutiny**.
- **Actions:** Lock application snapshot; assign case number; route to government intake queue.
- **Required docs:** Full application package (immutable snapshot).
- **Validations:** Re-confirm completeness (Reg. 7(2)/14(2)/20(2)).
- **System tasks:** Case-ID generation; SLA timer (forwarding stage) starts.
- **Notifications:** Receipt acknowledgement to applicant; new-case alert to Case Officer.
- **Approval:** Government intake acceptance.
- **Audit:** Submission snapshot hash; receipt record.

### 2.3 UNDER SCRUTINY
- **Purpose:** Technical scrutiny of eligibility, completeness, and gating documents (Reg. 8/15/21).
- **Entry:** Government forwarded the case to the Council within statutory window (BDS by 31 Jul; MDS by 30 Apr).
- **Exit:** **Scrutiny pass → Inspection Scheduled**, or **return-for-clarification → applicant**, or **reject** (ineligible).
- **Actions:** Scrutiny Officer runs checklist; auto-checks (eligibility category, land, affiliation/EC validity, fee, distances declared).
- **Required docs:** All annexures; gating-document validity.
- **Validations:** RC-01…RC-11 deterministic checks; flag expiries.
- **System tasks:** Auto-scrutiny report; clarification clock if returned.
- **Notifications:** Clarification request; scrutiny outcome.
- **Approval:** Scrutiny Officer sign-off (Case Officer escalation if disputed).
- **Audit:** Checklist results; clarification thread.

### 2.4 INSPECTION SCHEDULED
- **Purpose:** Constitute and schedule the **joint assessment**.
- **Entry:** Scrutiny passed (or compliance re-verification triggered).
- **Exit:** Team & date(s) confirmed → AI Inspection.
- **Actions:** Assign ≥2 Assessors (specialty + region + COI exclusion) + Observer; set multi-day schedule; issue visit credentials.
- **Required docs:** Scrutiny report; institution profile; applicable proforma version.
- **Validations:** No COI; assessor availability; specialty coverage for MDS specialties.
- **System tasks:** Calendar holds; on-site app provisioning; pre-visit checklist.
- **Notifications:** To institution, assessors, observer (date, scope).
- **Approval:** Case Officer approves team & schedule.
- **Audit:** Assignment rationale; COI declarations.

### 2.5 AI INSPECTION (DantaDrishti)
- **Purpose:** Capture objective, geo-tagged, timestamped evidence and auto-assess facts.
- **Entry:** Team on-site; visit started.
- **Exit:** AI findings + evidence set produced for every required section.
- **Actions:** Capture clinics/labs/library/hostel/hospital/departments; auto-count dental chairs; estimate areas; detect equipment; capture OPD census at open/close; biometric/face attendance across both days; geo-distance to medical college/hospital/satellites.
- **Required docs:** Live evidence (video/photos) bound to checklist locations.
- **Validations:** Confidence thresholds; integrity hash; geo/time sanity.
- **System tasks:** Per-section compliance scoring; exception queue for low-confidence items.
- **Notifications:** Capture progress; exceptions needing human determination.
- **Approval:** N/A (machine stage) — but every finding must be human-verified next.
- **Audit:** Evidence chain-of-custody (device, geo, time, hash).

### 2.6 AI + OBSERVER
- **Purpose:** Independent human verification of AI findings (the "joint" verification).
- **Entry:** AI findings available.
- **Exit:** Each finding accepted or flagged; exceptions resolved by human determination.
- **Actions:** Observer reviews each AI verdict against reality; confirms/flags; records observations (mirrors "Inspector Observation" column).
- **Required docs:** Observer notes per flagged item.
- **Validations:** All exceptions must be dispositioned (FR-AI-11).
- **System tasks:** Update verdicts; recompute section scores.
- **Notifications:** Verification complete.
- **Approval:** Observer sign-off on verification.
- **Audit:** Per-finding accept/flag with reason.

### 2.7 ASSESSOR REVIEW
- **Purpose:** Finalise the **Joint Assessment Report**.
- **Entry:** Verified evidence set.
- **Exit:** Report signed by **both assessors** within 24h / digital by midnight of last day.
- **Actions:** Review compliance results; apply **human overrides** (mandatory reason); add strengths/shortcomings narrative (checklist 14); attach faculty/clinical-material findings.
- **Required docs:** Completed digital proforma; overrides log; narrative.
- **Validations:** Both-signature requirement; 24h finalisation rule; all sections complete.
- **System tasks:** Generate Joint Assessment Report PDF; lock; route to Council.
- **Notifications:** Report submitted to EC queue.
- **Approval:** Dual assessor e-signature.
- **Audit:** Override log; signatures; timestamps.

### 2.8 EC REVIEW (Expert Committee)
- **Purpose:** Evaluate the report and decide using the standard outcome vocabulary.
- **Entry:** Signed Joint Assessment Report in EC agenda (grouped by workflow type, as "Item No. x–y").
- **Exit:** One of: **ask-compliance → Deficiency loop**; **recommend approve / on-undertaking / partial / not-grant / withdraw → Government Decision**.
- **Actions:** Review deficiency list + risk score + evidence; add/strike deficiencies; require undertaking; record rationale.
- **Required docs:** Assessment report; computed deficiency list; evidence links.
- **Validations:** Decision must be from the vocabulary; undertaking captured if conditional.
- **System tasks:** Generate EC Recommendation; if ask-compliance, generate Deficiency Letter.
- **Notifications:** Outcome to Council/Government; deficiency letter to applicant.
- **Approval:** Multi-member EC sign-off (≥2 members per minutes).
- **Audit:** Minutes entry; member signatures; deficiency deltas.

### 2.9 GOVERNMENT DECISION
- **Purpose:** Central Government acts on the Council's recommendation.
- **Entry:** EC Recommendation forwarded (Reg. 9/16/22; schedule stage 5).
- **Exit:** **Issue LOI**, **reject**, or **adverse action** (withdraw/stop under §16A/Reg.11A → hearing hook Q5).
- **Actions:** Government Authority records decision with conditions/modifications.
- **Required docs:** EC recommendation; case dossier.
- **Validations:** Within statutory date (LOP by 31 May BDS / 28 Feb MDS); recommendation present.
- **System tasks:** Decision record; SLA close; trigger LOI generation.
- **Notifications:** Decision to applicant & Council.
- **Approval:** Government Authority.
- **Audit:** Decision rationale; date vs deadline.

### 2.10 LETTER OF INTENT (LOI)
- **Purpose:** Conditional grant pending acceptance + bank guarantee.
- **Entry:** Government approved with conditions (Reg. 10/17/23).
- **Exit:** Applicant accepts conditions and furnishes **performance bank guarantee** → Letter of Permission.
- **Actions:** Issue LOI; applicant accepts; uploads bank guarantee (amount per workflow).
- **Required docs:** Signed acceptance; bank guarantee (e.g., Establish 50→₹100L/100→₹200L; PG degree ₹60L/diploma ₹40L; seat increase per schedule).
- **Validations:** Guarantee amount & validity correct; conditions acknowledged.
- **System tasks:** Track acceptance clock; verify guarantee.
- **Notifications:** LOI issued; reminders to accept.
- **Approval:** Government Authority issues; applicant signs.
- **Audit:** LOI + acceptance + guarantee records.

### 2.11 LETTER OF PERMISSION (LOP) / Recognition
- **Purpose:** Formal permission/recognition for the year.
- **Entry:** Conditions accepted + guarantee furnished.
- **Exit:** LOP/Recognition Letter issued → Approved.
- **Actions:** Generate & digitally sign LOP / Recognition Letter / Approval Order.
- **Required docs:** Final permission document with verification ID.
- **Validations:** All preconditions closed; within statutory date.
- **System tasks:** Update institution profile (seats/courses/recognition status); set next renewal/periodic due date.
- **Notifications:** LOP to applicant; registry update.
- **Approval:** Government Authority.
- **Audit:** Document register entry.

### 2.12 APPROVED
- **Purpose:** Terminal success; case archived with full trail.
- **Entry:** LOP/Recognition issued.
- **Exit:** None (renewal/periodic spawn new cases).
- **Actions:** Archive; schedule next obligation (annual renewal / 5-yearly periodic).
- **System tasks:** Renewal/periodic reminder scheduling.
- **Audit:** Full immutable case record retained per policy.

---

## 3. BPMN-Style Process Description (swimlane, narrative)

**Lanes:** Applicant/Consultant · Govt Intake · Scrutiny Officer · Case Officer · Assessors · Observer · DantaDrishti AI · Expert Committee · Government Authority · Compliance Officer · System.

```
[Applicant] start → fill application → (gateway: complete & in-window?) 
     ├ no → fix / wait → loop
     └ yes → pay fee → SUBMIT
[Govt Intake] receive → (gateway: complete?) 
     ├ no → return to Applicant
     └ yes → forward to Council
[Scrutiny] technical scrutiny + auto-checks → (gateway: pass / clarify / ineligible)
     ├ clarify → Applicant replies → re-scrutiny
     ├ ineligible → REJECT (end)
     └ pass → request assessment
[Case Officer] assign assessors+observer (COI check) → schedule → notify
[Assessors+AI] on-site → [DantaDrishti] capture+score → [Observer] verify findings (parallel per section)
[Assessors] assemble report → both sign (24h) → submit
[Expert Committee] evaluate (deficiency list + risk) → (gateway: decision vocabulary)
     ├ ask-compliance → issue Deficiency Letter → [Applicant] compliance → [Compliance Officer] schedule re-verification → re-enter assessment (Workflow 7)
     ├ approve / on-undertaking / partial → EC Recommendation → Government
     └ not-grant / withdraw-stop → adverse path → hearing (Q5) → Government
[Government] decision → (gateway)
     ├ LOI → [Applicant] accept + bank guarantee → LOP/Recognition → APPROVED (end)
     ├ reject → end
     └ adverse → stoppage/withdrawal recorded → end
```

---

## 4. The Seven Workflows — Reconstructed (trigger → output)

Each workflow uses the **same state machine** with the variations noted. (§5 gives the side-by-side comparison matrix.)

### Workflow 1 — Establishment of New College / first PG (Reg. 5–10; Act §10A)
- **Trigger / initiator:** Eligible org (Reg. 6) submits **Form 1**; preconditions: 5-acre land, hospital/medical-college attachment, Essentiality + Affiliation.
- **Application:** Form 1 + full Techno-Economic Feasibility Report (Parts I–III) + annexures; fee (new-college).
- **Scrutiny:** Eligibility, land, attachment, EC/affiliation validity, completeness.
- **Inspection:** Full proforma (all sections) at proposed intake (50/100); AI capture of building completion (≥60% before start), chairs, labs, hospital, faculty.
- **Review:** Assessor → EC → Government. Seen live as Items 1–3 → "compliance may be asked".
- **Decision:** LOI → bank guarantee (50→₹100L / 100→₹200L) → LOP (1-year, renewable).
- **Outputs:** Assessment Report, Deficiency Letter (if any), EC Recommendation, LOI, LOP.

### Workflow 2 — Increase of BDS/MDS Seats (Reg. 6, 8; 18–24)
- **Trigger:** Recognised college with current capacity submits **Form 3**.
- **Application:** Form 3 + proof of facilities for existing **and** proposed capacity; feasibility certificate; affiliation for increased capacity; fee.
- **Scrutiny:** Existing recognition; infrastructure for both capacities; (land/building exemption for pre-1993 colleges).
- **Inspection:** Proforma at **higher** intake thresholds; special-cases-treated list for last 3 years (checklist 16, increase-only).
- **Review:** Assessor → EC → Government. Seen live as Items 7–8 ("40→50": approve / not-consider when gross deficiencies) and Item 6 **Restoration** ("restrain 100→50").
- **Decision:** May be **full**, **partial/restrained**, or **refused**; LOI → bank guarantee (increase ≤50→₹50L; 50–100→₹1Cr; PG diploma ₹3L/seat; PG degree ₹5L/seat) → LOP.
- **Outputs:** as Workflow 1, with partial-approval capability.

### Workflow 3 — Renewal of BDS/MDS (Reg. 11)
- **Trigger:** College applies **6 months before** session (BDS renewal to Council by 31 Jul).
- **Application:** Renewal application; carry-forward profile; updated faculty/clinical-material; revalidated bank guarantee.
- **Scrutiny:** Continued compliance; achievement of annual targets.
- **Inspection:** Proforma with renewal purpose (2nd–5th renewal tick-box); verification assessment.
- **Review:** Assessor → EC → Government. Seen live as Items 4–5 → **"permission may be considered on the basis of undertaking from the principal"** (conditional approval pattern).
- **Decision:** Renew (often on undertaking); recommendation by 15 Jun, LOP by 15 Jul (BDS).
- **Outputs:** Verification/Assessment Report, EC Recommendation, renewed LOP.

### Workflow 4 — Recognition of BDS/MDS (Reg. 9; Act §16A)
- **Trigger:** Course reaches recognition stage (first batch / clinical readiness).
- **Application:** Recognition request; first-batch & clinical-work evidence.
- **Scrutiny:** Eligibility for recognition; prior permissions intact.
- **Inspection:** Proforma with **Recognition** purpose; emphasis on clinical work, teaching, first batch.
- **Review:** Assessor → EC → Government. Seen live as **PMS Dental — "suggested to recognize Dental Mechanic Course"**.
- **Decision:** Grant **Recognition Letter** (or defer pending deficiencies); withdrawal possible later under §16A.
- **Outputs:** Recognition assessment report, EC Recommendation, **Recognition Letter / Approval Order**.

### Workflow 5 — Pre-PG Inspection (Reg. 6(2)(hh); MDS Regs)
- **Trigger:** College starting a PG (MDS) course **for the first time** submits **Form 2**.
- **Application:** Form 2 per specialty + PG facility/staff evidence; fee (per specialty); for OMFS specialty, medical-college attachment mandatory.
- **Scrutiny:** PG eligibility; department readiness; affiliation for the course.
- **Inspection:** Proforma + **MDS additional functional requirements** per department (proforma note); specialty equipment lists.
- **Review:** Assessor → EC → Government. Seen live as Items 9–20 (RIMS Imphal MDS specialties) → **"Permission may not be granted till deficiencies are rectified"** (multiple specialties assessed in parallel, each with its own deficiency list).
- **Decision:** Grant on rectification / not-grant pending; LOI → bank guarantee (PG degree ₹60L / diploma ₹40L) → LOP.
- **Outputs:** Per-specialty assessment reports, deficiency lists, EC Recommendation, LOI/LOP.

### Workflow 6 — Periodic Inspection (Reg. 11A; Act §16A)
- **Trigger:** Recognised college due for **5-yearly** periodic review.
- **Application:** Periodic (often system-initiated on due date); current profile.
- **Scrutiny:** Recognition status; due-date.
- **Inspection:** Proforma with **Periodic** purpose, covering **UG and PG together** (per minutes Item 20).
- **Review:** Assessor → EC → Government. Seen live as **Rajas Dental** → **"may not be granted to recognize / stoppage of admissions / withdrawal of recognition"** when gross deficiencies (hospital, ICU/critical care, manpower, census mismatch).
- **Decision:** Continue recognition / **stoppage / withdrawal** (§16A, Reg. 11A) with hearing (Q5).
- **Outputs:** Periodic assessment report, EC Recommendation, continuation or adverse order.

### Workflow 7 — Compliance Verification (Reg. 8(2)) — *cross-cutting*
- **Trigger:** Deficiencies raised in any of Workflows 1–6 (EC "ask-compliance" / conditional).
- **Application:** Applicant's **compliance submission** (replies + evidence per deficiency line).
- **Scrutiny:** Compliance Officer validates submission completeness.
- **Inspection:** **Re-verification assessment** — re-enters at *Inspection Scheduled*, re-checks only outstanding items + previously deficient ones; linked to source case (seen live as **Jodhpur "Joint Verification Assessment"** and the strikethrough deltas in minutes).
- **Review:** Assessor → EC. Engine shows **resolved vs outstanding** delta.
- **Decision:** Cleared / accepted-on-undertaking / escalate to adverse.
- **Outputs:** **Compliance Report**, updated deficiency list, EC Recommendation.

---

## 5. Workflow Comparison Matrix

| Dimension | 1 New College | 2 Increase Seats | 3 Renewal | 4 Recognition | 5 Pre-PG | 6 Periodic | 7 Compliance-Verify |
|---|---|---|---|---|---|---|---|
| **Form** | Form 1 | Form 3 | Renewal app | Recognition req | Form 2 | Periodic (sys) | Compliance submission |
| **Initiator** | Eligible org | Recognised college | College | College | College | System/Regulator | Applicant (after deficiency) |
| **Statutory anchor** | Reg. 5–10; §10A | Reg. 6,8;18–24 | Reg. 11 | Reg. 9; §16A | Reg. 6(2)(hh); MDS | Reg. 11A; §16A | Reg. 8(2) |
| **Proforma purpose flag** | Starting | Increase | 2nd–5th Renewal | Recognition | Starting (PG) | Periodic | (re-verify subset) |
| **Scope of inspection** | Full | Full @ higher intake + 3-yr special cases | Continued-compliance | Clinical/first-batch focus | + MDS functional reqs per dept | UG+PG together | Outstanding items only |
| **Frequency** | Once (+ yearly renewal) | Per increase | Yearly | Once per course | Once (first PG) | Every 5 yrs | On demand |
| **Bank guarantee** | 50→₹100L /100→₹200L | ≤50→₹50L; 50–100→₹1Cr; PG deg ₹5L/seat, dip ₹3L/seat | Revalidate | — | PG deg ₹60L / dip ₹40L | — | — |
| **Typical EC outcomes seen** | Ask-compliance | Approve / partial-restrain / refuse | Approve-on-undertaking | Recognise | Not-grant-pending-rectify | Continue / stoppage-withdrawal | Cleared / escalate |
| **Key output** | LOP | LOP (poss. partial) | Renewed LOP | Recognition Letter | LOP | Continuation/Adverse | Compliance Report |
| **Adverse power** | Refuse | Refuse/restrain | Non-renew | Defer recognition | Refuse | **Withdraw/stop (§16A)** | Escalate |
| **Committee involvement** | EC + Govt | EC + Govt | EC + Govt | EC + Govt | EC + Govt (per specialty) | EC + Govt | EC |

---

## 6. State-Transition Matrix

| From → To | Trigger | Responsible role | Required inputs | Validation / guard | Failure → |
|---|---|---|---|---|---|
| Draft → Submitted | Submit | Applicant/Consultant | Complete app + fee | Completeness, window, fee/exemption | stay Draft (itemised errors) |
| Submitted → Draft | Return-incomplete | Govt Intake/Case Officer | Deficiency in package | Mandatory items missing | — |
| Submitted → Under Scrutiny | Forward to Council | Govt Intake | Snapshot | Within forwarding date | SLA breach → escalate |
| Under Scrutiny → Inspection Scheduled | Scrutiny pass | Scrutiny Officer | Auto-checks + checklist | RC checks pass | clarify/reject |
| Under Scrutiny → (applicant) | Clarification | Scrutiny Officer | Query list | — | clock breach → escalate |
| Under Scrutiny → Rejected | Ineligible | Scrutiny/Case Officer | Eligibility fail | Reg. 6 fail | — |
| Inspection Scheduled → AI Inspection | Visit start | Assessors | Team+date+credentials | COI clear, team complete | reschedule |
| AI Inspection → AI+Observer | Findings ready | DantaDrishti/System | Evidence + scores | Confidence/integrity | exception queue |
| AI+Observer → Assessor Review | Verification done | Observer | Verified findings | All exceptions dispositioned | block until resolved |
| Assessor Review → EC Review | Report signed | Assessors (×2) | Signed report | Dual sign + 24h rule | block until both sign |
| EC Review → Deficiency (WF7) | Ask-compliance | Expert Committee | Deficiency list | Deficiencies exist | — |
| EC Review → Government Decision | Recommend | Expert Committee | EC recommendation | Decision in vocabulary; undertaking if conditional | — |
| Deficiency → Inspection Scheduled | Compliance submitted | Compliance Officer | Compliance evidence | Submission complete | return to applicant |
| Government Decision → Letter of Intent | Approve w/ conditions | Government Authority | Decision record | Within LOP date | reject/adverse |
| Government Decision → Rejected/Withdrawn | Refuse / §16A | Government Authority | Rationale (+ hearing Q5) | Adverse grounds | — |
| Letter of Intent → Letter of Permission | Accept + guarantee | Government Authority/Applicant | Acceptance + bank guarantee | Amount/validity correct | LOI lapses on non-acceptance |
| Letter of Permission → Approved | Issue LOP/Recognition | Government Authority | Signed LOP | Preconditions closed | — |

---

## 7. Approval Matrix (EC Decision Vocabulary → System Action)

Derived directly from the minutes' recurring phrasings.

| EC outcome (observed phrasing) | Severity | System action | Next state | Output document |
|---|---|---|---|---|
| "There is no deficiency as per report" / "suggested to recognize / permit start" | None | Recommend approve | Government Decision | EC Recommendation → LOI/LOP/Recognition |
| "Permission may be considered on the basis of undertaking from the Principal…" | Minor | Approve conditional; capture undertaking | Government Decision | EC Recommendation + Undertaking |
| "Compliance may be asked from the applicant" | Moderate | Issue deficiency; await compliance | Deficiency (WF7) | **Deficiency Letter** |
| "Permission may not be granted till deficiencies are rectified" | Major | Hold; require rectification + re-verify | Deficiency (WF7) | Deficiency Letter |
| "…may not be considered and restrained to 50 seats" (gross deficiencies) | Gross (partial) | Partial approve / restrain capacity | Government Decision | EC Recommendation (partial) |
| "…may not be considered" (gross deficiencies) | Gross (refuse) | Recommend refuse | Government Decision (reject) | EC Recommendation (refuse) |
| "…may not be granted to recognize / stoppage of admissions / withdrawal of recognition" | Adverse | Recommend stoppage/withdrawal (§16A) + hearing | Government Decision (adverse) | Adverse Order (post-hearing) |

---

## 8. Rejection, Resubmission, Escalation & Exception Flows

**Rejection paths:** (a) *Incomplete* at Submitted → return to Draft (no fee loss decision per Reg.; fee handling per Q6/A6). (b) *Ineligible* at Scrutiny → terminal reject. (c) *Refused* at Government Decision → terminal reject. (d) *Adverse* (stoppage/withdrawal) → §16A/Reg.11A with mandatory **hearing** sub-state (Q5).

**Resubmission / compliance:** ask-compliance / conditional outcomes spawn **Workflow 7**; applicant resubmits per-deficiency evidence; re-verification recomputes a **resolved-vs-outstanding delta**; loop bounded by statutory cut-off dates (reply within 2 months, not after 31 Jan BDS / 15 Nov MDS).

**Escalation:** any state whose **SLA timer** (from the time-schedule) breaches escalates to the Case Officer, then Compliance Officer/Super Admin; assessor non-availability or COI escalates re-assignment; disputed AI findings escalate from Observer to Assessor to a second Observer.

**Exception handling:** (a) *AI low-confidence* → mandatory human determination (never auto-pass/fail). (b) *Evidence integrity failure* (geo/time/hash mismatch) → finding quarantined, re-capture required. (c) *Faculty absent on inspection days* → flagged deficiency (per minutes). (d) *Census/registration mismatch* → integrity flag for EC. (e) *Document in non-English without certified translation* → blocked at DMS. (f) *Gating-document expiry mid-process* → progression blocked until renewed.

**Parallel vs sequential:** Parallel — multiple MDS specialties (Items 9–20) and multi-assessor capture run concurrently; per-section AI scoring + observer verification parallelised. Sequential — Scrutiny → Inspection → Assessor Report → EC → Government → LOI → LOP are strictly ordered gates.

---

## 9. User Journeys (condensed)

- **Applicant/Consultant:** register → pick workflow → fill form + upload annexures → pay → submit → (clarify if asked) → track status → receive deficiency letter → submit compliance → accept LOI + upload bank guarantee → receive LOP/Recognition.
- **Scrutiny Officer:** queue → open case → auto-check results → checklist → pass / clarify / reject.
- **Case Officer:** assign assessors+observer (COI) → schedule → monitor SLA.
- **Assessor:** receive assignment → on-site capture with DantaDrishti → review AI findings → override with reason → write strengths/shortcomings → co-sign report (24h).
- **Observer:** verify each AI finding → flag exceptions → sign verification.
- **Expert Committee:** open agenda (by item group) → review deficiency list + risk + evidence → decide (vocabulary) → require undertaking / ask compliance / recommend.
- **Government Authority:** review recommendation → issue LOI with conditions → on acceptance+guarantee, issue LOP/Recognition; or refuse/adverse.
- **Compliance Officer:** manage deficiency backlog → validate compliance submissions → trigger re-verification → close loop.

---

*End of Deliverable 03. Continue to `04_Roles_RACI_Permissions.md`.*
