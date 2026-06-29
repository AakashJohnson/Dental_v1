# Gap Analysis — Specification vs. Implementation

**Audit date:** 2026-06-16
**Spec basis:** `docs/files/00…06` (authoritative)
**Implementation audited:** `backend/` (Node/Express + MongoDB), `frontend/` (React/Vite), `detection-service/` (FastAPI + YOLO/mock), seed master data
**Scope:** Assessment only — no code was modified.

> Verdict legend: **✅ Implemented** · **🟡 Partial** · **❌ Missing**

---

## 1. Specification summary (authoritative)

| Doc | Content |
|---|---|
| 00 Master Index | 7 source docs reverse-engineered; **11/12 canonical states**; 7 workflows; assumptions A1–A10, clarifications Q1–Q8. |
| 01 BRD | Business + regulatory requirements (BR-01…14, RC-01…12); NFRs; statutory deadlines; fraud surface. |
| 02 FRS | 16 modules A–P with FR IDs; workflow engine, DantaDrishti AI (FR-AI-1…12), compliance rule engine (FR-CRE-1…7), review/decision, WF7 loop, fees, audit, MDM. |
| 03 Workflow & State Machine | 12-state machine; per-state spec; **7 workflows**; comparison matrix; **state-transition matrix**; **EC approval matrix (decision vocabulary)**; rejection/escalation/exception flows. |
| 04 Roles/RACI | **12 roles**; role-permission matrix (C/R/U/A/X); RACI by activity; approval hierarchy; segregation of duties; escalation. |
| 05 Architecture/Data | Service decomposition (Workflow/Compliance/AI/DMS/…); site map; **entity model (NormSet/NormRule, EvidenceCustody, DeficiencyItem, ReviewDecision, Undertaking…)**; reporting framework. |
| 06 Compliance & DantaDrishti | Proforma-as-rule-table; **7 rule types**; deterministic scrutiny validations; AI inspection logic; **risk-scoring (minor/major/gross/integrity)**; **engine→EC recommendation logic**; exception management. |

---

## 2. Implementation inventory

| Layer | What exists |
|---|---|
| **Backend stack** | Express 4 + Mongoose 8, JWT auth (`middleware/auth.js`), RBAC (`middleware/roles.js`), Multer uploads, Helmet/CORS/rate-limit. ESM. |
| **Routes** | auth, public, workflows, colleges, applications, documents, inspections, proforma, admin (mounted in `app.js`). `videoAnalysis.routes.js` exists but is **not mounted**. |
| **Models** | Application, College, User, Workflow, EquipmentRequirement, Document/DocumentType/DocumentFamily, InspectionSession, InspectionEvent, InspectionEvidence, InspectionProforma, Regulation, AuditLog, SiteContent, VideoAnalysis. |
| **Services** | scoring, application-workflow, ai-analysis, ai-application-review, geo-compliance, geocode, detectionClient, observer-allocation, certificate, compliancePdf, report, llm (Ollama), audit, sequence, storage. |
| **Compliance config** | `config/proforma-spec.js` (intake-parameterised proforma rule spec); `services/scoring.service.js` (equipment weighted score). |
| **Detection service** | `POST /api/detect` per-frame YOLOv11n/mock; COCO→requirement map; `app/scoring.py` (duplicate of Node scoring). |
| **Frontend** | Public site + role-aware `/dashboard` (`lib/roles.js`); inspection walkthrough/recorder; observer review; proforma; admin panel; reports. Demo-data engine on by default. |
| **Seed master data** | 7 workflows, equipment requirements, regulations, document types, demo users (10 roles). |

---

## 3. Gap-analysis tables

### 3(a) The 7 workflows

| # | Workflow (spec) | Status | Evidence / notes |
|---|---|---|---|
| 1 | Establishment of New College / first PG | 🟡 | Seeded `establishment`; no-prerequisite create path. Full-proforma + LOI/LOP path exists, but no "≥60% built before start" gate, no phased construction logic. |
| 2 | Increase of BDS/MDS seats | 🟡 | Seeded `seat-increase`; `getSubmissionReadiness` enforces `proposedIntake > currentIntake`. **No higher-intake threshold re-evaluation; no partial/restrain-seats outcome.** |
| 3 | Renewal of BDS/MDS | 🟡 | Seeded `renewal`; prerequisite Permitted/Recognised. No carry-forward profile, no "approve-on-undertaking" outcome, no bank-guarantee revalidation. |
| 4 | Recognition of BDS/MDS | 🟡 | Seeded `recognition`. No first-batch/clinical-readiness focus; recognition shares the generic flow. |
| 5 | Pre-PG inspection | 🟡 | Seeded `pre-pg`. **No per-specialty parallel assessment** (spec: MDS items 9–20 in parallel, each with own deficiency list). |
| 6 | Periodic inspection | 🟡 | Seeded `periodic`. No 5-yearly system-initiation/scheduling; **no UG+PG-together scope; no stoppage/withdrawal outcome**. |
| 7 | Compliance Verification | 🟡 | `Deficiency Raised`/`Compliance Submitted` states + `compliance` workflow exist, **but no re-verification re-entry to Inspection Scheduled, no resolved-vs-outstanding delta, no link of re-assessment to source case.** |

**Summary:** All 7 are present as **catalog entries with prerequisite gating** (`PREREQUISITE_STATUS`), but per-workflow *behavioural* differentiation is largely **Partial/Missing** — they execute one undifferentiated status flow.

### 3(b) The 12 canonical states & transitions

Implementation states (`Application.APPLICATION_STATUS`, ~21 values) are a **divergent superset**.

| Canonical state (spec 03) | Status | Implementation mapping |
|---|---|---|
| Draft | ✅ | `Draft` |
| Submitted | ✅ | `Submitted` (`submitApplication` enforces completeness + fee) |
| Under Scrutiny | ✅ | `Under Scrutiny` (+ extra `AI Review` gate) |
| Inspection Scheduled | ✅ | `Inspection Scheduled` (`assertScrutinyReady`) |
| AI Inspection | 🟡 | Realised as `Inspection Started`/`AI Analysed` on `InspectionSession`; capture is **remote self-walkthrough**, not on-site team. |
| AI + Observer | 🟡 | `Observer Review` / `Virtual Observer Assigned` — **virtual observer, not on-site co-sign**. |
| Assessor Review | ✅ | `Assessor Review` exists, but **dual-assessor on-site signing not enforced**. |
| EC Review | ✅ | `EC Review` |
| Government Decision | ✅ | `Awaiting Government` |
| Letter of Intent | ✅ | `LoI Issued` (`issueLoi`) |
| Letter of Permission | ✅ | `Permission Issued` (`issuePermission`) |
| Approved | ✅ | `Approved` |
| *(Rejected / adverse)* | 🟡 | `Rejected` exists; **§16A withdrawal/stoppage + hearing hook ❌**. |

**Transition enforcement** (`application-workflow.service.js → STATUS_TRANSITIONS`):

| Aspect | Status | Notes |
|---|---|---|
| Central transition matrix | 🟡 | Only **8 source states** guarded (`Submitted`, `AI Review`, `Under Scrutiny`, `Compliance Submitted`, `Inspection Completed`, `Assessor Review`, `Permission Issued`). |
| EC→Govt, Govt→LoI, LoI→Permission | 🟡 | **Bypass `assertTransition`**; enforced ad-hoc by status pre-checks in `committeeReview`/`issueLoi`/`issuePermission`. |
| Inspection/walkthrough states | ❌ | No central guards; driven by inspection controller. |
| Per-transition role + artefact guards (FR-WF-2) | 🟡 | Role guards at route level; artefact guards only for submission/scrutiny. |
| SLA timers per state (FR-WF-5) | ❌ | None. `Workflow.sla` is a display string. |
| State history with actor/reason (FR-WF-6) | 🟡 | `AuditLog` records actions; no dedicated per-case state-history timeline entity. |

### 3(c) Compliance rule-engine types (spec 06 §2)

Two parallel engines: `scoring.service.js` (+`EquipmentRequirement`, flat `min`) and `config/proforma-spec.js` (+`computeProformaCompliance`, intake-parameterised).

| Rule type | Status | Evidence |
|---|---|---|
| numeric (area) | ✅ | `proforma-spec.js` area minimums by intake (e.g. built-up 30k/60k, lecture halls). |
| count | ✅ | `scoring.service.js` (`detected ≥ min`); proforma beds-by-ward, faculty-by-designation. |
| boolean (Yes/No) | ✅ | `proforma-spec.js` `type:'boolean'` fields (essentiality, affiliation, CCTV…). |
| validity_date | 🟡 | MOU `valid-upto`/`mouValidityYears`, document validity tracked; **not systematically gating progression**. |
| ratio (% of intake) | ❌ | Hostel-50%/library-seating-50% norms not evaluated as ratio rules. |
| presence | 🟡 | Vision presence detection per COCO class; not the full per-department equipment list. |
| cross_entity (ghost-faculty / census) | ❌ | No cross-college faculty dedup; "Anomaly Sentinel" is marketing copy only. |
| **Risk severity (minor/major/gross/integrity)** | ❌ | Only a `critical` boolean (weight 2). No `risk_score`, no severity classes, no EC-outcome band. |
| **NormSet versioning by (regulation, course, intake, purpose)** | 🟡 | Intake (50/100) parameterised in `proforma-spec.js`; **BDS-only, no purpose, not versioned/effective-dated, hard-coded JS — not admin master data** (vs FR-MDM-1/A4). |

### 3(d) DantaDrishti AI assessment points (FR-AI-1…12 / spec 06 §4)

| AI point | Status | Evidence |
|---|---|---|
| FR-AI-1 Geo-tagged, timestamped video capture | ✅ | `InspectionSession.video.recording` (geo, capture clock, device, frameCount). |
| FR-AI-2 Auto-count dental chairs | ✅ | YOLO/mock count → `summaryCounts`/`aiAnalysis.counts`. |
| FR-AI-3 Room/area estimation | ❌ | No area estimation from video. |
| FR-AI-4 Equipment presence detection | 🟡 | COCO-class presence; not the full proforma equipment list per department. |
| FR-AI-5 OPD census + registration mismatch | ❌ | Not implemented. |
| FR-AI-6 Faculty attendance (face/biometric, both days) | ❌ | Only generic `person` count; no face-match/roster/both-days logic. |
| FR-AI-7 Distance verification (geo/route) | ✅ | `geo-compliance.service.js` Reg 6(2)(h), Google/OSRM/haversine. |
| FR-AI-8 CCTV/biometric/STP/fire presence | ❌ | Not detected. |
| FR-AI-9 Per-section + overall score w/ evidence links | 🟡 | Equipment section (VIII–IX) scored; not all sections; partial evidence linkage. |
| FR-AI-10 Observer verify each finding + assessor override w/ reason | 🟡 | `observerReview` sign-off + section sign-offs exist; **per-finding accept/flag and mandatory override-reason not enforced**. |
| FR-AI-11 Low-confidence → mandatory human review | ❌ | No confidence-threshold routing in app (τ exists only conceptually). |
| FR-AI-12 Offline capture + integrity hash | 🟡 | `reportHash` + recording metadata; no enforced chain-of-custody / re-capture quarantine. |
| Ghost-faculty cross-college | ❌ | Missing. |

> Note: detection uses general **COCO** classes (chair/bed/person/sink…), not dental-specific instruments — acknowledged in `detection-service/README.md`.

### 3(e) Roles & permissions vs RACI (spec 04)

Implementation: `User.ROLES` = `applicant, college, inspector, assessor, observer, dci, committee, govt, university, admin` (10). Spec: 12 roles.

| Spec role | Status | Mapping |
|---|---|---|
| Applicant | ✅ | `applicant` (+ `college`/`university` applicant-side variants) |
| Consultant | ❌ | No delegated-agent role/mandate. |
| Case Officer | ❌ | No assignment/scheduling owner (auto via `observer-allocation.service`). |
| Scrutiny Officer | ❌ | Scrutiny performed by `dci`/`admin`. |
| Inspection Officer / Assessor | ✅ | `assessor` (+ `inspector` for capture). |
| Observer | ✅ | `observer`. |
| Expert Committee member | 🟡 | `committee` (single role, no multi-member ≥2 sign-off). |
| Government Authority | ✅ | `govt`. |
| Super Admin | 🟡 | `admin` (combined with sys-admin). |
| System Administrator | ❌ | Folded into `admin`. |
| Compliance Officer | ❌ | No WF7/deficiency-backlog owner role. |
| *(extra, not in spec)* | — | `inspector`, `dci`, `university`. |

| RBAC aspect | Status | Notes |
|---|---|---|
| Role gating | ✅ | `requireRole(...)` allowlist on routes + frontend route guards (`lib/roles.js`). |
| Per-capability matrix (C/R/U/A/X) | ❌ | Coarse role gates only. |
| COI attributes / region/specialty assignment | ❌ | Not modelled. |
| Segregation of duties enforcement | 🟡 | Implied by role gates; not explicitly enforced (e.g. capturer≠verifier). |

---

## 4. Conformance check (where implemented, does it match?)

### 4.1 State transitions vs the matrix (spec 03 §6)
- **Partial.** A central matrix exists but covers only 8 source states; the downstream statutory gates (EC→Govt→LoI→LoP) are enforced by **scattered status checks** in `committeeReview`, `issueLoi`, `issuePermission` rather than the matrix. `committeeReview` sets `Awaiting Government` **without** calling `assertTransition`, so the single-source-of-truth guarantee (FR-WF-1/2) is not met.
- Re-verification loop-back (FR-WF-4) is not modelled: `submitCompliance` does **not** re-enter `Inspection Scheduled`.

### 4.2 EC decision vocabulary (spec 03 §7 / 06 §6) — **major divergence**
- The approval matrix defines 7 outcomes ("no deficiency", "on undertaking", "compliance may be asked", "may not be granted till rectified", "restrained to 50 seats", "may not be considered", "stoppage/withdrawal §16A").
- Implementation `committeeReview` accepts **only `['Recommended','Rejected']`**, and `issueLoi` requires `recommendation === 'Recommended'`. The `decision.recommendation` field comment lists `Recommended/Conditional/Deficient/Rejected`, but **Conditional/Deficient are never settable** by the EC endpoint.
- **Missing entirely:** undertaking capture, partial/seat-restraint approval, ask-compliance-as-EC-outcome, §16A adverse/withdrawal/stoppage, hearing hook. This is the single largest conformance gap and breaks the Approval Matrix.

### 4.3 NormSet parameterisation (spec 06 §1 / FR-MDM)
- **Partial.** `proforma-spec.js` correctly scales by **intake (50/100)** (`SCALED_MINIMUMS`, `req50/req100`, `intakeMin`) — the design intent is honoured for BDS.
- **But:** norms are **hard-coded in JS**, **BDS-only** (no MDS/Para-Dental NormSets), **not parameterised by purpose**, and **not versioned/effective-dated** nor editable as admin master data — contradicting A4, FR-CRE-2, FR-MDM-1/3.
- A **second, inconsistent** norm source exists: `EquipmentRequirement.min` / detection `config.py` use a **flat** `dental_chair:10, hospital_bed:100` regardless of intake, diverging from the proforma's intake-scaled chairs (100/200) and beds-by-ward. Two engines, two answers.

### 4.4 Roles/permissions vs RACI (spec 04)
- **Partial.** Core actors (applicant, assessor, observer, committee, govt, admin) exist and routes are role-gated, but **4 spec roles are absent** (Consultant, Case Officer, Scrutiny Officer, Compliance Officer) and **System Administrator is merged into admin**. The C/R/U/A/X capability matrix and COI attributes are not implemented, so RACI accountability (e.g. Case Officer = A for scheduling) cannot be expressed.

---

## 5. Discrepancies & risks

### 5.1 Statutory / process risks
1. **No statutory time-schedule or SLA engine.** No application-window enforcement (FR-APP-5), no per-state SLA timers, no breach alerts/escalation (FR-WF-5, BR-02, NFR). Hard regulatory deadlines (BDS 15 Jun–7 Jul, recommendation 31 Dec, LOP 31 May) are not tracked — direct breach of BR-02/FR-WF-5.
2. **Approval matrix not enforceable.** Binary Recommended/Rejected cannot represent conditional/partial/restrained/adverse decisions; the platform cannot reproduce real EC minutes (e.g. "restrained to 50 seats", "withdrawal of recognition"). No undertaking capture; no §16A path with hearing.
3. **Physical-inspection premise replaced by virtual self-walkthrough.** `InspectionSession.mode` includes `SelfWalkthrough`; states like `Virtual Observer Assigned`/`Walkthrough Awaiting` describe a remote, college-driven recording flow. Spec A3/A8 require AI to **augment** a physical joint assessment (≥2 assessors + observer on-site). This is a legal-validity risk if the captured walkthrough is treated as the statutory inspection.

### 5.2 Compliance-logic correctness
4. **Two conflicting compliance engines.** Equipment scoring (`scoring.service.js`, flat `min`, 80/50 verdict) vs proforma compliance (`proforma-spec.js`, intake-scaled). The same college can score differently depending on which path runs. Chairs required = 10 (equipment) vs 100/200 (proforma) for the same case.
5. **No risk-severity model.** Spec 06 §5 mandates minor/major/gross/integrity classes feeding an EC-outcome band; implementation has only a `critical` boolean. Deficiencies cannot be triaged, and the engine→EC recommendation logic (FR-CRE-5/6) is absent.
6. **WF7 loop is a no-op shortcut.** `submitCompliance` marks **all** open deficiencies `Resolved` simultaneously on a single evidence upload (`evidenceExists` check is any document after the latest deficiency) — no per-deficiency reply, no re-verification assessment, no resolved-vs-outstanding delta (FR-CRE-7, FR-DEF-2/3/4). A college can clear every deficiency by uploading one file.

### 5.3 Data-model / integrity gaps
7. **Missing spec entities:** NormSet/NormRule (versioned), DeficiencyItem↔ComplianceResponse (per-line), ReviewDecision (multi-stage), Undertaking, EvidenceCustody (chain-of-custody), national Faculty master. Current `Application.deficiencies[]` is a flat embedded array without severity/source-case linkage.
8. **No integrity/fraud detection** (BR-14): ghost-faculty cross-college, OPD census-vs-registration mismatch, distance/attendance fraud — all absent, though listed as headline goals.
9. **Fees not computed.** `recordPayment` stores a flat amount; no per-workflow/course/specialty fee schedule, no government-college exemption (FR-FEE-1/2, BR-10).

### 5.4 Minor / housekeeping
10. `videoAnalysis.routes.js` (+ service/model) exist but are **not mounted** in `app.js` — dead or pending wiring.
11. Backend "reports" are HTML (hashed), not signed PDFs; **no e-signature** integration (FR-DOC-3, dual-assessor/multi-EC signing).
12. Spec internal inconsistency: docs 00/01/02/05 say "**11** states" in prose while doc 03 enumerates **12** (2.1–2.12). The implementation tracks neither count exactly (~21 statuses).

---

## 6. Headline verdict

| Dimension | Coverage |
|---|---|
| 7 workflows (catalog) | ✅ present · 🟡 behaviour undifferentiated |
| 12 states | 🟡 superset, divergent (virtual-observer model) |
| Transition matrix | 🟡 partial / bypassed at statutory gates |
| Rule-engine types | 🟡 (count/numeric/boolean ✅; ratio/cross-entity ❌) |
| Risk-severity + EC recommendation logic | ❌ |
| DantaDrishti AI points | 🟡 (counting + distance ✅; census/attendance/area/integrity ❌) |
| Roles vs 12-role RACI | 🟡 (10 roles, 4 missing, no capability matrix) |
| EC decision vocabulary | ❌ (binary only) |
| Statutory SLA / deadlines | ❌ |
| WF7 re-verification delta | ❌ |

The platform is a **credible demo of the happy path** (apply → scrutiny → AI walkthrough → score → EC recommend → LoI → LoP) with strong geo-compliance and intake-scaled proforma scoring, but it does **not yet implement the regulatory backbone**: the EC decision vocabulary/approval matrix, the risk-severity engine, the statutory time-schedule, the WF7 re-verification delta, versioned NormSets, and the full role/RACI model.
