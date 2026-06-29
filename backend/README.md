# DCI portal Backend

Node.js + Express + MongoDB backend for the DCI portal dental-college approval
portal and the **DantaDrishti** AI inspection module. Built to the spec in
`dci_portal_backend_documentation.md`.

## Stack
- Express 4 (REST), Mongoose 8 (MongoDB)
- JWT auth (`bcryptjs` hashing), role-based access control
- Multer uploads → local storage with SHA-256 hashing
- Helmet, CORS, express-rate-limit
- Morgan logging

## Setup

```bash
cd backend
cp .env.example .env        # edit MONGO_URI / JWT_SECRET
npm install
npm run seed                # load master data + demo users
npm run seed:demo           # add idempotent role-dashboard demo records
npm run dev                 # start with --watch (or: npm start)
```

Server: `http://localhost:5000`, health check at `/health`.
Uploaded files are served from `/files/...`.

### Requires MongoDB
Point `MONGO_URI` at a local mongod or a MongoDB Atlas cluster.

## Demo users (created by seed) — one per role
| Role | Email | Password |
|---|---|---|
| applicant | applicant@example.com | apply123 |
| college | college@dciportal.gov.in | college123 |
| inspector | inspector@dciportal.gov.in | inspect123 |
| assessor | assessor@dciportal.gov.in | assess123 |
| observer | observer@dciportal.gov.in | observe123 |
| dci | dci@dciportal.gov.in | dci12345 |
| committee | committee@dciportal.gov.in | commit123 |
| govt | govt@dciportal.gov.in | govt1234 |
| university | university@dciportal.gov.in | univ1234 |
| admin | admin@dciportal.gov.in | admin123 |

> Change these before any non-local deployment.

## Key endpoints

Public (no auth):
```
GET  /api/public/home
GET  /api/analytics/kpis
GET  /api/analytics/state-distribution
GET  /api/colleges            ?search&state&city&status&program&grade&page&limit&sort
GET  /api/colleges/:id
GET  /api/workflows
GET  /api/workflows/:key
GET  /api/document-families
GET  /api/regulations         ?category&sectionNo
GET  /api/equipment-requirements
GET  /api/eligibility-rules
GET  /api/guarantee-rules
GET  /api/approval-process
GET  /api/inspection/about
```

Auth:
```
POST /api/auth/register   { name, email, password, role? }
POST /api/auth/login      { email, password }   -> { token, user }
GET  /api/auth/me         (Bearer token)
```

Applications (Bearer token):
```
POST  /api/applications
GET   /api/applications
GET   /api/applications/:id
PATCH /api/applications/:id
GET   /api/applications/:id/readiness
POST  /api/applications/:id/payment
POST  /api/applications/:id/submit
PATCH /api/applications/:id/status        (dci/admin)
POST  /api/applications/:id/deficiencies  (dci/admin)
POST  /api/applications/:id/compliance
POST  /api/applications/:id/committee-review  (committee/admin)
POST  /api/applications/:id/loi           (govt/admin)
POST  /api/applications/:id/permission    (govt/admin)
POST  /api/applications/:applicationId/documents   (multipart: file, documentTypeId)
GET   /api/applications/:applicationId/documents
PATCH /api/documents/:id/verify           (dci/admin/university)
```

Submission requires complete application fields, a recorded payment, and every
mandatory document type. Inspection scheduling requires verified mandatory
documents and no open deficiencies. Application lifecycle transitions are
enforced server-side.

Inspections — DantaDrishti (Bearer token):
```
POST  /api/inspections                    { applicationId, collegeId, workflowKey, scheduledAt, assessorId, observerIds }
GET   /api/inspections
GET   /api/inspections/:sessionId
PATCH /api/inspections/:sessionId/start   { mode, location, cameraDeviceInfo }
POST  /api/inspections/:sessionId/events  { events: [...] }
POST  /api/inspections/:sessionId/evidence  (multipart file OR { image: dataUrl, detectedObjects })
PATCH /api/inspections/:sessionId/counts  { summaryCounts }
PATCH /api/inspections/:sessionId/complete  -> server-side score + verdict
POST  /api/inspections/:sessionId/report  -> report URL + audit hash
PATCH /api/inspections/:sessionId/review  { status, reviewRemarks }
```

Admin (admin only):
```
GET   /api/admin/dashboard
GET   /api/admin/users
PATCH /api/admin/users/:id/status
GET   /api/admin/audit-logs
POST  /api/admin/master/workflows
POST  /api/admin/master/equipment-requirements
POST  /api/admin/master/regulations
POST  /api/admin/master/document-types
```

## Scoring (server-side, enforces minimum counts)
`satisfied = detectedCount >= requirement.min`; critical weight 2, normal 1.
`score = weightedGot / weightedTotal * 100`. Verdict: `>=80 && no critical
missing → Recommended`, `>=50 → Conditional`, else `Deficient`. Frontend-claimed
counts are reconciled against stored detection events before scoring.

## Notes / placeholders
- File storage is local (`uploads/`). Swap `services/storage.service.js` for
  S3/Cloudinary without touching controllers.
- Virus scan / OCR / clause-validation are recorded as `Pending` statuses;
  wire ClamAV / Tesseract into async workers later.
- Report generation outputs HTML (hashed + stored). Replace
  `services/report.service.js` with pdf-lib/Puppeteer for true PDFs.
