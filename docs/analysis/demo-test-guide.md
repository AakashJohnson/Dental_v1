# Demo Test Guide — DCI Portal (POC)

Step-by-step instructions to bring up the stack and exercise every remediated
flow end-to-end. Detection is **mocked** (deterministic, flagged `mock:true`);
everything downstream (state machine, compliance/severity engine, EC approval
matrix, WF7 loop, SLA, roles, fees) is **real**.

> Where spec prose disagrees, doc 03 (the 12-state machine) is authoritative.

---

## 0. Prerequisites

- Node 18+ and npm
- Python 3.12/3.13 (for the detection service; mock backend needs no GPU/Torch)
- MongoDB running on `mongodb://127.0.0.1:27017` (local `mongod` or `docker run -p 27017:27017 mongo:7`)

---

## 1. Start the stack

Open three terminals from the repo root `d:\Anuvadhini\dental-main`.

### 1a. Backend (port 5000)
```bash
cd backend
npm install            # installs deps incl. pdfkit
npm run seed           # master data: 7 workflows, 10 NormSets, fee schedule, 14 roles
npm run seed:demo      # demo cases: all 12 states, 7 workflows, clean+deficient colleges, WF7 + adverse
npm run dev            # http://localhost:5000  (health: /health)
```
Expected seed output ends with:
`scenarios: clean=Backwaters Dental Institute deficient=Awadh Dental College; faculty: 3 (1 ghost); +Withdrawn adverse case`

### 1b. Detection service (port 8000) — mock
```bash
cd detection-service
python -m venv .venv && .venv\Scripts\activate
python -m pip install -r requirements-docker.txt
python -m uvicorn main:app --reload --port 8000
```

### 1c. Frontend (port 5273)
`frontend/.env.local` must contain `VITE_USE_DEMO_DATA=false` so the UI talks to the **real** backend (not the in-memory demo engine). It already does; verify:
```bash
cd frontend
cat .env.local        # VITE_USE_DEMO_DATA=false, VITE_API_BASE_URL=http://localhost:5000/api
npm install
npm run dev           # http://localhost:5273
```

---

## 2. Demo logins (one per role)

| Role | Email | Password |
|---|---|---|
| Applicant | applicant@example.com | apply123 |
| College | college@dciportal.gov.in | college123 |
| Consultant *(new)* | consultant@dciportal.gov.in | consult1 |
| Scrutiny Officer *(new)* | scrutiny@dciportal.gov.in | scrutiny1 |
| Case Officer *(new)* | caseofficer@dciportal.gov.in | caseoff1 |
| Compliance Officer *(new)* | compliance@dciportal.gov.in | comply1 |
| Inspector | inspector@dciportal.gov.in | inspect123 |
| Assessor | assessor@dciportal.gov.in | assess123 |
| Observer | observer@dciportal.gov.in | observe123 |
| DCI Secretariat | dci@dciportal.gov.in | dci12345 |
| Expert Committee | committee@dciportal.gov.in | commit123 |
| Government | govt@dciportal.gov.in | govt1234 |
| Admin | admin@dciportal.gov.in | admin123 |

Seeded reference cases: **DEMO-WF7-001** (deficient college, drives the compliance
loop), **DEMO-ADVERSE-001** (Withdrawn / §16A), **DEMO-COMMITTEE-001** (EC Review),
**DEMO-GOVT-001** (LoI Issued), plus **DEMO-APP-001…024** spanning every state.

---

## 3. UI walkthrough (happy path → approval)

1. **Login as College** → Dashboard → **New Application**. Pick a workflow
   (e.g. *Establishment*), intake 100, fill the form, upload the mandatory
   documents. Open **Payments** — the fee is computed from the schedule
   (a Government college shows ₹0 exempt). Submit.
   - *Out-of-window check:* for `establishment`/`seat-increase`/`pre-pg` a
     non-admin submitting outside the statutory window is blocked (FR-APP-5).
2. **Login as DCI / Scrutiny Officer** → open the case → move it through
   **Under Scrutiny → Inspection Scheduled** (only legal transitions are
   offered; the matrix rejects illegal ones).
3. **Inspection** → allocate/observer → run **AI analysis**. On the report you
   see the **⚠ Simulated detection** badge and a severity-classified deficiency
   list, an overall verdict, and an engine-suggested EC outcome.
4. **Login as Assessor** (twice, two different assessors) → **co-sign** the Joint
   Assessment Report. Two distinct signatures seal it (24h-rule recorded).
5. **Login as Committee** → the EC decision screen offers the **7-outcome
   vocabulary**. Choose *No Deficiency* (clean) to recommend → **Awaiting
   Government**.
6. **Login as Government** → issue **LoI** (capture bank-guarantee figure) →
   issue **Letter of Permission** (verification ID generated) → **Approve**.
   The college profile updates to Recognised with the granted seats.

---

## 4. UI walkthrough (deficiency / WF7 loop) — use the deficient college

1. **Login as DCI** → open **DEMO-WF7-001** (Awadh Dental College, scenario
   `deficient`) → its inspection → **Run AI analysis**.
   - The mock detection returns shortfalls: chairs/beds short, OPD census
     mismatch, faculty absent both days, ghost faculty, missing CCTV/STP/fire →
     **severity band = integrity, verdict = Deficient, suggested = "Not Considered"**.
2. **Login as Committee** → EC decision → choose **Ask Compliance**. The engine's
   deficiencies are copied onto the case as **per-line** items; status →
   **Deficiency Raised**.
3. **Login as College** → respond to **each** deficiency line individually
   (reply + evidence) — you cannot clear them all with one upload — then **Submit
   Compliance** → status **Compliance Submitted**.
4. **Login as Compliance Officer** → **compliance-backlog** → **verify**: mark
   each line Resolved/Outstanding. You get the **resolved-vs-outstanding delta**
   and the case **re-enters Inspection Scheduled** (WF7 re-verification).
5. Re-inspect → EC re-decides (e.g. *Restrained to Lower Seats* = 50) → Govt LoI
   → LoP granted for the **restrained** seat count.

**Adverse path:** open **DEMO-ADVERSE-001** (periodic) to see a **Stoppage /
Withdrawal** (§16A) decision ending in the **Withdrawn** terminal state with a
hearing stub recorded.

---

## 5. API-level test (no UI) — curl/PowerShell

Get a token:
```bash
TOKEN=$(curl -s -X POST http://localhost:5000/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"committee@dciportal.gov.in","password":"commit123"}' \
  | node -e "let d='';process.stdin.on('data',c=>d+=c).on('end',()=>console.log(JSON.parse(d).data.token))")
```

Then exercise the new endpoints:
```bash
# Pipeline by stage + SLA breach/approaching
curl -s http://localhost:5000/api/analytics/pipeline       -H "Authorization: Bearer $TOKEN"
# Integrity / fraud flags (ghost faculty across colleges + census mismatch)
curl -s http://localhost:5000/api/analytics/fraud-flags    -H "Authorization: Bearer $TOKEN"
# Approval outcomes by EC vocabulary + capacity by state
curl -s http://localhost:5000/api/analytics/outcomes       -H "Authorization: Bearer $TOKEN"
# Deficiency analytics by severity/clause
curl -s http://localhost:5000/api/analytics/deficiencies   -H "Authorization: Bearer $TOKEN"

# EC decision using the full vocabulary (on an EC-Review case <APP_ID>)
curl -s -X POST http://localhost:5000/api/applications/<APP_ID>/committee-review \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"outcome":"Restrained to Lower Seats","restrainedToSeats":50,"remarks":"Gross infra deficiency."}'

# SLA + fee quote for a case
curl -s http://localhost:5000/api/applications/<APP_ID>/sla        -H "Authorization: Bearer $TOKEN"
curl -s http://localhost:5000/api/applications/<APP_ID>/fee-quote  -H "Authorization: Bearer $TOKEN"
```

Run the mocked detection on a session (DCI token) and read severity output:
```bash
# POST /api/inspections/<SESSION_ID>/analyze   → status AIAnalysed
# GET  /api/inspections/<SESSION_ID>           → .compliance.severityBand / .suggestedOutcome
```

EC outcome vocabulary accepted by `committee-review`:
`No Deficiency` · `Approve on Undertaking` · `Ask Compliance` ·
`Not Granted Till Rectified` · `Restrained to Lower Seats` · `Not Considered` ·
`Stoppage / Withdrawal`.

---

## 6. What to verify (acceptance)

| Check | Expected |
|---|---|
| 12-state transitions | Illegal transitions rejected with "Allowed from X: …"; `stateHistory` records each move |
| Intake-scaled norms | 100-seat case requires 200 chairs (not flat 10); NormSet-driven |
| Severity engine | Deficient scenario → band `integrity`, verdict `Deficient`, suggested `Not Considered` |
| EC vocabulary | All 7 outcomes settable; restrain captures seats; on-undertaking captures text |
| Per-line compliance | Must respond to each deficiency before submitting; WF7 verify returns delta |
| Mocked detection | Every AI finding carries `mock:true`; UI shows **⚠ Simulated detection** |
| Ghost faculty | `fraud-flags` lists Dr. M. Verma (2 colleges) |
| Fees | Computed by workflow/intake; Government college exempt (₹0) |
| Roles | 14 roles; new staff roles can view cases; capability matrix gates actions |
| Adverse | §16A Stoppage/Withdrawal → `Withdrawn` terminal state + hearing stub |

---

## 7. Notes / known POC simplifications

- **Mocked:** all new DantaDrishti detection points (census, attendance, area,
  CCTV/STP/fire, ghost-faculty, low-confidence routing) — behind
  `mock-detection.service.js`; scenario set per college (`detectionScenario`).
- **Stubbed:** e-sign (recorded signature + verification ID, no vendor), hearing
  (flag + remarks), biometric/Aadhaar (synthetic IDs).
- **Deferred:** parallel per-specialty MDS assessment, renewal carry-forward,
  ≥60%-built construction gate (single-stream assessment for the POC).
- State strings retained (mapped to doc-03 canonical via `CANONICAL_STATES`) to
  keep the existing UI stable.

See [implementation-checklist.md](implementation-checklist.md) for the full
item-by-item status.
