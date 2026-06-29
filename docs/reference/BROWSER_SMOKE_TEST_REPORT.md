# Browser Smoke Test Report — Dental Approval Workflow

**Branch:** `ankush`
**Date:** 2026-06-13
**Mode tested:** Frontend demo mode (`VITE_USE_DEMO_DATA=true`, the default) driven through a real browser.

| Item | Value |
|---|---|
| Browser | **Google Chrome** (system Chrome, driven by Playwright 1.60.0, headless) |
| Frontend URL | http://localhost:5273 |
| Backend URL | http://localhost:5000 (live, MongoDB-backed; healthy) |
| Viewport | 1440 × 900 / 1440 × 1000 |
| Google Maps key | not set → map fallback path exercised (no crash) |

> The frontend serves all non-auth data from the in-memory demo engine by default, so this browser
> pass validates the **demo-mode UI click-through**. The live backend APIs were separately validated in
> `TEST_REPORT.md`.

---

## Accounts tested
applicant@example.com / apply123 · college@dciportal.gov.in / college123 · dci@dciportal.gov.in / dci12345 ·
observer@dciportal.gov.in / observe123 · committee@dciportal.gov.in / commit123 · govt@dciportal.gov.in / govt1234 ·
admin@dciportal.gov.in / admin123

---

## Screens / flows tested
Login (6 roles) · Dashboard · Applications list · Application detail (all new panels) · AI Review panel +
button · Seat Requirement Checklist (50 vs 100) · Medical Distance Map (compliant + non-compliant) ·
Observer Assignment panel · Observer queue · Reports · Inspections · New Application.

---

## Passed cases (26 / 26)

### Phase 1 — Login smoke (real browser, console captured)
| Case | Result |
|---|---|
| Login applicant → /dashboard | ✅ no hard errors |
| Login college → /dashboard | ✅ |
| Login dci → /dashboard | ✅ |
| Login observer → /dashboard | ✅ |
| Login committee → /dashboard | ✅ |
| Login govt → /dashboard | ✅ |

### Phase 2 — Application detail panels (DCI)
| Case | Result |
|---|---|
| AI pre-review panel renders | ✅ |
| Seat Requirement Checklist renders | ✅ |
| Medical distance panel renders | ✅ |
| Observer assignment panel renders | ✅ |
| Seat chip (50/100) renders | ✅ |
| No undefined/null/React hard errors on detail | ✅ |

### Phase 3 — AI review button (no reload)
| Case | Result |
|---|---|
| "Run AI review" → verdict + score render without page reload | ✅ |
| No hard errors during AI review | ✅ |

### Phase 4 — Medical distance map / badges
| Case | Result |
|---|---|
| `DCI-2026-0001` compliant — **4.2 km, "Within 10 km" badge** | ✅ |
| `DCI-2026-0561` non-compliant — **12.4 km, "Not compliant" badge** | ✅ |
| Map fallback renders without Google Maps key (no crash) | ✅ |

### Phase 5 — Dynamic 50/100 checklist (backend/spec-driven)
| Case | Result |
|---|---|
| 100-seat app shows dental chairs **≥ 200** + "100 seats" chip | ✅ |
| 50-seat app shows dental chairs **≥ 100** + "50 seats" chip | ✅ |
| Checklist values **change** between 50 and 100 (not hardcoded) | ✅ (≥200 vs ≥100) |

### Phase 6 — Observer assignment gate
| Case | Result |
|---|---|
| Assign blocked while AI review not Passed (button disabled) | ✅ (gate works) |
| Assign enabled + click → "Observer assigned / Awaiting Walkthrough" message | ✅ |
| Observer queue visible after login as observer | ✅ |

### Phase 7 — Regression routes (admin, console captured)
| Route | Result |
|---|---|
| /dashboard | ✅ |
| /dashboard/applications | ✅ |
| /dashboard/reports | ✅ |
| /dashboard/inspections | ✅ |
| /dashboard/applications/new | ✅ |

**Browser console:** no red runtime errors, no `undefined/null`/`cannot read` crashes, no failed critical
API calls, no infinite loaders across all tested screens.

---

## Failed cases
- None outstanding.

## Bugs found
- No application/runtime bugs found in the browser pass.
- Two **initial test-harness false negatives** (not app bugs), both resolved in the test script:
  1. Card selector `hasText: 'DCI-2026-0561'` also matched the draft `DCI-2026-0561D` card → switched to an
     exact text-node match.
  2. A `\b` RegExp in the Playwright `filter` matched nothing → replaced with exact `getByText`.

## Bugs fixed
- None in application code (no blocking browser bug was found).

## Files changed
- `frontend/src/lib/demoApi.js` — **demo-data only**: seeded a `Passed` AI pre-review on demo application
  `DCI-2026-0001` (which already had a compliant medical attachment) so the *"AI Passed → Observer
  Assignment enabled"* path is demonstrable in the browser. This is consistent with the existing demo
  seeding (e.g. the `Deficient` review already seeded on `DCI-2026-0561`) and is non-breaking; production
  build re-verified green afterward. No logic/component code was changed.

---

## Pending manual checks (not automatable here)
These are pre-existing `InspectionSession` features reachable in the UI but not click-driven in this pass:
- **Faculty/College walkthrough recorder** — opening the recorder, uploading/simulating a video, and the
  capture of recordedBy / designation / device / GPS / duration metadata.
- **Observer section-wise signoff → report generation** — the full Accept/Conditional/Reject signoff and
  the generated report contents (application no, college, intake, AI score, observer decision, distance
  proof, checklist, recommendation).
- **EC/Committee end-to-end status progression** in the browser (EC Review → LoI → Permission → Approved).
- **Live-backend browser run** (`VITE_USE_DEMO_DATA=false` + `VITE_API_BASE_URL=http://localhost:5000/api`)
  — the live APIs were validated programmatically in `TEST_REPORT.md`, but not click-driven in a browser.

Recommend a 5-minute manual walk of the recorder + observer signoff screens before the demo.

---

## Final status: **DEMO-READY**

- 26/26 automated browser checks passed in real Chrome.
- All 7 role logins land correctly; all four new panels render; AI-review button updates without reload;
  50 vs 100 checklist is dynamic; compliant/non-compliant distance badges are correct; observer-assignment
  gate behaves correctly and the assign action works once AI review passes.
- No runtime/console crashes on any tested screen.

### Commands
```bash
# Backend (needs MongoDB)
cd backend && npm install && npm run seed && npm run seed:demo && npm run dev   # :5000

# Frontend
cd frontend && npm install && npm run dev                                        # :5273 (demo mode default)
```
