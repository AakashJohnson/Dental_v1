# Implementation Checklist — POC End-to-End Build

Live tracker for the remediation build. Each line: status · ID · acceptance criterion · file(s) · **REAL** / **MOCKED**.
Doc 03 (12-state machine) is authoritative. Mocked-for-POC items are `[x] (mocked)` — never passed off as real.

Legend: `[ ]` not started · `[~]` in progress · `[x]` done · `[x] (mocked)` done but simulated.

---

## Decisions (D1–D8) — labelled POC assumptions, revisit before production
- [x] **D1** — Inspection modelled as **physical joint-assessment** (≥2 assessors + observer), fed by mocked detection. *ASSUMPTION — revisit.* (C5, Phase 4)
- [x] **D2** — AI findings **advisory** (human confirms/overrides). *ASSUMPTION.*
- [x] **D3** — Adverse decisions set a minimal **hearing stub** (flag + remarks). *ASSUMPTION.*
- [x] **D4** — Government decision recorded **in-app** by Government Authority. *ASSUMPTION.*
- [x] **D5** — Biometric/Aadhaar **mocked** (synthetic IDs, `mock:true`, no real PII). *ASSUMPTION.*
- [x] **D6** — e-Sign is a **stub signature object** + verification ID/QR (no vendor). *ASSUMPTION.*
- [x] **D7** — Fees from **seeded FeeSchedule** (spec figures); govt college = ₹0. *ASSUMPTION.*
- [x] **D8** — Workflow **applicant-selected** at Draft. *ASSUMPTION.*

---

## A — Correctness fixes
- [x] **A1** — `submitCompliance` now requires a per-line `respondToDeficiency` for every open line; no blanket resolve. — `application.controller.js`, `models/Application.js` — REAL
- [x] **A2** — All app status changes route through `applyTransition`/`assertTransition` (submit, status, deficiency, compliance, EC, LoI, permission, approve, adverse, inspection create/allocate, syncApplicationStatus). — `application-workflow.service.js`, `application.controller.js`, `inspection.controller.js` — REAL
- [x] **A3** — Equipment scoring takes intake-scaled `minOverrides` from the NormSet resolver (chairs 100/200, not flat 10). Detection per-frame config left as a mirror (detection is mocked). — `scoring.service.js`, `inspection.controller.js`, `services/norm.service.js` — REAL
- [x] **A4** — `decision` now carries the full EC `outcome` enum + derived `recommendation`; endpoint and model agree. — `models/Application.js`, `application.controller.js` — REAL
- [x] **A5** — `videoAnalysis` routes mounted at `/api/video-analysis`. — `app.js` — REAL

## B — Foundational refactors
- [x] **B1** — Canonical 12-state machine (CANONICAL_STATES map; names retained to keep 28 UI files stable — *labelled simplification*), complete `STATUS_TRANSITIONS` over all edges incl. adverse `Withdrawn`, `applyTransition` records per-case `stateHistory`. — `models/Application.js`, `application-workflow.service.js`, controllers, `frontend/src/lib/applicationFlow.js` — REAL
- [x] **B2** — Versioned `NormSet`/`NormRule` master (regulation/course/intake/purpose, effective-dated) + `norm.service.resolveNorms()` as single source; seeded for 50/100 × 5 purposes. *(detection Python still mirrors; acceptable — detection mocked)* — `models/NormSet.js`, `services/norm.service.js`, seed — REAL
- [x] **B3** — `compliance.service.runComplianceEngine` unifies proforma + equipment passes, classifies minor/major/gross/integrity, computes `riskScore` + `severityBand`, and suggests an EC outcome; NormSet rules carry ratio/validity_date/cross_entity types; wired into `ai-analysis` and persisted on the session. — `services/compliance.service.js`, `ai-analysis.service.js`, `models/InspectionSession.js` — REAL
- [x] **B4** — Per-line deficiency subdoc (severity, round, per-line `response` with reply/evidence/`verifiedResolved`/observation) + `complianceResponseSchema`; source-case resolved/outstanding delta wired in C3. — `models/Application.js`, `application.controller.js` — REAL
- [x] **B5** — Roles expanded to 14 (10 existing + consultant/case_officer/scrutiny_officer/compliance_officer); `SPEC_ROLE_MAP` documents doc-04 mapping; capability matrix + `requireCapability`; COI/specialty/region/delegation attrs; new demo users. — `models/User.js`, `middleware/roles.js`, `frontend/src/lib/roles.js`, seed — REAL

## C — Net-new features
- [x] **C1** — `committeeReview` records any of the 7 EC outcomes (`EC_OUTCOMES`/`EC_OUTCOME_ACTION`); captures undertaking on-undertaking; restrains seats; §16A Stoppage/Withdrawal → adverse order via `recordAdverse` (D3 hearing stub); engine deficiencies copied to the case as per-line items on ask-compliance. Undertaking modelled as an embedded subdoc (not a separate model — *labelled simplification*). — `models/Application.js`, `application.controller.js` — REAL
- [x] **C2** — `sla.service` per-state statutory day-budgets + due/breach/approaching computation (on `getApplication` + `/:id/sla`); application-window enforcement at submit (admin-relaxable). Day budgets are POC approximations of statutory dates. — `services/sla.service.js`, `application.controller.js` — REAL
- [x] **C3** — `verifyCompliance` marks each responded deficiency Resolved/Outstanding, returns the resolved-vs-outstanding delta for the round, and re-enters Inspection Scheduled (WF7), all tied to the source case. — `application.controller.js`, `application-workflow.service.js` — REAL
- [x] (mocked) **C4** — `mock-detection.service` (+ `detection-service/app/mock_detectors.py` parity) produces OPD census+mismatch, faculty both-days attendance, area estimation, CCTV/STP/fire presence, low-confidence→human exceptions, ghost-faculty; deterministic per (college, scenario), scenario from `College.detectionScenario`, every output `mock:true`; folded into the compliance engine + persisted on `aiAnalysis.mockDetection`; **"⚠ Simulated detection" badge** rendered on the inspection report. Verified live: deficient scenario → integrity band → verdict Deficient → suggested "Not Considered". — `services/mock-detection.service.js`, `detection-service/app/mock_detectors.py`, `ai-analysis.service.js`, `models/Faculty.js`, `pages/dashboard/InspectionReport.jsx` — **MOCKED**
- [x] **C5** — `jointAssessment` dual-assessor co-sign (2 distinct assessors) with stub e-sign + 24h-rule check + seal; `coSignAssessment` endpoint. Inputs are the mocked detection (D1). — `models/InspectionSession.js`, `inspection.controller.js` — REAL (inputs mocked)
- [x] **C6** — `FeeSchedule` master + `fee.service.computeFee` by workflow/intake; `recordPayment` uses the authoritative amount; govt-college exemption (₹0); `/:id/fee-quote`. — `models/FeeSchedule.js`, `services/fee.service.js`, `application.controller.js`, seed — REAL
- [x] **C7** — `esign.service.signDocument` stub (signers + content hash + verification ID); wired into the LoP certificate and the dual-assessor co-sign; permission carries `verificationId`. Standalone document-register model deferred (hashes/IDs stored on entities) — *POC simplification*. — `services/esign.service.js`, `application.controller.js`, `inspection.controller.js` — REAL (stub sign)
- [x] **C8** — `/analytics/fraud-flags`: ghost-faculty (national Faculty appointed at ≥2 colleges) + census mismatches from analysed sessions; integrity findings also feed deficiencies. — `analytics.controller.js`, `ai-analysis.service.js`, `models/Faculty.js` — REAL on mocked data
- [x] **C9** — Backend role enablement done: new staff roles can view cases/inspections; `compliance-backlog` endpoint for the WF7 queue; capability matrix gates actions. Dedicated frontend dashboards minimal (roles reuse Overview + Applications) — *POC simplification*. — `application.controller.js`, `inspection.controller.js`, routes, `frontend/src/lib/roles.js` — REAL (UI minimal)
- [x] **C10** — `/analytics/pipeline` (stage + SLA breach/approaching), `/analytics/deficiencies` (by severity/clause), `/analytics/outcomes` (EC vocabulary + capacity by state), `/analytics/fraud-flags`. Backend endpoints REAL; rich dashboard pages minimal. — `analytics.controller.js`, `routes/analytics.routes.js` — REAL (UI minimal)

## Gap-analysis findings → coverage (cross-check)
- [x] §3a 7 workflows behaviour differentiated (intake thresholds, partial approval) — via B2+C1. **Parallel per-specialty MDS / renewal carry-forward / ≥60%-built gate: POC-DEFERRED** (single-stream assessment). — flag
- [x] §3b 12 states + transitions — B1/A2
- [x] §3c rule types (ratio, validity_date gating, cross_entity) — B3
- [x] §3d DantaDrishti AI points — C4 (mocked)
- [x] §3e roles vs RACI — B5/C9
- [x] §4.1 transition matrix single-source — A2/B1
- [x] §4.2 EC vocabulary — C1
- [x] §4.3 NormSet parameterisation — B2
- [x] §4.4 roles/permissions — B5
- [x] §5.1 SLA/time-schedule + approval matrix + physical inspection — C2/C1/C5
- [x] §5.2 two engines / risk severity / WF7 no-op — A3+B3 / B3 / A1+C3
- [x] §5.3 missing entities (NormSet, DeficiencyItem, ReviewDecision, Undertaking, EvidenceCustody, Faculty) — B2/B4/C1/C5/C8
- [x] §5.4 videoAnalysis mounted / signed PDFs / 11-vs-12 — A5/C7/B1

## Phase 5 deliverables
- [x] Seed: applications cover the full canonical state path, including adverse `Withdrawn` and downstream issued states
- [x] Seed: one run of each of the 7 workflows (`establishment`, `renewal`, `recognition`, `seat-increase`, `pre-pg`, `periodic`, `compliance`)
- [x] Seed: clean + deficient colleges exercise the mocked detection scenarios and WF7 compliance loop
- [x] App builds and runs; start commands + demo click-path documented in final handoff
