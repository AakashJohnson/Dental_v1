# Deliverable 01 — Business Requirement Document (BRD)

**Project:** Dental Council Approval & Inspection Automation Platform
**Source basis:** `Regulation.md`, `Types_of_Inspections.md`, the two BDS inspection proformas, and the NDC/DARB EC minutes. Items not traceable to these are marked (A#) / (Q#) referencing Deliverable 00.

---

## 1. Business Context & Problem Statement

The regulator (operationally the **National Dental Commission / Dental Assessment & Rating Board**, applying the **DCI Regulations 2006**) must, every academic year and within **statutorily fixed dates**, process institutional applications to **establish colleges, start/expand courses, renew, recognise and periodically re-verify** dental education programmes. Each application is decided on the basis of a **physical inspection** that compares hundreds of **Required vs Available** data points across land, building, hospital, clinical material, faculty, library and equipment.

Current pain points evident from the documents:

- **Manual, hand-written proforma** ("Inspector should fill the Available/Remarks column in his/her own handwriting with ink PEN") — non-digital, hard to audit, slow to aggregate.
- **24-hour / midnight submission pressure** with paper logistics.
- **Deficiency tracking is free-text** across EC minutes (Requirement / Deficiency / College Reply / Inspector Observation), making trend analysis and compliance follow-up manual.
- **Hard regulatory deadlines** (e.g., BDS: applications 15 Jun–7 Jul; recommendations by 31 Dec; LOP by 31 May) with no systemic SLA tracking.
- **Fraud surface**: ghost faculty, inflated patient census, mis-stated distances, partial construction shown as complete — all currently checked only by on-the-spot human judgement.

## 2. Vision

A single, auditable, role-based web platform that takes an application from **Draft to Approved**, instruments the physical inspection with the **DantaDrishti AI video-inspection** layer, evaluates compliance automatically against versioned norms, and routes every decision through the Assessor → Expert Committee → Government hierarchy, generating all statutory documents and dashboards.

## 3. Goals & Measurable Objectives

| Goal | Objective / KPI |
|---|---|
| Eliminate paper proforma | 100% of inspections captured as structured data + video evidence |
| Hit statutory deadlines | ≥95% of cases meet each time-schedule milestone; automatic breach alerts |
| Make compliance objective | Every proforma row evaluated by the rule engine with a verdict + evidence link |
| Reduce fraud | Geo-tag/timestamp validation on 100% of distance & attendance claims; ghost-faculty cross-college detection |
| Accelerate EC review | Pre-computed deficiency list + risk score delivered to EC before the meeting |
| Full auditability | Immutable audit trail for every state transition, decision, and document |

## 4. Scope

### 4.1 In scope
- Applicant onboarding and **Form 1/2/3** intake with annexures (per Reg. 4, Forms 1–5).
- Workflow engine for the **11 states × 7 workflow types**.
- Digital inspection proforma (parameterised by intake & purpose) + **DantaDrishti AI** evidence capture and scoring.
- **Compliance Rule Engine** + **risk scoring** + EC recommendation support.
- Deficiency → compliance → **re-verification** loop (Workflow 7).
- Document generation: Deficiency Letter, Assessment Report, Compliance Report, EC Recommendation, **LOI**, **LOP**, Recognition Letter, Approval Order.
- Fee collection (per fee schedule), digital signature, notifications, dashboards & statutory reports.
- Master data: institutions, faculty, norms/versions, fee schedule, geography.

### 4.2 Out of scope (unless confirmed)
- Student admission/counselling system (the time-schedule references counselling, but it is a separate downstream process) (Q8).
- Examination/result systems of universities.
- Accounting/ERP beyond fee capture.
- The internal workings of any external **government decision system** if decisions are ingested rather than recorded in-app (Q6).

## 5. Stakeholders (business view)

| Stakeholder | Business interest |
|---|---|
| Applicant institution (Society/Trust/University/State Govt — Reg. 6) | Obtain/renew permission & recognition |
| Principal/Dean | Accountable signatory for proforma data & undertakings |
| Consultant (A2) | Prepares & submits applications on institution's behalf |
| NDC/DARB Secretariat (Case & Scrutiny Officers) | Intake, scrutiny, scheduling |
| Assessors (formerly Inspectors) | Conduct joint assessment, sign report |
| Observers | Independent verification of assessment/AI findings |
| Expert Committee | Evaluate report, issue deficiencies & recommendation |
| Government Authority | Issue LOI/LOP/Recognition |
| Compliance Officer (A2) | Track deficiencies, re-verifications, audit |
| Super Admin / System Administrator (A2) | Platform configuration, users, norm versions |

(Full responsibilities, permissions and RACI in Deliverable 04.)

## 6. Business Requirements (BR)

| ID | Business requirement | Source |
|---|---|---|
| BR-01 | The system shall accept applications only in the **prescribed forms** with mandatory annexures, and **reject incomplete applications** (Reg. 7(2), 14(2), 20(2): "incomplete applications will be returned"). | Regulation |
| BR-02 | The system shall enforce the **statutory time-schedule** per workflow & course (BDS vs MDS dates differ). | Regulation (schedule) |
| BR-03 | The system shall support all **seven inspection/assessment types**. | Types_of_Inspections |
| BR-04 | Every application decision shall be supported by a **physical inspection/assessment** instrumented and evidenced. | Regulation 8/15/21; proforma |
| BR-05 | The system shall compute **Required vs Available** for every proforma data point and produce a **deficiency list**. | Proformas |
| BR-06 | Norm thresholds shall be **versioned** (DCI 2006 + amendments) and **parameterised by intake & course**. | Both proformas (50 vs 100) |
| BR-07 | The system shall record EC outcomes using the **standard decision vocabulary** (approve / approve-on-undertaking / partial / ask-compliance / not-granted / withdraw-stop). | EC minutes |
| BR-08 | The system shall manage the **deficiency → college reply → re-verification** cycle and link it to the originating case. | EC minutes; Reg. 8(2) |
| BR-09 | The system shall generate and digitally issue all **statutory output documents**. | Regulation + minutes |
| BR-10 | The system shall collect prescribed **fees** and honour **government-college exemptions**. | Fee letters in Regulation |
| BR-11 | The system shall enforce **gating documents** (Essentiality Certificate, University Affiliation, Bank Guarantee, MOU validity) and block progression on expiry. | Proforma "valid upto"; Reg. 10/17/23 |
| BR-12 | The system shall maintain an **immutable audit trail** and support a **6-month+ evidence retention** policy. | Proforma retention note (A7/Q7) |
| BR-13 | The system shall provide **role-based dashboards and statutory reports** to each stakeholder. | Derived |
| BR-14 | The system shall detect **integrity risks** (ghost faculty across colleges, distance/attendance mismatch, census mismatch). | EC minutes observations |

## 7. Regulatory & Compliance Requirements (RC)

| ID | Requirement | Anchor |
|---|---|---|
| RC-01 | Eligibility: applicant must be State Govt/UT, University, autonomous body, registered society, or charitable trust; dental education an objective. | Reg. 6(1)–(2) |
| RC-02 | Land ≥ **5 acres**, contiguous; phased constructed area (50 seats: 30k→50k sq ft; 100 seats: 60k→100k sq ft); ≥60% built before start, 100% before 3rd year. | Reg. 6(2)(c); proforma |
| RC-03 | **100-bed hospital** owned, or **Medical College attachment within 10 km** (relaxable to 30 km if own 100-bed hospital). Not more than one dental college per medical college. | Reg. 6(2)(h)+amendments; proforma II(a) |
| RC-04 | **≥10 dental chairs** (clinic) and phased chair expansion (50 seats → up to 125; 100 seats → up to 250). | Reg. 6(2)(i),(k) |
| RC-05 | **Clinical material**: minimum new patients/day (50 seats: 100; 100 seats: 150) verified at OPD close. | Proforma III + checklist |
| RC-06 | Faculty per department per designation, with **Form-16, affidavit, relieving certificates, Aadhaar, DCI Faculty ID**; staff on notice period not counted. | Proforma VI; checklist 9 |
| RC-07 | **Bank guarantee** per workflow (Establish 50→₹100L/100→₹200L; PG degree ₹60L/diploma ₹40L; seat increase per schedule). | Reg. 10/17/23 |
| RC-08 | **Renewal** application 6 months before session; recommendation by 15 Jun, LOP by 15 Jul (BDS). | Reg. 11; schedule |
| RC-09 | **Recognition** after first batch/clinical readiness; withdrawal/stoppage possible under §16A / Reg. 11A. | Reg. 9, 11A; Act §16A |
| RC-10 | Mandatory institutional compliances: **Fire & Safety, PCB/STP/bio-waste, AERB, CCTV, biometric attendance, anti-ragging, PoSH, NAAC, NIRF participation**. | Proforma checklist 17–29 |
| RC-11 | **Satellite centres**: minimum two within 50 km. | Proforma §II/checklist 18 |
| RC-12 | All documents in **English or certified translation**; report finalised within **24h / digital by midnight** of last inspection day. | Proforma notes |

## 8. Non-Functional Requirements (NFR)

| Category | Requirement |
|---|---|
| **Availability** | 99.5%+ during application/inspection windows; the statutory dates create hard peak loads (Jun–Jul BDS, Mar–Apr MDS). |
| **Performance** | Proforma pages load < 2s; AI scoring of a captured room returns within minutes; dashboards < 3s. |
| **Scalability** | Hundreds of colleges × multiple workflows/year; large video evidence volumes — object storage with lifecycle tiers. |
| **Security** | Role-based access control; encryption at rest & in transit; PII (Aadhaar, faculty data) protection; signed-URL access to evidence. |
| **Auditability** | Append-only audit log of every transition/decision/document/override; tamper-evident. |
| **Evidence integrity** | Video evidence geo-tagged, timestamped, hash-sealed; chain-of-custody preserved. |
| **Configurability** | Norms, fees, forms, SLA dates, decision rules editable as versioned master data without code change. |
| **Mobility / field use** | Inspector/Observer capture works on mobile (campus visit), tolerant of intermittent connectivity with later sync (A8). |
| **Localisation** | English primary; certified-translation handling for source documents. |
| **Interoperability** | Pluggable integrations: government system, e-sign, SMS/email, payment, maps/GIS, AI services. |
| **Retention/Archival** | Configurable retention (≥6 months for signed reports; longer for video) with legal hold. |
| **Accessibility** | WCAG-aligned portals for applicants and officers. |

## 9. Success Criteria

- A complete case (any of the 7 workflows) can be executed end-to-end in the platform with no paper, producing a digitally-signed statutory output and a full audit trail.
- The EC receives, for each case, a **pre-computed deficiency list + risk score + evidence links** before its meeting.
- 100% of distance/attendance/census claims carry **geo-tag/timestamp evidence**.
- All statutory deadlines are tracked with **automated breach alerts**.

---

*End of Deliverable 01. Continue to `02_FRS_Functional_Requirements.md`.*
