# Dental Council Approval & Inspection Automation Platform

## Master Index & Executive Summary

**Prepared by:** Business Analysis / Solution Architecture / Compliance Workflow
**Document set version:** 1.0 (Discovery & System Design)
**Basis:** Reverse-engineered exclusively from five client documents (see §2). Every requirement, rule, threshold, role, and state below is traceable to those documents; anything not so traceable is flagged as an **Assumption (A#)** or **Clarification (Q#)**.

---

## 1. Document Set Index

| #   | Deliverable file                                 | Covers (from your prompt)                                                                                                                                                                                                              |
| --- | ------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 00  | **This file** — Master Index & Executive Summary | Document index; gap analysis; assumptions; clarification questions; terminology reconciliation                                                                                                                                         |
| 01  | `01_BRD_Business_Requirements.md`                | Business Requirement Document (BRD); business + regulatory requirements; non-functional requirements                                                                                                                                   |
| 02  | `02_FRS_Functional_Requirements.md`              | Functional Requirement Specification (FRS) by module/service                                                                                                                                                                           |
| 03  | `03_Workflow_and_State_Machine.md`               | Detailed workflow documentation; 11-state lifecycle; 7 workflow types; BPMN-style descriptions; user journeys; state-transition matrix; approval matrix; workflow comparison matrix; rejection/resubmission/escalation/exception flows |
| 04  | `04_Roles_RACI_Permissions.md`                   | User-role analysis; role-permission matrix; RACI matrix; approval hierarchy; escalation                                                                                                                                                |
| 05  | `05_Architecture_SiteMap_DataModel_Reporting.md` | System architecture (text); site map; backend services; integrations; database entity overview; reporting framework                                                                                                                    |
| 06  | `06_Compliance_Engine_and_DantaDrishti_AI.md`    | Compliance rule-engine design; automated validations; risk scoring; AI recommendation logic; DantaDrishti AI video-inspection integration architecture; automation opportunities                                                       |

> **Reading order for executives:** 00 → 01 → 03. **For engineering:** 02 → 05 → 06. **For compliance/QA:** 06 → 03 → 04.

---

## 2. Sources Analysed

| Source file                           | Nature                                                                                                                                                     | What was extracted                                                                                                                                                                      |
| ------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Regulation.md`                       | DCI (Establishment of New Dental Colleges, Opening of Higher Courses & Increase of Admission Capacity) **Regulations, 2006** + amendments 1–12 (2006–2018) | Statutory process pipeline; eligibility & qualifying criteria; Forms 1–5; bank-guarantee schedule; renewal/recognition rules; **mandatory time-schedule with hard dates**; fee schedule |
| `Types_of_Inspections.md`             | Slide deck                                                                                                                                                 | Canonical list of the **7 inspection/assessment types**                                                                                                                                 |
| `IP_BDS_Recognition_50_Seats_md.md`   | Inspection proforma (50-seat BDS)                                                                                                                          | Section I–IX checklist; required-vs-available data points; 29-point inspector checklist                                                                                                 |
| `IP_BDS_Recognition_100_Seats_md.md`  | Inspection proforma (100-seat BDS)                                                                                                                         | Same structure; **intake-scaled thresholds** (used to prove norms are parameterised)                                                                                                    |
| `recommendations_expert_committee.md` | **NDC / DARB Expert-Committee minutes, 18.05.2026**                                                                                                        | Live examples of all 7 workflows; deficiency-table schema; **full EC decision taxonomy**; assessor → EC → government flow                                                               |

---

## 3. Executive Summary

The client operates the statutory approval and quality-assurance regime for dental education in India. Today the process is **paper- and meeting-driven**: an institution submits a printed application and proforma; two human inspectors (now _Assessors_) visit the campus, hand-fill a long proforma comparing **Required vs Available** facilities, faculty, equipment and clinical material; the report is tabled before an **Expert Committee (EC)**; the EC issues a deficiency list and a recommendation; the government issues a Letter of Intent and then a Letter of Permission/Recognition.

The objective is a **single web platform** that:

1. Digitises the application intake and the inspection proforma into structured, validated data.
2. Drives a **state-machine workflow** spanning the 11 canonical states for all **7 approval/inspection workflows**.
3. Adds an **AI video-inspection layer — "DantaDrishti"** — that captures geo-tagged, timestamped video evidence on-site, auto-detects facts (dental-chair counts, room areas, equipment presence, OPD patient census, faculty attendance, CCTV/biometric presence), and scores them against the regulatory norms.
4. Runs a **Compliance Rule Engine** that turns every proforma line and every regulation clause into a machine-evaluable rule producing **Compliant / Deficient / Needs-Human-Review** verdicts plus a quantified deficiency list.
5. Routes deficiencies, undertakings, conditional approvals, re-assessments and government decisions through an auditable review hierarchy, generating every statutory output document (Deficiency Letter, Assessment Report, Compliance Report, EC Recommendation, Letter of Intent, Letter of Permission, Recognition Letter, Approval Order).

### Three findings that shape the entire design

**Finding 1 — The proforma _is_ the requirements spec.** The inspection proforma is not a form to be redrawn; it is a structured rule-set. Each row already carries a `Required` value and an empty `Available/Remarks` cell. Digitising it 1:1 yields the Compliance Rule Engine's rule table almost directly (see Deliverable 06). The same proforma is reused across **Starting, Increase, Renewal (2nd–5th), Recognition and Periodic** purposes — the document literally has tick-boxes for each purpose at the top — so a **single parameterised proforma engine** serves multiple workflows, with thresholds switching on **intake capacity (50/100/…)** and **purpose**.

**Finding 2 — The regulator has been re-constituted; the platform must straddle both regimes.** The substantive norms are the **DCI Regulations 2006**, but the live decision body is the **National Dental Commission (NDC)** acting through the **Dental Assessment and Rating Board (DARB)** and its **Expert Committee**. Inspectors are now **Assessors** producing **Joint Assessment Reports**. The data model must therefore separate _regulatory norm version_ (DCI 2006 + amendments) from _operational body_ (NDC/DARB) so that norm changes and org changes are independent. (See Assumption A1.)

**Finding 3 — Decisions are not binary; the EC uses a fixed vocabulary of outcomes.** From the minutes, every case resolves to one of a small, repeatable set of EC outcomes (clean approval; approval on undertaking; partial/restrained approval; ask-compliance; not-granted-pending-rectification; withdrawal/stoppage). This vocabulary is the backbone of the **Decision Logic** and the **Approval Matrix** (Deliverables 03 & 06), and it is what makes the workflow automatable rather than free-text.

---

## 4. The 11 Canonical States ↔ Real Process (reconciliation map)

The canonical states in your prompt map cleanly onto the statutory pipeline in `Regulation.md` and the operational reality in the EC minutes:

| Canonical state      | Real-world equivalent (source)                                                                         | Owning body            |
| -------------------- | ------------------------------------------------------------------------------------------------------ | ---------------------- |
| Draft                | Institution prepares Form 1/2/3 + annexures                                                            | Applicant / Consultant |
| Submitted            | Application received by Central Government (Reg. 7/14/20)                                              | Applicant → Govt       |
| Under Scrutiny       | Govt forwards to Council; **technical scrutiny** (Reg. 8/15/21; time-schedule stage 2–3)               | Scrutiny Officer (NDC) |
| Inspection Scheduled | Council orders physical inspection/assessment; Assessor + Observer assignment                          | Case/Scrutiny Officer  |
| AI Inspection        | **DantaDrishti** on-site video capture & auto-assessment (new automation layer)                        | Assessor (AI-assisted) |
| AI + Observer        | Observer verifies/co-signs AI findings on site (the "joint" in _Joint Assessment_)                     | Assessor + Observer    |
| Assessor Review      | Assessors finalise & sign **Joint Assessment Report** within 24h/midnight rule (proforma note)         | Assessor               |
| EC Review            | **Expert Committee** scrutinises report, issues deficiency list + recommendation (minutes)             | Expert Committee       |
| Government Decision  | Council's final recommendation → Central Government (Reg. 9/16/22; time-schedule stage 5)              | Government Authority   |
| Letter of Intent     | Govt issues **LOI** with conditions; college accepts + furnishes bank guarantee (Reg. 10/17/23)        | Government Authority   |
| Letter of Permission | Govt issues **LOP** (Reg. 10/17/23; time-schedule stage 6)                                             | Government Authority   |
| Approved             | LOP/Recognition Letter/Approval Order issued and recorded; (for recognition: Reg. 9, Dentists Act 16A) | System / Govt          |

A **Compliance Verification** sub-loop (Workflow Type 7) can re-enter the machine at _Inspection Scheduled_ from _EC Review_ or _Government Decision_ whenever deficiencies must be re-verified on site. This is modelled explicitly in Deliverable 03.

---

## 5. Gap Analysis (information present vs. needed to build)

| Area                             | Present in documents                                                    | Gap / not specified                                                                                                                                       | Treatment                                                             |
| -------------------------------- | ----------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| Process stages & statutory dates | Yes — full time-schedule, all stages                                    | —                                                                                                                                                         | Implemented as SLA timers (Del. 03)                                   |
| The 7 workflow types             | Yes — named & described                                                 | Fine-grained entry/exit criteria per type partly implied                                                                                                  | Reconstructed + flagged (Del. 03)                                     |
| Inspection data points           | Yes — exhaustive proforma                                               | Exact numeric norm for **every** department's equipment list (hundreds of rows) only partially shown in excerpts                                          | Engine is data-driven; norms loaded as master data (A4)               |
| EC decision outcomes             | Yes — observed in minutes                                               | No written rule mapping _deficiency severity → outcome_                                                                                                   | Inferred taxonomy; **needs ratification** (Q3)                        |
| Roles                            | Implied (Inspector/Assessor, Observer, EC, Govt, Principal)             | "Consultant", "Super Admin", "System Administrator", "Compliance Officer", "Case Officer" are **platform roles you listed**, not named in the source docs | Defined from your role list + best practice; flagged (A2)             |
| DantaDrishti AI                  | **Not in any document** — named only in your prompt                     | All capabilities, evidence types, scoring                                                                                                                 | Designed from first principles to map onto the proforma (A3, Del. 06) |
| Digital signature / e-sign       | Proforma requires wet-ink + page-signing; minutes are physically signed | No e-sign vendor named                                                                                                                                    | Designed as pluggable integration (A5)                                |
| Fees / payments                  | Yes — fee schedule (₹ lakh amounts, per workflow)                       | Payment-gateway specifics                                                                                                                                 | Integration designed; amounts as master data (A6)                     |
| Identity of faculty              | Proforma asks DCI Faculty ID, Aadhaar, Form-16, affidavit               | No faculty master DB schema provided                                                                                                                      | Faculty master designed; de-dup across colleges (A7)                  |
| Appeals / personal hearing       | Time-schedule mentions "personal hearing" & "reply/compliance"          | Hearing workflow not detailed                                                                                                                             | Modelled as a review sub-state; flagged (Q5)                          |

---

## 6. Assumptions Register

| ID      | Assumption                                                                                                                                                                                                          | Impact if wrong                     |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------- |
| **A1**  | The platform serves the **NDC/DARB** regime operationally while applying **DCI 2006** norms; both must coexist (norm-version vs body decoupled).                                                                    | Data model & rule-versioning change |
| **A2**  | Your 12-role list is the authoritative role set; source-doc actors (Principal/Dean, Inspector, Observer, EC member, Govt official) map onto it as shown in Del. 04.                                                 | Permission matrix changes           |
| **A3**  | "DantaDrishti" is a **new AI video-inspection capability** to be built/integrated; it augments — does not replace — the human Assessor + Observer, consistent with the statutory "physical inspection" requirement. | AI scope & legal validity           |
| **A4**  | Numeric norms (areas, counts, bed numbers, equipment quantities) are **configuration/master data**, versioned by regulation amendment and parameterised by intake (50/100) and course (BDS/MDS/Para-Dental).        | Engine rule loading                 |
| **A5**  | Statutory documents may be issued under **digital signature**; wet-ink remains a fallback.                                                                                                                          | Integration + legal                 |
| **A6**  | Application/inspection/recognition **fees** are charged per the regulation's fee schedule and collected via an online gateway; government colleges are exempt (per the fee letters).                                | Payment module                      |
| **A7**  | A **faculty is a single national entity** (keyed by DCI Faculty ID/Aadhaar) usable to detect the same person being shown at two colleges ("ghost faculty").                                                         | Fraud-detection logic               |
| **A8**  | "Inspection Scheduled → AI Inspection → AI + Observer → Assessor Review" represents **one physical visit** instrumented by AI, not four separate visits.                                                            | Scheduling & cost model             |
| **A9**  | Renewal/Periodic reuse the **same proforma** with purpose-flagged thresholds (supported by the proforma's purpose tick-boxes).                                                                                      | Reuse vs separate forms             |
| **A10** | Bank guarantee, Essentiality Certificate, University Affiliation validity are **gating documents** whose expiry blocks progression.                                                                                 | Validation gates                    |

---

## 7. Clarification Questions (to confirm before build)

| ID     | Question                                                                                                                                                                                                | Why it matters                              |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------- |
| **Q1** | Is the operating regulator the **NDC/DARB** (per the minutes) and should all UI/letters use NDC branding, with DCI 2006 cited only as the norm source?                                                  | Branding, letter templates, legal citations |
| **Q2** | Should **DantaDrishti AI** findings be **advisory only** (Assessor must confirm each) or **auto-binding** for objectively countable items (e.g., dental-chair count) with human override on exceptions? | Determines legal weight & override UX       |
| **Q3** | Can you ratify the **deficiency-severity → EC-outcome** mapping in Del. 06 (what makes a deficiency "gross" enough to restrain seats vs. accept on undertaking)?                                        | Core decision automation                    |
| **Q4** | Are there **separate proformas** for MDS, Pre-PG and each Para-Dental course (Dental Mechanic, Hygienist, DORA), or is it one parameterised proforma? We have only the BDS proforma.                    | Form library scope                          |
| **Q5** | What is the exact **personal-hearing / appeal** procedure when an applicant disputes a deficiency?                                                                                                      | Adds a review sub-workflow                  |
| **Q6** | Who holds **final approval authority** inside the platform — does the government decision get recorded by a Government Authority user, or is it ingested from an external government system?            | Integration vs in-app approval              |
| **Q7** | Required **retention period** for audit/evidence (proforma says retain signed copy 6 months; video evidence may need longer)?                                                                           | Storage & archival policy                   |
| **Q8** | Should the seven workflows be **selectable by the applicant** at Draft, or **derived** from the application type + institution status?                                                                  | Intake UX & routing                         |

---

## 8. How the 7 Workflows Were Reconstructed (not summarised)

Rather than describing each document in isolation, the workflows below were assembled by cross-referencing **(a)** the statutory pipeline & dates in `Regulation.md`, **(b)** the inspection data points in the proformas, and **(c)** the _observed live behaviour_ of each workflow in the EC minutes. The result is one unified state machine with per-workflow variations:

| #   | Workflow                                | Statutory anchor        | Seen live in minutes as                           |
| --- | --------------------------------------- | ----------------------- | ------------------------------------------------- |
| 1   | Establishment of New College / first PG | Reg. 5–10; Act §10A     | Items 1–3 ("compliance may be asked")             |
| 2   | Increase of BDS/MDS seats               | Reg. 6, 8; 18–24        | Items 7–8 ("increase 40→50") + Item 6 restoration |
| 3   | Renewal of BDS/MDS                      | Reg. 11                 | Items 4–5 (renewal on undertaking)                |
| 4   | Recognition of BDS/MDS                  | Reg. 9; Act §16A        | PMS Dental (recognition of Dental Mechanic)       |
| 5   | Pre-PG inspection                       | Reg. 6(2)(hh); MDS Regs | Items 9–20 (starting of MDS)                      |
| 6   | Periodic inspection                     | Reg. 11A; Act §16A      | Item 20 (Periodic UG+PG, Rajas Dental)            |
| 7   | Compliance Verification                 | Reg. 8(2)               | Jodhpur "Joint **Verification** Assessment"       |

Full per-workflow trigger/application/scrutiny/inspection/review/decision/output mapping and the comparison matrix are in **Deliverable 03**.

---

_End of Deliverable 00. Continue to `01_BRD_Business_Requirements.md`._
