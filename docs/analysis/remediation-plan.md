# Remediation Plan — DCI Portal

**Date:** 2026-06-16
**Source:** Derived from [`gap-analysis.md`](gap-analysis.md). Spec basis: `docs/files/00…06`.
**Authority rule:** Where spec prose disagrees, **doc 03 (12-state machine) is authoritative**.
**Status:** Planning document — no code changed.

## How to read this

- **Buckets:** **A** = correctness fixes (bugs in existing code, low-risk/high-value) · **B** = foundational refactors (other work depends on them) · **C** = net-new features.
- **Effort:** **S** ≈ ≤1 day · **M** ≈ 2–5 days · **L** ≈ 1–3 weeks (one engineer, rough).
- **Deps:** what must land first.
- **⚖️ Decision flag:** the *correct* fix depends on a business/legal call, not the spec. These are listed in §5 and **no direction is assumed**.

---

## A. Correctness fixes (bugs in existing code)

| ID | Fix | Finding / spec source | Effort | Depends on | Files likely touched |
|---|---|---|---|---|---|
| **A1** | WF7 bulk-resolve bug: `submitCompliance` marks **all** open deficiencies `Resolved` on a single document upload. Make resolution per-deficiency, require evidence per line. | gap §5.2(6); FR-DEF-2/4, FR-CRE-7 | M | — (tactical); full fix → B4, C3 | `backend/src/controllers/application.controller.js` (`submitCompliance`), `backend/src/models/Application.js` (deficiency subdoc) |
| **A2** | Transition-guard bypass: `committeeReview`/`issueLoi`/`issuePermission` set `status` directly without `assertTransition`; `STATUS_TRANSITIONS` only guards 8 source states. Route **every** status change through one guard. | gap §4.1; FR-WF-1/2, doc03 §6 | M | partial now; canonical matrix → B1 | `backend/src/services/application-workflow.service.js` (`STATUS_TRANSITIONS`, `assertTransition`), `application.controller.js`, `inspection.controller.js` |
| **A3** | Conflicting statutory minimums: flat `dental_chair:10 / hospital_bed:100` in `scoring.service.js` + `EquipmentRequirement` + detection `config.py`, vs intake-scaled 100/200 in `proforma-spec.js`. Reconcile to one source (tactical: point equipment scoring at the intake-scaled values). | gap §4.3, §5.2(4); doc06 §1 | M | tactical now; canonical → B2 | `backend/src/services/scoring.service.js`, `models/EquipmentRequirement.js`, `detection-service/app/config.py`, `app/scoring.py` |
| **A4** | Dead decision vocabulary: `Application.decision.recommendation` documents `Conditional/Deficient` but `committeeReview` only ever sets `Recommended/Rejected`. Remove the dead values (or wire them) so the model and endpoint agree. | gap §4.2 | S | — (superseded by C1) | `backend/src/models/Application.js`, `application.controller.js` |
| **A5** | `videoAnalysis.routes.js` (+ service + model + frontend `VideoAnalysisPage`) is never mounted in `app.js`. Mount it or delete the dead path. *(light product-intent flag — keep only if video-analysis is a wanted feature)* | gap §5.4(10) | S | — | `backend/src/app.js`, `routes/videoAnalysis.routes.js` |

---

## B. Foundational refactors (depended upon by later work)

| ID | Refactor | Spec source | Effort | Depends on | Files likely touched |
|---|---|---|---|---|---|
| **B1** | **Canonical 12-state model.** Re-base `APPLICATION_STATUS` on doc 03's 12 states (+ explicit adverse states), complete the transition matrix for **all** edges, and add a per-case **state-history** record (actor, from→to, reason, timestamp). Single source of truth for state. | doc03 (authoritative); FR-WF-1/2/6 | L | A2 (folds in) | `backend/src/models/Application.js`, `services/application-workflow.service.js`, all status-setting controllers, `frontend/src/lib/*` status maps, demo engine |
| **B2** | **Versioned NormSet / NormRule master data**, keyed by (regulation-version, course, intake, purpose) and effective-dated. Migrate hard-coded `proforma-spec.js` + flat `EquipmentRequirement.min` into editable master data; detection service reads the same source. | FR-CRE-2, FR-MDM-1/3, doc06 §1, A4 | L | — (parallel with B1) | new `models/NormSet.js`/`NormRule.js`, `config/proforma-spec.js` (migrate), `controllers/masterdata.controller.js`, admin routes, `detection-service/app/config.py` (sync) |
| **B3** | **Unified compliance engine + risk-severity model.** Replace the two parallel scorers with one engine that emits `minor/major/gross/integrity` severities, a `risk_score`, and outcome bands (doc06 §5). Retire the lone `critical` boolean. | FR-CRE-1/3/5, doc06 §5 | L | **B2** | `backend/src/services/scoring.service.js`, `ai-analysis.service.js`, new `compliance.service.js`, `detection-service/app/scoring.py` |
| **B4** | **Deficiency / ComplianceResponse data model.** Replace flat embedded `deficiencies[]` with per-line items carrying severity, source-case link, and resolved/outstanding state — enabling the re-verification delta. | FR-CRE-4/7, FR-DEF-*, doc05 entities | M/L | **B3** | new `models/DeficiencyItem.js`/`ComplianceResponse.js` (or richer subdocs), `application.controller.js` |
| **B5** | **Role model → 12 roles** + per-capability matrix (C/R/U/A/X) + COI/region/specialty attributes. Map current 10 roles onto the spec set; add Consultant, Case Officer, Scrutiny Officer, Compliance Officer; split Super/System Admin. | FR-IAM-1, doc04 | M | — (parallel) | `backend/src/models/User.js` (`ROLES`), `middleware/roles.js`, `frontend/src/lib/roles.js`, seed data |

---

## C. Net-new features

| ID | Feature | Spec source | Effort | Depends on | Files likely touched | ⚖️ |
|---|---|---|---|---|---|---|
| **C1** | **EC approval matrix** — full 7-outcome vocabulary (no-deficiency / on-undertaking / ask-compliance / not-granted-till-rectified / restrained-to-N-seats / refuse / §16A withdraw-stop), undertaking capture, partial/seat-restraint, adverse path. | doc03 §7, doc06 §6, FR-REV-3/4/7 | L | B1, B3, B4 | `models/Application.js` (decision), new `Undertaking`, `application.controller.js` (`committeeReview`) | Q5 (hearing), Q6 (govt in-app vs ingest) |
| **C2** | **Statutory time-schedule engine** — per-state SLA timers from the regulation schedule, application-window enforcement, breach alerts + escalation chain. | FR-WF-5, FR-APP-5, BR-02, doc03 | L | B1 | new `sla.service.js` + scheduler, `models/Workflow.js` (real dates), notification service | date table to confirm |
| **C3** | **WF7 re-verification** as a linked re-entry to *Inspection Scheduled*, re-checking only outstanding items and computing a resolved-vs-outstanding delta tied to the source case. | FR-DEF-3/4, Reg 8(2) | M | A1, B4 | `application.controller.js`, `inspection.controller.js`, `compliance.service.js` | — |
| **C4** | **DantaDrishti AI points** — OPD census + registration mismatch, faculty face/biometric attendance (both days), area/room estimation, CCTV/STP/fire presence, low-confidence→mandatory-human-review routing. | FR-AI-3/5/6/8/11, doc06 §4 | L (splittable) | B3 (for scoring) | `detection-service/app/*`, `backend/src/services/ai-analysis.service.js`, new `Faculty` master | Q2 (binding vs advisory), A7/Q7 (biometric/Aadhaar) |
| **C5** | **Physical joint-assessment model** — ≥2 on-site assessors + observer co-sign, dual e-sign, 24h/midnight finalisation — vs the current virtual self-walkthrough. | doc03 2.5–2.7, FR-REV-1, A3/A8 | L | B1, B5 | `models/InspectionSession.js`, `inspection.controller.js`, scheduling, frontend capture flow | **PRIMARY decision — physical vs virtual** |
| **C6** | **Fee-schedule computation** by workflow/course/specialty + government-college exemption (replaces flat recorded amount). | FR-FEE-1/2, BR-10 | M | B2 (master data) | new `FeeSchedule` master, `application.controller.js` (`recordPayment`) | A6 (fee amounts) |
| **C7** | **e-Signature + signed-PDF generation** (dual-assessor, multi-EC, govt), document register with verification ID/QR. | FR-DOC-1/2/3 | M/L | C1 | `services/report.service.js`, `compliancePdf.service.js`, `certificate.service.js`, new e-sign integration | A5 (e-sign vendor) |
| **C8** | **Integrity / fraud analytics** — ghost-faculty cross-college, census mismatch, distance/attendance fraud; national Faculty master. | BR-14, doc05 | M | C4 (Faculty master) | new `Faculty` master, `services/ai-analysis.service.js`, analytics controller | A7/Q7 (data protection) |
| **C9** | **Missing-role workflows** — Consultant delegation, Case Officer scheduling/assignment ownership, Scrutiny Officer workspace, Compliance Officer WF7 backlog. | doc04 | L | B5 | controllers + routes per role, `frontend/src/pages/dashboard/*` | Q8 (workflow select vs derive) |
| **C10** | **Spec reporting/dashboards** — pipeline-by-deadline, deficiency analytics, capacity by state/year, fraud flags, SLA/workload. | FR-RPT-1/2, doc05 §5 | M | B1, C2 | `controllers/analytics.controller.js`, dashboard pages | — |

---

## 5. Decisions required (business/legal — direction NOT assumed)

These block or reshape the items noted. Each needs a stakeholder ruling before the dependent work can be specified correctly.

| # | Open question | Spec ref | Blocks | Why it's not a spec call |
|---|---|---|---|---|
| **D1** | **Is the statutory inspection phyAsical or virtual?** The build went virtual self-walkthrough; the spec assumes AI *augments* a physical joint assessment. | A3, A8, doc03 2.5–2.7 | **C5** (and the shape of C4) | Legal validity of the inspection; product/regulatory posture — spec assumes physical but the org may have chosen otherwise. |
| **D2** | **Are AI findings binding or advisory?** Determines whether countable items (chairs/beds/attendance) auto-decide or require per-finding human confirmation. | Q2 | C1, C4 | Legal weight + override UX. |
| **D3** | **Hearing / appeal procedure** for disputed deficiencies and §16A adverse actions. | Q5 | C1 (adverse path) | Procedure not in the spec. |
| **D4** | **Government decision: recorded in-app or ingested from an external govt system?** | Q6 | C1 (govt decision), integrations | Integration vs in-app authority. |
| **D5** | **Biometric / Aadhaar / face-match data-protection** stance and retention. | A7, Q7 | C4 (attendance), C8 (ghost-faculty) | Data-protection/legal, not technical. |
| **D6** | **e-Signature vendor / wet-ink fallback.** | A5 | C7 | Vendor + legal. |
| **D7** | **Authoritative fee amounts + exemption rules** as master data. | A6 | C6 | Confirm exact ₹ schedule per workflow/course. |
| **D8** | **Workflow selected by applicant or derived** from application type + institution status. | Q8 | C9 (intake UX) | Intake UX policy. |

---

## 6. Recommended execution order

Legend: **‖** can run in parallel · **⛔ blocked-until X**.

**Phase 0 — Decisions (start immediately, in parallel; unblocks C-items)**
1. Resolve **D1–D8** with stakeholders. None block Bucket A or B; D1/D2/D3/D4 gate C1/C4/C5.

**Phase 1 — Quick correctness + foundations (parallel)**
2. **A4** ‖ **A5** — trivial cleanups, no deps.
3. **A1 (tactical)** ‖ **A3 (tactical)** — stop the bleeding now; both get re-based later (A1→B4/C3, A3→B2).
4. **B1** ‖ **B2** ‖ **B5** — the three independent foundations. **A2 folds into B1** (do A2's centralisation as the first step of B1).

**Phase 2 — Compliance core (sequential chain)**
5. **B3** ⛔ B2.
6. **B4** ⛔ B3.

**Phase 3 — Statutory backbone (parallel where deps met)**
7. **C2** ⛔ B1 — SLA/time-schedule. *(needs D7 only for fee-linked alerts)*
8. **C3** ⛔ A1 + B4 — WF7 re-verification delta.
9. **C9** ⛔ B5 — missing-role workflows. *(needs D8)*
10. **C1** ⛔ B1 + B3 + B4 — EC approval matrix. *(needs D2, D3, D4)*

**Phase 4 — AI, fees, signing, analytics (parallel)**
11. **C4** ⛔ B3. *(needs D2, D5)* — splittable: ship area-estimation & low-confidence routing (no legal blockers) before attendance/biometric (D5).
12. **C6** ⛔ B2. *(needs D7)*
13. **C7** ⛔ C1. *(needs D6)*
14. **C8** ⛔ C4 (Faculty master). *(needs D5)*
15. **C10** ⛔ B1 + C2.

**Gated separately**
16. **C5** ⛔ **D1** — do not start until the physical-vs-virtual decision is made; its outcome may reshape C4 and InspectionSession.

### Dependency graph (condensed)
```
D1 ─────────────────────────────► C5
D2,D3,D4 ─────────────► C1
B2 ─► B3 ─► B4 ─► C3
        └─► C1
B1 ─► C1, C2, C10, A2(folded)
B5 ─► C9
B2 ─► C6
C1 ─► C7
C4 ─► C8     (C4 needs B3; D2,D5)
C2 ─► C10
```

**Critical path:** B2 → B3 → B4 → C1 → C7. Start B1, B2, B5 and the Phase-0 decisions on day one to keep the path moving.
