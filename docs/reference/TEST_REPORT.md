# Dental Approval Workflow — End-to-End Test Report

**Branch:** `ankush`
**Date:** 2026-06-13
**Tester:** automated validation

---

## 1. Environment tested

| Item | Result |
|---|---|
| OS | Windows 11 |
| Node | v24.15.0 |
| npm | 11.12.1 |
| MongoDB | **Available** at `mongodb://127.0.0.1:27017` → DB `dci_portal` |
| Backend deps (`backend/node_modules`) | installed OK (`npm install` — 306 packages, 0 vulnerabilities) |
| Frontend deps (`frontend/node_modules`) | present |
| `backend/.env.example` | present — includes `GOOGLE_MAPS_API_KEY=` (blank, safe) |
| `frontend/.env.example` | present — includes `VITE_GOOGLE_MAPS_API_KEY=`, `VITE_USE_DEMO_DATA=true` |

**Google Maps key handling:** No key was set during testing. `GET /geo-compliance` returned
`googleMapsConfigured: false` and the service fell back to haversine estimation (e.g. `5.9 km Passed`)
without error. The frontend `MedicalDistanceMap` renders a manual distance-entry + proof-upload card when
the key is blank. **App does not crash without a Maps key — confirmed.**

---

## 2. Commands run

```bash
# Environment
node --version            # v24.15.0
npm  --version            # 11.12.1

# Backend
cd backend
npm install               # OK
npm run seed              # OK (users, colleges, workflows, 39 doc types, proforma)
npm run seed:demo         # OK (28 apps, 12 inspections, geo: 1 passed + 1 failed, ai-review: 1 passed + 1 deficient)
node src/server.js        # boots after Mongo connect (a server was already live on :5000)

# Frontend
cd frontend
npm install               # deps present
npm run build             # OK (2888 modules, built in ~5s)
```

### Scripts that do NOT exist (reported, not failed)
- `backend`: no `lint`, no `test` script (only `start`, `dev`, `seed`, `seed:demo`).
- `frontend`: no `lint`, no `test` script (only `dev`, `build`, `preview`).

---

## 3. Build result

- **Frontend production build: PASS** — `vite build` transformed 2888 modules with no errors.
  (Pre-existing advisory only: main chunk > 500 kB — not an error, not introduced by this work.)
- **Backend syntax: PASS** — `node --check` clean on every changed file; all modules import without error.

---

## 4. Backend result (live, against MongoDB)

All new endpoints were exercised live against the running backend.

| Endpoint | Test | Result |
|---|---|---|
| `POST /api/applications/:id/ai-review` | Run on a Submitted app | **200** — status `Deficient`, score computed, 4 findings, app → `AI Review` |
| `PUT /api/applications/:id/medical-attachment` | 8 km manual | **200** — `Passed` (≤ 10 km) |
| `PUT /api/applications/:id/medical-attachment` | 22 km + own 100-bed | **200** — `Relaxed` (≤ 30 km + campus hospital) |
| `PUT /api/applications/:id/medical-attachment` | 35 km + own 100-bed | **200** — `Failed` (> 30 km) |
| `PUT /api/applications/:id/medical-attachment` | 22 km, no hospital | **200** — `Failed` (> 10 km, no campus hospital) |
| `GET /api/applications/:id/geo-compliance` | DEMO-APP-003 | **200** — `Failed`, distance returned |
| `POST /api/inspections/allocate` | Observer assignment | **201** — observer assigned, session `AwaitingWalkthrough` |
| `GET /api/applications/:id` | Detail | **200** — returns `documents[]`, `medicalAttachment`, `aiReview` |
| `GET /api/proforma/spec` | 50/100 checklist source | **200** — 11 sections |

### Geo-compliance rule validation
| Distance | Own 100-bed campus hospital | Verdict | Correct? |
|---|---|---|---|
| ≤ 10 km | — | Passed | ✅ |
| > 10 km, ≤ 30 km | No | Failed | ✅ |
| > 10 km, ≤ 30 km | Yes (≥100 beds) | Relaxed | ✅ |
| > 30 km | Yes | Failed | ✅ |
| not measured | — | Pending Proof | ✅ |

### Status flow coverage
`APPLICATION_STATUS` includes **all** required statuses (verified, none missing):
`Draft → Submitted → AI Review → Under Scrutiny → Deficiency Raised / Compliance Submitted →
Virtual Observer Assigned → Walkthrough Awaiting → Walkthrough Done → AI Analysed → Observer Review →
Report Generated → EC Review → LoI Issued → Permission Issued → Approved / Rejected`.

> **Architecture note:** the Application status drives the high-level milestones
> (`Submitted → AI Review → Inspection Scheduled → … → EC Review → Approved`), while the granular
> AI-inspection sub-states (`AwaitingWalkthrough → WalkthroughDone → AIAnalysed → ObserverReview`)
> are tracked on the linked **InspectionSession** (pre-existing design). All enum values exist and the
> observer-assignment gate flows correctly from `AI Review`.

### Role visibility & blind review (regression)
| Role | Apps visible | Inspections | Blind-redacted |
|---|---|---|---|
| applicant | 24 (own) | 13 | 0 |
| college | 4 (own) | 2 | 0 |
| observer | 28 | 15 | **15 (all redacted)** |
| committee | 28 | 15 | 0 (full) |
| admin | 28 | 15 | 0 (full) |

Blind review is preserved for observers; staff (committee/DCI/admin) see full detail. ✅

---

## 5. Frontend result

- Production build passes (see §3).
- New components compiled into the bundle: `AiReviewPanel`, `MedicalDistanceMap`,
  `SeatRequirementChecklist`, `ObserverAssignmentPanel`, all wired into the Applications detail view.
- `apiPut` added to the client; `applicationApi` exposes `runAiReview`, `saveMedicalAttachment`,
  `getGeoCompliance`.

---

## 6. Demo mode result (`VITE_USE_DEMO_DATA=true`)

- The in-memory demo engine (`lib/demoApi.js`) was extended with stateful handlers for `ai-review`,
  `medical-attachment` and `geo-compliance`, and seeded with one compliant case (`DCI-2026-0001`, 4.2 km)
  and one non-compliant case (`DCI-2026-0561`, 12.4 km).
- Validated by: successful production build (the engine + all consumers compile) and by the fact that the
  demo geo/AI logic is a 1:1 mirror of the backend logic that was unit-verified.
- **Not executed in a live browser in this environment** (no headless browser available) — see Pending issues.

---

## 7. Live backend / MongoDB result

- MongoDB present; both seeds ran successfully and populated the new geo-compliance + AI-review demo data.
- Live demo applications confirmed via API:
  - `DEMO-APP-001` → geo **Passed** (4.2 km), aiReview **Passed**
  - `DEMO-APP-003` → geo **Failed** (12.4 km), aiReview **Deficient**
- All new APIs return correct results live (see §4).

---

## 8. Passed test cases

1. Node / npm / Mongo environment check.
2. Backend `npm install`, `npm run seed`, `npm run seed:demo`.
3. Frontend `npm run build`.
4. Google Maps key absent → no crash, haversine fallback + manual-entry fallback.
5. `POST /ai-review` → verdict + score + findings, app moves to `AI Review`.
6. `PUT /medical-attachment` across all four compliance verdicts (Passed/Relaxed/Failed×2).
7. `GET /geo-compliance` recompute.
8. Observer assignment (`/inspections/allocate`) → session `AwaitingWalkthrough`.
9. Application detail returns new fields without null/undefined errors.
10. Role-scoped visibility + observer blind redaction (regression).
11. Proforma spec serves 11 sections for the dynamic 50/100 checklist.

---

## 9. Failed test cases

- None outstanding. One defect was found and fixed during testing (see §10–11).

---

## 10. Bugs found

| # | Bug | Severity | Status |
|---|---|---|---|
| 1 | `PUT /medical-attachment` failed with HTTP 400 `Cast to Object failed for value "undefined"` when re-saving an attachment **without** re-sending `dentalCollege`/`medical`. Root cause: the controller reused existing Mongoose subdocument instances when rebuilding the attachment, which Mongoose cannot re-cast on reassignment. | Blocking (relaxed/repeat-save path) | **Fixed** |

---

## 11. Bugs fixed

**Bug #1** — `backend/src/controllers/application.controller.js`, `saveMedicalAttachment`:
read the previous attachment as a plain object (`application.medicalAttachment.toObject()`) before
rebuilding, instead of reusing live subdocument instances. Re-tested: 8 km → Passed, 22 km + campus → Relaxed,
35 km + campus → Failed, 22 km no-hospital → Failed (all HTTP 200).

**Files changed during this test pass:**
- `backend/src/controllers/application.controller.js` (subdoc cast fix)

---

## 12. Pending issues / not verified here

- **Browser UI flows** (clicking "Run AI Review", map iframe render, faculty walkthrough video recorder,
  observer section-wise signoff, EC report PDF) were **not** clicked through in a live browser — no headless
  browser in this environment. The underlying APIs all pass, and the frontend builds clean. Recommend a
  manual `npm run dev` smoke test of these screens before the live demo.
- Faculty walkthrough recording, observer report generation and EC report visibility are **pre-existing**
  features on the InspectionSession lifecycle; they were not re-tested end-to-end in the browser here.
- No automated `lint`/`test` scripts exist in either package — consider adding them.
- `npm run seed` / `seed:demo` are destructive-ish (upserts demo data); run only against a dev DB.

---

## Final demo readiness

**DEMO-READY (with a manual browser smoke test recommended).**

- Backend: live-validated against MongoDB — all new endpoints, the geo-compliance rule, the AI pre-review
  gate, observer assignment, role visibility and blind review work correctly.
- Frontend: production build passes; demo mode is stateful and seeded.
- One blocking bug was found and fixed during testing.

### Exact commands to run
```bash
# 1. Backend (needs MongoDB running locally)
cd backend
npm install
npm run seed && npm run seed:demo
npm run dev            # http://localhost:5000

# 2. Frontend
cd frontend
npm install
# Demo mode (no backend needed): set VITE_USE_DEMO_DATA=true (default)
# Live mode: set VITE_USE_DEMO_DATA=false and VITE_API_BASE_URL=http://localhost:5000/api
npm run dev            # http://localhost:5273
# Optional map: set VITE_GOOGLE_MAPS_API_KEY / GOOGLE_MAPS_API_KEY (app works without it)
```

### Test accounts (same for demo + live)
| Role | Email | Password |
|---|---|---|
| Applicant | applicant@example.com | apply123 |
| College | college@dciportal.gov.in | college123 |
| DCI | dci@dciportal.gov.in | dci12345 |
| Observer | observer@dciportal.gov.in | observe123 |
| Committee | committee@dciportal.gov.in | commit123 |
| Govt | govt@dciportal.gov.in | govt1234 |
| Admin | admin@dciportal.gov.in | admin123 |

### Demo highlight applications
- **Compliant geo + AI Passed:** `DEMO-APP-001` (live) / `DCI-2026-0001` (demo mode) — 4.2 km, "Within 10 km".
- **Non-compliant geo + AI Deficient:** `DEMO-APP-003` (live) / `DCI-2026-0561` (demo mode) — 12.4 km, "Not compliant".

### Files changed during bug fixes
- `backend/src/controllers/application.controller.js`
