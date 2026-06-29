# Dental College Approval Portal — Complete Blueprint

> Source-of-truth analysis of every document in `medical/` & `medical-docs/`, mapped into
> end-to-end portal flows, AI video-inspection design, data models, and edge cases.
>
> **Documents studied**
> 1. `Dental_council_of_India_Establishment_of_New_Dental_Colleges_Regulations_2006.pdf` (40 pp, with 1st–13th Amendments)
> 2. `requirement for establishment of a new dental college.pdf` (Reg 5–11A extract)
> 3. `Inspection proforma/IP-BDS-Recognition_-50_Seats.doc` & `IP-BDS-Recognition_-_100_Seats.doc`
> 4. `Types_of_Inspections-PPT.pptx` (7 inspection types)
> 5. `draft minutes-21.05.2026.docx` + `recommendations- expert commttee-21-5-2026.doc` (DARB meeting — 24 real cases & decisions)

---

## 1. Actors & Statutory Bodies

| Actor | Role in portal |
|---|---|
| **Applicant (Society/Trust/University/State Govt/Autonomous body)** | Eligible under Reg 6(1)(a–e). Submits Form 1/2/3 schemes, fees, documents, compliance replies |
| **College (Dean/Principal)** | Fills inspection proforma, records AI video walkthrough, signs undertakings |
| **Inspector / Assessor (×2, different states)** | Joint Assessment Report; physically/virtually verifies every proforma claim; signs every page |
| **Virtual Observer (AI-era role)** | Reviews the AI-analysed walkthrough video, generates/validates the Show-List, countersigns AI verdict |
| **Scrutiny Committee of Experts** | Pre-board technical scrutiny of assessor reports |
| **DARB (Dental Assessment & Rating Board)** | Board that deliberates each case and decides: approve / conditional / compliance window / defer / reject / initiate withdrawal |
| **UGPGDEB (UG & PG Dental Education Board)** | Consulted before major decisions (seat changes, withdrawal of recognition) |
| **DCI / NDC Secretariat** | Receives applications, allocates assessors, issues deficiency memos |
| **Central Government (MoHFW)** | Issues Letter of Intent (LOI), Letter of Permission (LOP), final orders; hears applicants |
| **University** | Affiliation (Form 5) via Local Inquiry Committee, valid for full course duration |
| **State Government** | Essentiality Certificate (Form 4), feasibility certificate for seat increase (UG only) |
| **Admin** | Portal super-admin: users, audit logs, master data |

---

## 2. Regulatory Foundation (DCI Regulations 2006, as amended)

### 2.1 Eligibility — Reg 6
- Eligible: State Govt/UT, University, Govt-promoted autonomous body, registered Society (1860 Act), public religious/charitable Trust (Trust Act 1882 / Wakf Act 1954).
- Dental education must be an objective of the applicant body.
- Must complete the college **within 4 years** of permission.
- **Land**: ≥ 5 acres single contiguous plot, owned or Govt lease ≥ 30 years.
- **No students admitted** before permission.
- Owns a **dental clinic with ≥ 10 chairs** (Annexure II specs).
- Phased expansion provisions per Annexures III & IV.

### 2.2 Built-up area (phased) — Reg 6(2)(c)
| Admissions | 1st year | 3rd year |
|---|---|---|
| 50 | 30,000 sq ft | 50,000 sq ft |
| 100 | 60,000 sq ft | 100,000 sq ft |

Hostels (separate boys/girls blocks) + staff quarters for **50% of strength** on the same plot, over and above the built-up area.

### 2.3 Dental chair ramp-up — Reg 6(2)(k)
| Year | 50 seats | 100 seats |
|---|---|---|
| 1st | 20 | 25 |
| 2nd | 50 | 100 |
| 3rd | 100 | 200 |
| 4th yr + internship | 125 | 250 |

### 2.4 Hospital / Medical-college attachment — Reg 6(2)(h) ⚠ key inspection rule
Original 2006 rule (3 alternatives):
1. Own & manage a **General Hospital ≥ 100 beds** (Annexure I profile) **in the campus**, with pre/para-clinical teaching; **or**
2. Proximity to an MCI/NMC-recognised **Medical College** + training undertaking; **or**
3. **Tie-up ≥ 5 years with a Govt General Hospital ≥ 100 beds within 10 km radius**, extendable until the college has its own 100-bed hospital on premises.

**4th Amendment (22.5.2012)** — substituted: attach with a Govt/Private **Medical College within 10 km by road** (distance physically verified, e.g. car/taxi meter), evidence of training facilitation, MOU 5-year validity. **Not more than one dental college per medical college** (and vice-versa).

**11th Amendment (5.7.2017)** — distance **relaxable up to 30 km** only if the applicant owns & manages a 100-bed General Hospital (Annexure I) in the campus. Same relaxation applies to MDS Oral & Maxillofacial Surgery permission.

> Portal rule: geo-compliance check = `medicalCollegeDistanceKm ≤ 10` OR (`≤ 30` AND `ownsCampus100BedHospital`). Inspector must record physically-measured road distance + evidence.

### 2.5 Annexure I — the 100-bed General Hospital profile
- 24h emergency + critical care. Bed split: General Medical 30, General Surgical 30 (≥5 reserved for OMFS per proforma), Private 9, Maternity 15, Paediatric 6, ICU 4 (4%), Critical care 6 (6%).
- BIS norms: **20 sq m/bed**; 40% inpatient / 35% outpatient / 25% support areas.
- Manpower: 12 categories of medical staff (Gen Surgery 2, Gen Medicine 2, OBG 2, ENT 2, Paeds 2, Anaesthesia 2, Ortho 2, Pharmacologist 1, Radiologist 1, GDMO 1, Community Medicine 1, Hospital Admin 1), Nursing (Matron 1, Sister-in-charge 6, OT 6, General 20, Labour-room 4), paramedical, engineering, administrative cadres.

### 2.6 Annexure II — Dental chair specs
- **Examination chairs**: ≥165 kg, semi-electrical up/down, spittoon, 2-intensity light, autoclavable tray.
- **Treatment chairs**: fully electrical, ≥180 kg, 3-way syringe, AR control, micromotor, scaler/light-cure, suction.
- **PG chairs**: programmable, ≥200 kg, assistant console, 4-handed dentistry, intra-oral camera-ready.

### 2.7 Annexure III/IV — Phased minimum staffing
- 50 seats: Year 1 → Prof 2*, Reader 2, Lecturer 10 … from Year 3 → Prof 6, Reader 11, Lecturer 30 (*incl. Principal).
- 100 seats: Year 1 → Prof 2*, Reader 3, Lecturer 16 … from Year 3 → Prof 6, Reader 13, Lecturer 40.
- Each of the 9 dental departments headed by a Professor.
- Medical teaching staff (if not med-college-attached): Anatomy, Physiology, Biochem (Yr I), Pharmacology, Gen Path, Micro (Yr II), Gen Medicine, Gen Surgery, Anaesthesia (Yr III) — Reader 1 + Lecturers 1–4 each.

### 2.8 Fees (2008/2009 MoHFW revisions; Govt colleges fully exempt)
| Purpose | Fee |
|---|---|
| New dental college (Form 1) | ₹6,00,000 (regn + scrutiny + 3 inspections) |
| Increase of BDS seats (Form 3) | ₹3,00,000 |
| Fresh MDS course (Form 2) | ₹3,00,000 / speciality |
| Increase of MDS seats | ₹3,00,000 / speciality |
| Renewal/verification inspection | ₹1,00,000 (+ yearly fee) |
| Recognition inspection | ₹2,00,000 |
| Yearly fee (recognised colleges) | ₹50,000 |
| PG Diploma start / recognition / compliance | ₹3L / ₹2L / ₹1L |

### 2.9 Performance Bank Guarantees (Scheduled commercial bank, favour of Council, full course duration; State Govt exempt with plan-budget undertaking)
| Case | Guarantee |
|---|---|
| Establishment — 50 seats | ₹100 lakh |
| Establishment — 100 seats | ₹200 lakh |
| BDS seat increase up to 50 | ₹50 lakh |
| BDS increase 50 → 100 | ₹100 lakh (1 crore) |
| PG Degree start | ₹60 lakh |
| PG Diploma start | ₹40 lakh |
| PG Diploma seat increase | ₹3 lakh / seat |
| PG Degree seat increase | ₹5 lakh / seat |
| 2006 transition relaxations (area / hospital attachment) | ₹100 lakh each, 1-yr validity |

### 2.10 Statutory time schedule (8th Amendment, 11.3.2016)
**BDS (establishment / UG seat increase / renewal):**
| Stage | Last date |
|---|---|
| Application window to Central Govt | **15 Jun – 7 Jul** |
| Forwarded to Council | 31 Jul |
| Technical scrutiny + DCI recommendation | 31 Dec |
| Applicant compliance + personal hearing | within 2 months, ≤ 31 Jan |
| Final DCI recommendation | 30 Apr |
| **Letter of Permission by Central Govt** | **31 May** |
| Academic session starts | 1 Aug |
| Last admission (stray vacancies) | 15 Sep |
| Renewal application to DCI | by 31 Jul |

**MDS (higher course / PG seat increase / renewal):** window 15 Mar – 7 Apr → forward 30 Apr → scrutiny 15 Oct → compliance ≤ 15 Nov → final 31 Jan → LOP 28 Feb → session 1 May → last admission 31 May; renewal by 30 Apr.

### 2.11 Lifecycle of permission
- LOI → conditions accepted + bank guarantee → **formal permission valid 1 year** → **yearly renewal** (Reg 11/24, six months before session, verified annual targets) → continues until phased expansion complete **and** first batch reaches final-year exams → **Recognition** u/s 10(2) → **Periodic inspection every 5 years**.
- **Reg 11A (9th Amendment)**: on EC/Visitor report of non-compliance → recommend **withdrawal of recognition u/s 16A** and/or **stoppage of admissions**, after opportunity of hearing. (NDC-era equivalent: **u/s 25(1)(f) NDC Act 2023** per DARB minutes.)

---

## 3. The 7 Inspection Types (PPT + minutes)

| # | Type | Trigger | Focus |
|---|---|---|---|
| 1 | **Establishment / PG-start** | New college or first PG course | Land, building, hospital support, staff, equipment, basics |
| 2 | **Seat increase (BDS/MDS)** | Form 3 application | Teachers, patients, space, capacity for the *proposed* intake |
| 3 | **Renewal** | Yearly, until first batch graduates | Continued conformity; admissions blocked without it |
| 4 | **Recognition** | First batch at final exams | First batch quality, clinical work, teaching |
| 5 | **Pre-PG** | First-time PG opening | Department, PG staff, clinical workload, PG facilities |
| 6 | **Periodic** | Every 5 years for recognised colleges | Continued standards |
| 7 | **Compliance verification** | After deficiency memo | Only the previously-flagged deficiencies |

---

## 4. End-to-End Approval Flows (state machines)

### 4.1 New College Establishment (Form 1)
```
DRAFT → FEE_PAID(₹6L) → SUBMITTED(15 Jun–7 Jul) → CG_COMPLETENESS_CHECK
  ├─ incomplete → RETURNED_WITH_FEE (terminal)
  └─ complete  → FORWARDED_TO_COUNCIL(≤31 Jul) → TECHNICAL_SCRUTINY
      → INSPECTION_SCHEDULED (2 assessors, different states)
      → AI_VIDEO_WALKTHROUGH (show-list issued → college records → AI analyses)
      → OBSERVER_REVIEW → JOINT_ASSESSMENT_REPORT
      → EXPERT_SCRUTINY → DARB_REVIEW
          ├─ deficiencies → DEFICIENCY_MEMO(10-day window) → COMPLIANCE_SUBMITTED
          │      → COMPLIANCE_VERIFICATION_INSPECTION → DARB_REVIEW (loop)
          ├─ defer → UGPGDEB_CONSULTATION → DARB_REVIEW
          └─ recommend → DCI_RECOMMENDATION(Annexure V, ≤30 Apr)
      → CG_DECISION
          ├─ LOI_ISSUED → conditions accepted + BANK_GUARANTEE(₹100L/₹200L)
          │      → PERMISSION_ISSUED(LOP ≤31 May, valid 1 yr)
          └─ REJECTED (reasons recorded; scheme returned)
PERMISSION_ISSUED → yearly RENEWAL until 4-yr phased build-out + first batch final exams → RECOGNITION
```

### 4.2 Seat Increase (Form 3) — *must show full history*
Qualifying gates (Reg 19): existing course **recognised**, current-intake norms already met, norms met for the **desired** intake, State feasibility certificate (UG only — not required for PG since 12th Amdt), University permission for the higher intake, financial provision.
```
DRAFT → ELIGIBILITY_GATE (college must be Recognised; pulls FULL history)
 → FEE_PAID(₹3L) → SUBMITTED → ... same pipeline ...
 → DARB outcomes seen in minutes:
    • APPROVED + bank guarantee (AME's Raichur: 40→50, ₹50L BG, → UGPGDEB)
    • NOT CONSIDERED at this stage + negative recommendation (Al Ameen: gross deficiencies)
    • RESTORATION rejected, intake capped at current 50 (Maharana Pratap 50→100)
```
**Portal requirement:** the case file must surface the college's complete prior record — every earlier application (type, year, decision, dates), every inspection (date, assessors, score, deficiencies), compliance history, guarantees furnished, fire/safety & affiliation validity — as a timeline beside the new request.

### 4.3 Renewal (yearly)
```
APPLY(6 months pre-session; BDS ≤31 Jul / MDS ≤30 Apr) → VERIFICATION_INSPECTION
 → DARB → typical outcome: CONDITIONAL APPROVAL for ONE batch only
   + PRINCIPAL'S UNDERTAKING that remaining deficiencies will be fixed
   (violations ⇒ admissions irregular, action under NDC Act 2023)
No renewal ⇒ NO admissions for next batch.
```

### 4.4 Recognition / Pre-PG / Periodic
- Recognition: full proforma inspection (the 50/100-seat IP-BDS proforma) when first batch reaches finals.
- Pre-PG: department-level inspection (space, PG chairs, clinical workload/day, publications ≥30 points for PG guides, library back-volumes).
- Periodic: every 5 years; failure cascade ⇒ compliance window ⇒ withdrawal initiation (Rajas case: fabricated records → initiate withdrawal u/s 25(1)(f) + stop admissions + State Govt relocates enrolled students).

### 4.5 Decision vocabulary (from DARB minutes — encode as enums)
`APPROVED` · `APPROVED_WITH_UNDERTAKING` · `APPROVED_WITH_BANK_GUARANTEE` · `COMPLIANCE_WINDOW_3D` (MDS) · `COMPLIANCE_WINDOW_10D` (UG establishment) · `DEFERRED_TO_UGPGDEB` · `NOT_CONSIDERED_THIS_STAGE` (intake capped) · `REJECTED_NEGATIVE_RECOMMENDATION` · `WITHDRAWAL_INITIATED` · `PENDING_POLICY_CLARIFICATION` (e.g. name-change NOC has no statutory provision)

---

## 5. Inspection Checklist (from IP-BDS proformas — drives the AI Show-List)

### Sections in statutory order
1. **Requisite permissions** — Essentiality Cert (no./date/validity), University affiliation (current year!), society/trust registration.
2. **Medical college attachment** — NMC approval, MOU (5-yr prospective), **road distance physically verified**; 1:1 dental↔medical exclusivity.
3. **Hospital (if no attachment)** — 100 beds per Annexure I split, 20 sq m/bed, ICU 4 + critical 6, manpower roster, **≤10 km verified**.
4. **Clinical material** — daily NEW patients: 50-seat ⇒ 75–100/day; 100-seat ⇒ 100–150/day; ≥30 OPD/day to begin (Form 4); registration-desk vs department census must match.
5. **Land & infrastructure** — 5 acres contiguous, completion certificate, STP, bio-waste, **Fire & Safety cert (annual)**, AERB for radiology, CCTV functional.
6. **Dental teaching staff** — 9 departments, phased Prof/Reader/Lecturer counts, DCI Faculty UID, Aadhaar, Form 16, salary proof, biometric attendance, <1 yr experience not counted, presence during inspection.
7. **Medical teaching staff** (non-attached colleges) — Annexure IV table.
8. **Non-teaching staff** — 170 (100-seat) / 105 (50-seat) across 30 categories.
9. **Central library** — 8,000/4,500 sq ft; ≥5 titles ×10/5 volumes per speciality; 1 national + 1 international journal per dental speciality + medical subjects; 5-yr back volumes; 50% print; e-consortium.
10. **Dental chairs & equipment** — total 200/100 electrical chairs; per-department chair & equipment minimums:

| Department | Chairs (100) | Chairs (50) | Signature equipment |
|---|---|---|---|
| Prosthodontics | 34 | 17 | casting machine, porcelain furnace, 50/25 phantom heads, acrylizers |
| Conservative & Endo | 34 | 17 | RVG, apex locators, endo motor, intra-oral X-ray, 60/30 phantom tables |
| Oral & Maxillofacial Surgery | 30+5 | 15+3 | extraction/impaction kits, emergency tray, O₂ cylinders, pulse oximeter |
| Periodontology | 34 | 17 | soft-tissue laser, electrocautery, surgical motor |
| Orthodontics | 18 | 9 | OPG+cephalostat, typodonts, spot welder, pressure moulding |
| Paediatric Dentistry | 20 | 10 | pedo RVG, intra-oral camera, pedo forceps sets |
| Oral Medicine & Radiology | 12 | 6 | OPG, CBCT, lead aprons, AERB-certified units, automatic developers |
| Public Health Dentistry | 16 | 8 | **Mobile Dental Van (2 chairs)**, portable units, satellite clinics |
| Oral Pathology | 2 | 1 | 40/20 microscopes, microtome, histopathology room, trinocular reporting station |

11. **Hostels/amenities** — 50% intake, not shared with other institutions; exam hall 250/125; auditorium 500/400; cafeteria; sports.
12. **Statutory committees** — Anti-ragging, Ethics (registered), POSH/Sexual-harassment, Tobacco Cessation Centre (2018 guidelines), NAAC, NIRF participation.
13. **Declaration** — both inspectors + Dean sign **every page**; "physically verified" attestation; submission within 24h / digital by midnight of last day; copy retained 6 months.

---

## 6. AI Video Inspection (DantaDrishti) — anti-corruption design

**Problem:** physical inspections are corruption-prone (Rajas case: staged patients, hospital shown 16 km away then claimed on-campus, court orders instead of certificates).

**Solution pipeline:**
```
1. ALLOCATE   DCI allocates inspection → portal issues a time-boxed window +
              assigns a Virtual Observer (random, different state).
2. SHOW-LIST  AI generates the ordered "to-show" script from workflow + intake +
              proforma claims: every zone, item, minimum count, and the evidence
              gesture required (e.g. "pan slowly across UG clinic — all 100 chairs
              in one continuous shot", "walk from college gate to attached hospital
              by road — GPS track records the distance", "show Fire & Safety
              certificate close-up — OCR validates expiry date").
3. RECORD     Dean/faculty records the continuous walkthrough in the portal
              (geo-tagged, timestamped, no pause-splicing; offline-capable).
4. DETECT     Frame-level object detection (YOLO server / COCO-SSD browser):
              dental_chair, hospital_bed, person/faculty, radiology, sterilisation,
              library, mobile_van … running peak-count per requirement.
5. ANOMALY    Anomaly Sentinel cross-checks proforma claims vs detected counts
   SENTINEL   (>40% shortfall = critical, 30–40% = major), census vs OPD register,
              GPS distance vs declared distance, certificate OCR vs validity dates,
              duplicate-frame / loop detection (same chairs shown twice).
6. SCORE      Weighted compliance score → provisional verdict
              (Recommended / Conditional / Deficient).
7. OBSERVER   Virtual Observer replays video with overlay, accepts/overrides each
              checklist line, signs. Disagreement with AI is recorded.
8. REPORT     LLM drafts the Joint Assessment narrative + deficiency memo with
              clause references; immutable hash; goes to Expert Scrutiny → DARB.
```
**Integrity controls:** continuous single-take enforcement, GPS+time watermark, random ad-hoc "show me X again" prompts injected by observer, frame-hash chain, faculty face-match against DCI UID roster, patient-census spot interviews scheduled at random timestamps.

---

## 7. Edge Cases Catalog (every one seen in the DARB minutes → portal behaviour)

| # | Edge case | Portal handling |
|---|---|---|
| 1 | **Seat increase / restoration / renewal** (anything except new establishment) | Case file auto-loads college 360° history: all prior applications, inspections, decisions, deficiencies, guarantees — each with dates |
| 2 | Fraudulent documentation (court order in lieu of EC/vouchers) | Flag `FRAUD_SUSPECT`; document-type validation; escalation to withdrawal track |
| 3 | Patient-record mismatch (desk census ≠ dept register; staged patients) | Anomaly Sentinel census cross-check; random timestamp interviews |
| 4 | Hospital distance misrepresentation (16 km shown as on-campus) | GPS-tracked walk/drive segment in show-list; distance auto-computed |
| 5 | Medical college >10 km (all 6 Tirumala MDS cases) | Geo-compliance gate: ≤10 km, or ≤30 km + own campus 100-bed hospital |
| 6 | Construction incomplete (floors under construction) | Phased-area gate vs year (30k/60k → 50k/100k sq ft); area evidence in video |
| 7 | Shared hostels/library with other institutions | Exclusivity checklist item; deficiency flag |
| 8 | Faculty absent on inspection days | Biometric + face-match during walkthrough; absence logged per person |
| 9 | Faculty publication inadequacy (<30 points, non-indexed journals) | PG-guide validation rule in Pre-PG workflow |
| 10 | Expired Fire & Safety / lapsed University affiliation (valid 2024-25 but not 2025-26) | Certificate registry with expiry dates; auto-expiry alerts; OCR validation |
| 11 | Non-functional equipment (chairs/casting machine) with PO submitted | "Functional" vs "present" status per item; PO recorded as remediation evidence |
| 12 | Repeat deficiency across applications | `PERSISTENT_DEFICIENCY` flag links identical findings across history |
| 13 | Ragging case reported | Statutory-committee section; auto-flag on any reported case |
| 14 | Compliance windows differ (3 days MDS / 10 days UG) | Workflow-specific SLA timers with countdown + auto-escalation |
| 15 | Govt college exemptions | Fee = 0, bank guarantee replaced by plan-budget undertaking |
| 16 | Name-change NOC (no statutory provision) | `PENDING_POLICY_CLARIFICATION` route to NDC |
| 17 | Withdrawal of recognition (Rajas) | Withdrawal track: UGPGDEB consult → stop admissions → student relocation by State |
| 18 | Restoration rejected → intake capped | Decision writes `intakeCap` back onto college record |
| 19 | Experience from medical-college service counted as dental teaching | Faculty-history validation rule |
| 20 | Biometric attendance not mapped after transfers | Deficiency item; remediation tracked |

---

## 8. Data Model (portal core)

```
College        — code, name, geo(lat/lng), state, status(Permitted|Recognised|UnderInspection|
                 Deficient|Suspended|WithdrawalInitiated), grade, intake, intakeCap, chairs, beds,
                 establishedYear, recognitionValidTill, affiliationValidTill, fireSafetyValidTill,
                 attachment{type: medicalCollege|ownHospital|govtHospitalTieup, name, distanceKm,
                 mouValidTill, nmcApproved}, guarantees[], committees{antiRagging, ethics, posh, tcc}
Application    — no, collegeId, workflowKey(establishment|seat-increase|renewal|recognition|
                 pre-pg|periodic|compliance), form(1|2|3), academicYear, currentIntake,
                 proposedIntake, fee{amount, exempt}, status, timeline[], deficiencies[],
                 compliance[], decision{outcome, conditions, undertaking, bankGuarantee},
                 loi{}, permission{validTill}, historyRef → all prior applications of college
InspectionSession — type(1..7), mode(SelfWalkthrough|Live|Uploaded), showList[], video{},
                 detections[], anomalies[], score, verdict, observerReview{}, reportHash
ShowListItem   — zone, requirementKey, minCount, evidenceType(continuousPan|gpsTrack|
                 docCloseup|faceMatch|interview), clause, status(pending|shown|verified|
                 missing|mismatch)
DeficiencyMemo — items[{section, clause, found, required, severity(critical|major|minor)}],
                 windowDays(3|10), dueAt, complianceStatus
```

---

## 9. Frontend Page Map (dummy-data first)

| Route | Page | Purpose |
|---|---|---|
| `/` `/process` `/workflows*` `/regulations` `/documents` | existing public pages | marketing + statutory reference (extended with 7 inspection types, fees, schedule) |
| `/colleges` | directory | filters, status |
| **`/colleges/:id`** | **College 360°** | full history timeline: applications, inspections, decisions, guarantees, certificate validity, geo-compliance — every entry dated |
| `/dashboard/applications` | case management | per-workflow gates, SLA timers, decision vocabulary |
| **`/dashboard/showlist/:applicationId`** | **AI Show-List** | generated to-show script, item status, evidence types |
| `/inspection` `/walkthrough` | AI video capture | detection overlay (existing, extended) |
| `/dashboard/observer` | Virtual Observer review | video + overlay + per-item accept/override |
| `/dashboard/report/:sessionId` | AI report | score, anomalies, narrative, defects |
| `/dashboard/admin` | admin | users, audit, master data |

Demo personas: applicant, college, inspector, assessor, observer, dci, committee, govt, university, admin.

---

*Generated 11 Jun 2026 from the statutory documents in `medical/`. The 10 km (not 1 km) hospital/medical-college distance is the figure prescribed by Reg 6(2)(h) as amended; the portal encodes 10 km (relaxable to 30 km with an owned campus hospital).*
