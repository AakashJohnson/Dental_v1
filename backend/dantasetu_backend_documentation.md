# DantaSetu Backend Development Documentation

Project analyzed from uploaded frontend: `dental-Aakash.zip`  
Frontend stack: React 18 + Vite + React Router + Tailwind CSS + Framer Motion + Lucide Icons  
Frontend app name in `package.json`: `@dantasetu/web`  
Purpose: Dental Council of India style digital approval portal with AI-assisted online dental college inspection module called **DantaDrishti**.

---

## 1. Existing frontend route map

The app is currently a public-only frontend. Routes are defined in `src/App.jsx`.

| Route | React page | Current behavior | Backend requirement |
|---|---|---|---|
| `/` | `Home.jsx` | Landing page with KPIs, state distribution, top colleges, approval workflow, document preview, personas, AI agents, workflow cards | APIs for KPIs, state analytics, featured colleges, workflow summaries, document family summary, personas, AI agents |
| `/colleges` | `Colleges.jsx` | Search/filter dental colleges by name, city, state, status, grade; static list | College directory API with search, filters, pagination, status, grades, program details |
| `/workflows` | `Workflows.jsx` | Shows all 7 approval / inspection workflow types | Workflow master-data API |
| `/workflows/:key` | `WorkflowDetail.jsx` | Shows stages, checks, fees, SLA, clauses, documents for selected workflow; links to inspection | Workflow detail API by key, inspection checklist rules, linked document requirements |
| `/process` | `Process.jsx` | Shows 4-phase approval process, land requirements, chair plan | Approval-process master-data API; regulatory rules API |
| `/documents` | `Documents.jsx` | Shows document families and features like SHA-256, OCR, clause validation | Document upload, document family, OCR/validation, hash, virus scan, status APIs |
| `/regulations` | `Regulations.jsx` | Shows DCI regulation sections, eligibility, bank guarantees | Regulation clauses API, eligibility rules, guarantee rules |
| `/inspection` | `Inspection.jsx` | Runs browser-side COCO-SSD detection, captures snapshots locally, logs detections locally, computes score locally | Inspection session API, evidence upload API, detection-event API, compliance scoring API, final report generation/export API |
| `/about` | `About.jsx` | Explains how DantaDrishti detection works and shows equipment checklist | Detection-method info API and equipment-rule API, if content must be editable |

---

## 2. Current frontend data sources to move into backend

All major data is currently stored in `src/lib/data.js`. Backend should expose these as master-data APIs and admin-editable records where required.

### 2.1 Static arrays in frontend

| Frontend constant | Meaning | Backend collection/table |
|---|---|---|
| `TAGLINES` | Multilingual hero taglines | `site_content` or `taglines` |
| `TRUST_BAR` | Trust badges shown on homepage | `site_content` |
| `ELIGIBILITY` | Who can apply under Regulation 6(1) | `eligibility_rules` |
| `LAND_REQUIREMENTS` | Intake-wise land and built-up area rules | `infrastructure_rules` |
| `DENTAL_CHAIR_PLAN` | Phased dental chair requirements by year and intake | `chair_requirement_rules` |
| `PROCESS_PHASES` | 4-phase approval journey | `approval_phases` |
| `DOCUMENT_FAMILIES` | Required document families and document types | `document_families`, `document_types` |
| `PERSONAS` | Portal user roles/personas | `roles`, `personas` |
| `AI_AGENTS` | AI agent cards | `ai_agents` |
| `COLLEGES` | Demo college directory | `colleges` |
| `STATE_DISTRIBUTION` | State-wise college analytics | Derived from `colleges`, or cached in `analytics_snapshots` |
| `KPIS` | Homepage metrics | Derived analytics API |
| `WORKFLOWS` | 7 inspection/approval workflows | `workflows`, `workflow_stages`, `workflow_checks` |
| `EQUIPMENT_CHECKLIST` | Equipment categories and minimums | `equipment_requirements` |
| `COCO_TO_REQUIREMENT` | Mapping from AI detected object class to DCI requirement | `ai_detection_mappings` |

---

## 3. Recommended backend stack

Because your earlier backend work was Node/Express/MongoDB, the cleanest setup is:

- **Node.js + Express.js** for REST APIs
- **MongoDB + Mongoose** for database models
- **JWT authentication** for login/session
- **Multer** for file uploads
- **Cloudinary / AWS S3 / local storage** for uploaded documents and inspection evidence
- **Sharp** for image compression/metadata
- **pdf-lib / Puppeteer** for inspection report PDF generation
- **Tesseract OCR / external OCR API** for document text extraction
- **ClamAV or cloud malware scanning** for file safety
- **Winston + Morgan** for logs
- **Helmet + CORS + rate-limit** for security

Suggested backend folder structure:

```txt
backend/
  src/
    server.js
    app.js
    config/
      db.js
      env.js
      storage.js
    middleware/
      auth.js
      roles.js
      upload.js
      errorHandler.js
      validate.js
    models/
      User.js
      College.js
      Application.js
      Workflow.js
      DocumentFamily.js
      Document.js
      EquipmentRequirement.js
      InspectionSession.js
      InspectionEvidence.js
      InspectionEvent.js
      Regulation.js
      Notification.js
      AuditLog.js
    routes/
      auth.routes.js
      colleges.routes.js
      applications.routes.js
      workflows.routes.js
      documents.routes.js
      inspections.routes.js
      regulations.routes.js
      analytics.routes.js
      admin.routes.js
    controllers/
    services/
      scoring.service.js
      report.service.js
      ocr.service.js
      storage.service.js
      audit.service.js
    validators/
    seed/
      seedMasterData.js
    utils/
      apiResponse.js
      asyncHandler.js
```

---

## 4. User roles and access control

The frontend shows 10 personas. Backend should support role-based access control.

| Role key | Display name | Permissions |
|---|---|---|
| `applicant` | Applicant / Trust | Register, create applications, upload Form I documents, track status, respond to deficiencies |
| `college` | Dental College | Manage college profile, upload infrastructure/faculty/equipment data, view inspections |
| `inspector` | AI Inspector | Start inspection sessions, upload evidence, submit detection report |
| `assessor` | Field Assessor | Add observations, verify evidence, sign inspection proforma |
| `observer` | Virtual Observer | View live/recorded inspection, add independent remarks |
| `dci` | DCI Secretariat | Scrutiny, defect memos, EC note preparation, workflow status updates |
| `committee` | Executive Committee | Review inspection/application, recommendation decision |
| `govt` | Central Government | Issue LoI, permission, renewal, final approval/rejection |
| `university` | University | Validate affiliation/Form 5 documents |
| `admin` | Super Admin | Full control, master data, users, audit logs, analytics |

### Authentication endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| `POST` | `/api/auth/register` | Create applicant/college user |
| `POST` | `/api/auth/login` | Login and return JWT |
| `GET` | `/api/auth/me` | Current user profile |
| `POST` | `/api/auth/logout` | Optional token blacklist/logout |
| `POST` | `/api/auth/forgot-password` | Request password reset |
| `POST` | `/api/auth/reset-password` | Reset password |

---

## 5. Database design

### 5.1 User model

```js
User {
  _id,
  name,
  email,
  mobile,
  passwordHash,
  role, // applicant, college, inspector, assessor, observer, dci, committee, govt, university, admin
  organizationName,
  designation,
  state,
  district,
  isActive,
  lastLoginAt,
  createdAt,
  updatedAt
}
```

### 5.2 College model

Used by `/colleges`, homepage leaderboard, analytics, application linkage.

```js
College {
  _id,
  collegeCode,
  name,
  city,
  district,
  state,
  address,
  pincode,
  geoLocation: { lat, lng },
  grade, // A, B, C, D
  intake,
  chairs,
  beds,
  establishedYear,
  status, // Recognised, Permitted, Under Inspection, Deficient, Suspended
  programs: ["BDS", "MDS"],
  recognitionValidTill,
  universityName,
  website,
  contactEmail,
  contactPhone,
  createdBy,
  createdAt,
  updatedAt
}
```

### 5.3 Application model

Represents Form I / seat increase / renewal / recognition / PG / compliance process.

```js
Application {
  _id,
  applicationNo,
  applicantUserId,
  collegeId,
  workflowKey, // establishment, seat-increase, renewal, recognition, pre-pg, periodic, compliance
  purpose,
  intakeRequested,
  currentIntake,
  proposedIntake,
  academicYear,
  status, // Draft, Submitted, Under Scrutiny, Deficiency Raised, Inspection Scheduled, Inspection Completed, EC Review, LoI Issued, Approved, Rejected
  submittedAt,
  scrutiny: {
    assignedTo,
    status,
    remarks,
    defectMemoId,
    completedAt
  },
  fee: {
    amount,
    paymentMode,
    transactionId,
    paidAt,
    receiptUrl,
    status
  },
  decision: {
    recommendation, // Recommended, Conditional, Deficient, Rejected
    remarks,
    decidedBy,
    decidedAt
  },
  createdAt,
  updatedAt
}
```

### 5.4 Workflow model

Stores the 7 workflows from frontend.

```js
Workflow {
  _id,
  key,
  n,
  name,
  short,
  icon,
  accent,
  purpose,
  summary,
  checks: [String],
  clause,
  fee,
  sla,
  chairs,
  stages: [{ label, desc, order }],
  isActive,
  createdAt,
  updatedAt
}
```

### 5.5 Document family and document type models

```js
DocumentFamily {
  _id,
  family,
  clause,
  description,
  order,
  isActive
}

DocumentType {
  _id,
  familyId,
  name,
  requiredForWorkflows: [String],
  requiredForIntake: [50, 100],
  clause,
  isMandatory,
  allowedMimeTypes,
  maxSizeMb,
  order
}
```

### 5.6 Uploaded document model

```js
Document {
  _id,
  applicationId,
  collegeId,
  uploadedBy,
  familyId,
  documentTypeId,
  originalName,
  storageKey,
  fileUrl,
  mimeType,
  sizeBytes,
  sha256,
  virusScanStatus, // Pending, Clean, Infected, Failed
  ocrStatus, // Pending, Completed, Failed
  ocrText,
  validationStatus, // Pending, Valid, Invalid, Needs Review
  validationFindings: [{ rule, status, message, clause }],
  status, // Uploaded, Verified, Rejected, ReuploadRequired
  remarks,
  verifiedBy,
  verifiedAt,
  createdAt,
  updatedAt
}
```

### 5.7 Equipment requirement model

Backs `/about` and `/inspection` checklist.

```js
EquipmentRequirement {
  _id,
  key,
  label,
  clause,
  min,
  note,
  cocoClasses: [String],
  icon,
  critical,
  workflows: [String],
  isActive
}
```

### 5.8 Inspection session model

Core backend model for DantaDrishti.

```js
InspectionSession {
  _id,
  inspectionNo,
  applicationId,
  collegeId,
  workflowKey,
  purpose,
  mode, // Live, Demo, UploadedVideo
  status, // Scheduled, Started, Paused, Completed, Submitted, Reviewed, Accepted, Rejected
  scheduledAt,
  startedAt,
  endedAt,
  conductedBy,
  assessorId,
  observerIds: [UserId],
  cameraDeviceInfo,
  location: { lat, lng, address },
  score,
  verdict, // Recommended, Conditional, Deficient
  weightedGot,
  weightedTotal,
  summaryCounts: {
    dental_chair,
    hospital_bed,
    faculty,
    radiology,
    scrub,
    sterilisation,
    pharmacy
  },
  checklistResult: [{
    requirementKey,
    requiredMin,
    detectedCount,
    satisfied,
    critical,
    remarks
  }],
  reportPdfUrl,
  submittedAt,
  reviewedAt,
  reviewRemarks,
  createdAt,
  updatedAt
}
```

### 5.9 Inspection event model

Stores live detection log currently held only in React state.

```js
InspectionEvent {
  _id,
  sessionId,
  eventType, // system, detect, snapshot, warning, manual-note
  requirementKey,
  objectClass,
  confidence,
  bbox: [x, y, width, height],
  text,
  frameTime,
  createdAt
}
```

### 5.10 Inspection evidence model

Stores captured snapshots currently kept as base64 in frontend state.

```js
InspectionEvidence {
  _id,
  sessionId,
  applicationId,
  collegeId,
  uploadedBy,
  type, // snapshot, video, document, assessor-note
  fileUrl,
  storageKey,
  mimeType,
  sizeBytes,
  sha256,
  capturedAt,
  detectedObjects: [{
    objectClass,
    requirementKey,
    confidence,
    bbox
  }],
  remarks,
  createdAt
}
```

### 5.11 Regulation model

```js
Regulation {
  _id,
  regulationNo,
  title,
  sectionNo,
  body,
  category, // eligibility, fee, permission, renewal, guarantee, inspection
  sourceDocument,
  effectiveFrom,
  isActive,
  order
}
```

### 5.12 Audit log model

Mandatory for government/approval systems.

```js
AuditLog {
  _id,
  actorId,
  actorRole,
  action,
  entityType,
  entityId,
  before,
  after,
  ipAddress,
  userAgent,
  createdAt
}
```

---

## 6. Page-wise backend API documentation

## 6.1 Home page `/`

### Frontend data used

- `TAGLINES`
- `TRUST_BAR`
- `KPIS`
- `STATE_DISTRIBUTION`
- `COLLEGES`
- `WORKFLOWS`
- Components also show approval workflow, document library, personas, AI agents.

### Required APIs

#### `GET /api/public/home`

Returns everything needed for the landing page.

```json
{
  "success": true,
  "data": {
    "taglines": [],
    "trustBar": [],
    "kpis": {
      "colleges": 313,
      "states": 28,
      "rated": 232,
      "applicationsThisCycle": 47,
      "chairsInspected": 18420,
      "inspectionsAi": 96
    },
    "stateDistribution": [],
    "featuredColleges": [],
    "workflows": [],
    "documentFamilies": [],
    "personas": [],
    "aiAgents": []
  }
}
```

#### `GET /api/analytics/kpis`

Should compute live KPIs from database:

- total colleges
- total states covered
- rated colleges
- applications in current cycle
- total chairs inspected from completed inspection sessions
- number of AI inspections completed

#### `GET /api/analytics/state-distribution`

Filters:

```txt
?year=2026&status=Recognised
```

Response:

```json
{
  "success": true,
  "data": [
    { "state": "Karnataka", "total": 48, "rated": 41, "gradeA": 19 }
  ]
}
```

---

## 6.2 Colleges page `/colleges`

### Current frontend features

- Search by college name, city, state.
- Filter by status: `All`, `Recognised`, `Permitted`, `Under Inspection`.
- Display grade, intake, chairs, beds, established year, programs.
- Counts status tabs.

### Required API

#### `GET /api/colleges`

Query parameters:

```txt
search=Pune
state=Maharashtra
city=Pune
status=Recognised
program=BDS
grade=A
page=1
limit=12
sort=name
```

Response:

```json
{
  "success": true,
  "data": {
    "items": [
      {
        "id": "dc-001",
        "name": "Bharat Institute of Dental Sciences",
        "city": "Pune",
        "state": "Maharashtra",
        "grade": "A",
        "intake": 100,
        "chairs": 210,
        "beds": 120,
        "established": 2009,
        "status": "Recognised",
        "programs": ["BDS", "MDS"]
      }
    ],
    "pagination": { "page": 1, "limit": 12, "total": 313, "pages": 27 },
    "counts": {
      "All": 313,
      "Recognised": 210,
      "Permitted": 80,
      "Under Inspection": 23
    }
  }
}
```

#### `GET /api/colleges/:id`

Detailed profile:

- college profile
- programs
- approvals
- documents
- inspection history
- application history
- deficiency history

#### Protected college/admin APIs

| Method | Endpoint | Role |
|---|---|---|
| `POST` | `/api/colleges` | admin, dci |
| `PATCH` | `/api/colleges/:id` | admin, dci, college owner |
| `DELETE` | `/api/colleges/:id` | admin only |
| `GET` | `/api/colleges/:id/inspections` | admin, dci, college, inspector |
| `GET` | `/api/colleges/:id/applications` | admin, dci, college |

---

## 6.3 Workflows page `/workflows`

### Current workflows

The frontend defines 7 workflows:

1. `establishment` — Establishment of a New Dental College / Starting of PG Course
2. `seat-increase` — Increase of BDS / MDS Seats
3. `renewal` — Renewal of BDS / MDS Courses
4. `recognition` — Recognition of BDS / MDS Course
5. `pre-pg` — Pre-PG Inspection
6. `periodic` — Periodic Inspection
7. `compliance` — Compliance Verification Inspection

### Required API

#### `GET /api/workflows`

Response:

```json
{
  "success": true,
  "data": [
    {
      "key": "establishment",
      "n": 1,
      "name": "Establishment of a New Dental College / Starting of PG Course",
      "short": "New College / New PG",
      "purpose": "Starting",
      "summary": "The first inspection in the process...",
      "clause": "Reg. 5–10 · Dentists Act §10A",
      "fee": "₹3.00 lakh (non-refundable)",
      "sla": "Window 1 Aug – 30 Sep · 3 inspections incl.",
      "chairs": "20 → 125 (50-seat) · 25 → 250 (100-seat), phased"
    }
  ]
}
```

---

## 6.4 Workflow detail page `/workflows/:key`

### Current frontend features

- Gets `key` from route param.
- Finds matching workflow from `WORKFLOWS`.
- Shows workflow hero, legal basis, fee, SLA, dental chair requirement.
- Shows workflow stages.
- Shows checks.
- Shows document families.
- Launches `/inspection?process=<workflowKey>`.

### Required API

#### `GET /api/workflows/:key`

Response:

```json
{
  "success": true,
  "data": {
    "key": "establishment",
    "name": "Establishment of a New Dental College / Starting of PG Course",
    "purpose": "Starting",
    "summary": "...",
    "checks": ["Land (≥5 acres) & title", "Building & built-up area"],
    "clause": "Reg. 5–10 · Dentists Act §10A",
    "fee": "₹3.00 lakh (non-refundable)",
    "sla": "Window 1 Aug – 30 Sep · 3 inspections incl.",
    "chairs": "20 → 125 (50-seat) · 25 → 250 (100-seat), phased",
    "stages": [
      { "label": "Scheme submission (Form I)", "desc": "...", "order": 1 }
    ],
    "documentFamilies": [],
    "equipmentRequirements": []
  }
}
```

---

## 6.5 Process page `/process`

### Current frontend data

- `PROCESS_PHASES`
- `LAND_REQUIREMENTS`
- `DENTAL_CHAIR_PLAN`

### Required APIs

#### `GET /api/approval-process`

Response:

```json
{
  "success": true,
  "data": {
    "phases": [
      {
        "n": 1,
        "key": "scheme",
        "title": "Scheme Submission (Form I)",
        "clause": "Reg. 5 & 7",
        "window": "1 Aug – 30 Sep",
        "desc": "...",
        "items": []
      }
    ],
    "landRequirements": [
      { "intake": "50 admissions", "land": "5 acres", "year1BuiltUp": "30,000 sq.ft.", "year3BuiltUp": "50,000 sq.ft." }
    ],
    "chairPlan": [
      { "year": "1st year", "intake50": 20, "intake100": 25 }
    ]
  }
}
```

---

## 6.6 Documents page `/documents`

### Current frontend features

- Shows total 39 documents across 8 families.
- Shows document features: SHA-256 hashed, virus + OCR scanned, clause validated.
- Shows document family cards and item list.

### Required APIs

#### `GET /api/document-families`

Response:

```json
{
  "success": true,
  "data": [
    {
      "id": "family1",
      "family": "Constitution & Eligibility",
      "count": 6,
      "clause": "Reg. 6(1)",
      "items": [
        { "id": "doc1", "name": "Trust/Society deed", "mandatory": true }
      ]
    }
  ]
}
```

#### `POST /api/applications/:applicationId/documents`

Protected: applicant/college/admin.

Form-data:

```txt
file=<PDF/DOC/DOCX/JPG/PNG>
documentTypeId=<id>
familyId=<id>
```

Backend process:

1. Validate file type and size.
2. Generate SHA-256 hash.
3. Store file in S3/local storage.
4. Run virus scan.
5. Run OCR if PDF/image.
6. Run validation rules against document type.
7. Save `Document` record.
8. Add audit log.

Response:

```json
{
  "success": true,
  "message": "Document uploaded successfully",
  "data": {
    "documentId": "...",
    "sha256": "...",
    "virusScanStatus": "Pending",
    "ocrStatus": "Pending",
    "validationStatus": "Pending"
  }
}
```

#### `GET /api/applications/:applicationId/documents`

Returns all uploaded documents grouped by family.

#### `PATCH /api/documents/:id/verify`

Role: dci/admin/university depending on document.

```json
{
  "status": "Verified",
  "remarks": "Document is valid as per Form 4 requirement"
}
```

---

## 6.7 Regulations page `/regulations`

### Current frontend content

- Regulation sections 5, 6, 7, 8, 9, 10, 11/11A.
- Eligibility rules under Reg. 6(1).
- Bank guarantee values: ₹100 lakh for 50 admissions and ₹200 lakh for 100 admissions.

### Required APIs

#### `GET /api/regulations`

Filters:

```txt
?category=eligibility
?sectionNo=6
```

Response:

```json
{
  "success": true,
  "data": [
    {
      "sectionNo": "6",
      "title": "Eligibility & qualifying criteria",
      "body": "Defines who may apply...",
      "category": "eligibility"
    }
  ]
}
```

#### `GET /api/eligibility-rules`

Returns eligibility list used on regulations page.

#### `GET /api/guarantee-rules`

Returns guarantee requirements based on intake.

---

## 6.8 About page `/about`

### Current frontend content

Explains AI detection steps:

1. Capture live video walkthrough.
2. Detect objects using COCO-SSD in browser.
3. Map detected objects to DCI Annexure-II categories.
4. Score and generate report.

### Required API

#### `GET /api/inspection/about`

Optional, only needed if this content should be CMS editable.

#### `GET /api/equipment-requirements`

Response:

```json
{
  "success": true,
  "data": [
    {
      "key": "dental_chair",
      "label": "Dental Chair / Operating Unit",
      "clause": "Annexure II · Reg. 6(2)(i)",
      "min": 10,
      "note": "Minimum 10 dental chairs & units of prescribed specification.",
      "cocoClasses": ["chair"],
      "critical": true
    }
  ]
}
```

---

## 6.9 Inspection page `/inspection?process=<workflowKey>`

This is the most important backend module.

### Current frontend behavior

- User chooses inspection type from workflow selector.
- Camera starts using browser `navigator.mediaDevices.getUserMedia`.
- TensorFlow.js COCO-SSD model detects objects inside browser.
- Object classes are mapped:
  - `chair` → `dental_chair`
  - `bed` → `hospital_bed`
  - `person` → `faculty`
  - `tv`, `laptop`, `monitor` → `radiology`
  - `sink` → `scrub`
  - `bottle`, `cup`, `vase` → `sterilisation`
  - `refrigerator` → `pharmacy`
- Detection log is stored only in React state.
- Evidence snapshots are stored only in browser memory as base64.
- Score is calculated in frontend:
  - critical items have weight 2
  - non-critical items have weight 1
  - score = detected weighted categories / total weighted categories
  - verdict:
    - `>=80` Recommended
    - `>=50` Conditional
    - `<50` Deficient
- Export report currently uses `window.print()` only.

### Required backend flow

#### Step 1: Create/schedule inspection

`POST /api/inspections`

```json
{
  "applicationId": "...",
  "collegeId": "...",
  "workflowKey": "establishment",
  "scheduledAt": "2026-06-10T10:30:00+05:30",
  "assessorId": "...",
  "observerIds": ["..."]
}
```

Response:

```json
{
  "success": true,
  "data": {
    "sessionId": "...",
    "inspectionNo": "INS-2026-0001",
    "status": "Scheduled"
  }
}
```

#### Step 2: Start inspection session

`PATCH /api/inspections/:sessionId/start`

```json
{
  "mode": "Live",
  "location": { "lat": 18.5204, "lng": 73.8567, "address": "Pune" },
  "cameraDeviceInfo": "Chrome Camera 1280x720"
}
```

#### Step 3: Send detection events from frontend

`POST /api/inspections/:sessionId/events`

Batch request recommended every 2–5 seconds, not every frame.

```json
{
  "events": [
    {
      "eventType": "detect",
      "requirementKey": "dental_chair",
      "objectClass": "chair",
      "confidence": 0.91,
      "bbox": [120, 60, 180, 220],
      "frameTime": 12.4,
      "text": "Detected Dental Chair / Operating Unit"
    }
  ]
}
```

#### Step 4: Upload evidence snapshot

`POST /api/inspections/:sessionId/evidence`

Form-data:

```txt
file=<snapshot.jpg>
detectedObjects=<JSON string>
capturedAt=2026-06-04T11:10:00+05:30
remarks=Chair and radiology unit captured
```

The frontend should convert base64 snapshot into `Blob` and upload it.

#### Step 5: Update inspection summary counts

`PATCH /api/inspections/:sessionId/counts`

```json
{
  "summaryCounts": {
    "dental_chair": 12,
    "hospital_bed": 100,
    "faculty": 8,
    "radiology": 2,
    "scrub": 3,
    "sterilisation": 2,
    "pharmacy": 1
  }
}
```

Backend should not blindly trust this. It should compare frontend count claims with stored detection events and evidence snapshots.

#### Step 6: Complete inspection and calculate score

`PATCH /api/inspections/:sessionId/complete`

Backend computes final score using `equipment_requirements`.

Response:

```json
{
  "success": true,
  "data": {
    "sessionId": "...",
    "score": 86,
    "verdict": "Recommended",
    "weightedGot": 8,
    "weightedTotal": 9,
    "checklistResult": [
      {
        "requirementKey": "dental_chair",
        "requiredMin": 10,
        "detectedCount": 12,
        "satisfied": true,
        "critical": true
      }
    ]
  }
}
```

#### Step 7: Generate report PDF

`POST /api/inspections/:sessionId/report`

Generates official inspection report PDF with:

- application number
- college details
- workflow type
- date/time/location
- inspector and assessor details
- evidence snapshot thumbnails
- detection summary
- checklist result
- compliance score
- verdict
- assessor observations
- DCI clause mapping
- digital signature placeholder
- audit hash

Response:

```json
{
  "success": true,
  "data": {
    "reportPdfUrl": "https://storage/.../INS-2026-0001.pdf"
  }
}
```

#### Step 8: Review / accept / reject report

`PATCH /api/inspections/:sessionId/review`

Role: assessor, dci, admin.

```json
{
  "status": "Accepted",
  "reviewRemarks": "Inspection evidence accepted. Recommended for EC review."
}
```

---

## 7. Compliance scoring logic

Frontend currently checks only presence, not actual minimum count. Backend should enforce minimum counts.

### Existing frontend score

```txt
satisfied = detected >= 1
critical item weight = 2
normal item weight = 1
score = weighted satisfied / total weight * 100
```

### Recommended backend score

```txt
satisfied = detectedCount >= requirement.min
critical item weight = 2
normal item weight = 1
score = weighted satisfied / total weight * 100
verdict:
  score >= 80 and all critical satisfied => Recommended
  score >= 50 => Conditional
  else => Deficient
```

Special rule:

- If any critical item is missing, do not allow `Recommended`, even if score is high.
- Critical currently: `dental_chair`, `hospital_bed`.

Example service:

```js
function calculateInspectionScore(requirements, counts) {
  let total = 0;
  let got = 0;
  let criticalMissing = false;

  const checklist = requirements.map(req => {
    const detected = counts[req.key] || 0;
    const satisfied = detected >= req.min;
    const weight = req.critical ? 2 : 1;
    total += weight;
    if (satisfied) got += weight;
    if (req.critical && !satisfied) criticalMissing = true;

    return {
      requirementKey: req.key,
      requiredMin: req.min,
      detectedCount: detected,
      satisfied,
      critical: req.critical
    };
  });

  const score = Math.round((got / total) * 100);
  let verdict = 'Deficient';
  if (score >= 80 && !criticalMissing) verdict = 'Recommended';
  else if (score >= 50) verdict = 'Conditional';

  return { score, verdict, weightedGot: got, weightedTotal: total, checklist };
}
```

---

## 8. Application approval lifecycle

Recommended status flow:

```txt
Draft
  ↓
Submitted
  ↓
Under Scrutiny
  ↓
Deficiency Raised ──→ Compliance Submitted ──→ Under Scrutiny
  ↓
Inspection Scheduled
  ↓
Inspection Started
  ↓
Inspection Completed
  ↓
Assessor Review
  ↓
DCI Secretariat Review
  ↓
Executive Committee Review
  ↓
Recommended / Conditional / Rejected
  ↓
Letter of Intent Issued
  ↓
Bank Guarantee Submitted
  ↓
Letter of Permission Issued
  ↓
Approved / Renewed / Recognised
```

### Application APIs

| Method | Endpoint | Purpose |
|---|---|---|
| `POST` | `/api/applications` | Create application draft |
| `GET` | `/api/applications` | List applications by role/status/workflow |
| `GET` | `/api/applications/:id` | Full application detail |
| `PATCH` | `/api/applications/:id` | Update draft/application details |
| `POST` | `/api/applications/:id/submit` | Submit application |
| `PATCH` | `/api/applications/:id/status` | DCI/admin status update |
| `POST` | `/api/applications/:id/deficiencies` | Raise defect memo |
| `POST` | `/api/applications/:id/compliance` | Applicant submits compliance |
| `POST` | `/api/applications/:id/loi` | Issue Letter of Intent |
| `POST` | `/api/applications/:id/permission` | Issue Letter of Permission |

---

## 9. Admin panel backend needs

Even though frontend currently has public pages only, backend should include admin-ready APIs.

### Admin APIs

| Endpoint | Purpose |
|---|---|
| `GET /api/admin/dashboard` | Admin KPIs, pending applications, inspections, deficiencies |
| `GET /api/admin/users` | User management |
| `PATCH /api/admin/users/:id/status` | Activate/deactivate user |
| `GET /api/admin/audit-logs` | Audit trail |
| `POST /api/admin/master/workflows` | Manage workflow master data |
| `POST /api/admin/master/document-types` | Manage document requirements |
| `POST /api/admin/master/equipment-requirements` | Manage equipment checklist |
| `POST /api/admin/master/regulations` | Manage regulation content |

---

## 10. Frontend integration changes required

### 10.1 Add API client

Create:

```txt
src/api/client.js
src/api/homeApi.js
src/api/collegeApi.js
src/api/workflowApi.js
src/api/documentApi.js
src/api/inspectionApi.js
```

Example:

```js
const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';

export async function apiFetch(path, options = {}) {
  const token = localStorage.getItem('token');
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {})
    }
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || 'API error');
  return data;
}
```

### 10.2 Replace static imports gradually

Current:

```js
import { COLLEGES } from '../lib/data.js';
```

Replace with:

```js
const { data } = await getColleges({ search, status });
```

### 10.3 Inspection evidence upload

Current snapshot is base64 only. Convert to blob:

```js
async function dataUrlToBlob(dataUrl) {
  const res = await fetch(dataUrl);
  return await res.blob();
}
```

Upload:

```js
const form = new FormData();
form.append('file', blob, `evidence-${Date.now()}.jpg`);
form.append('detectedObjects', JSON.stringify(predictions));
await fetch(`${API_BASE}/inspections/${sessionId}/evidence`, {
  method: 'POST',
  headers: { Authorization: `Bearer ${token}` },
  body: form
});
```

---

## 11. Seed data needed from current frontend

Create seed script to insert:

1. 7 workflows
2. 8 document families and 39 document types
3. Equipment checklist
4. Regulations sections
5. Eligibility rules
6. Land requirements
7. Dental chair plan
8. Demo colleges or imported real DCI college list
9. Personas and AI agents, if kept CMS-editable

Command:

```bash
node src/seed/seedMasterData.js
```

---

## 12. Security and compliance requirements

For a government-style approval portal, implement these from day one:

- JWT authentication with role-based authorization.
- Password hashing with bcrypt.
- Strict file upload validation.
- Virus scanning for uploaded documents/evidence.
- SHA-256 hash for every uploaded file.
- Audit log for every status/document/inspection change.
- Rate limiting on login and upload APIs.
- CORS limited to frontend domain.
- Helmet security headers.
- Do not store live camera stream unless legally approved.
- Evidence files should be private, signed-URL based.
- Store consent before camera/video inspection.
- Keep immutable inspection report hashes.
- Add DPDP-style user consent and retention policy.

---

## 13. Minimum viable backend build plan

### Phase 1: Foundation

- Setup Express server.
- Connect MongoDB.
- Add auth/register/login/me.
- Add roles middleware.
- Add error handler and API response helper.

### Phase 2: Master data

- Build workflow APIs.
- Build equipment requirement APIs.
- Build document family APIs.
- Build regulation APIs.
- Seed data from frontend `src/lib/data.js`.

### Phase 3: College directory

- Build `College` model.
- Add list/detail/create/update APIs.
- Add search/filter/pagination.
- Connect `/colleges` frontend page.

### Phase 4: Application module

- Build application model.
- Create draft/submit/status APIs.
- Link document uploads.
- Add deficiency workflow.

### Phase 5: Document vault

- File uploads with Multer.
- SHA-256 hash.
- Store metadata.
- OCR/validation placeholders.
- Document verification APIs.

### Phase 6: DantaDrishti inspection backend

- Create inspection session.
- Start/complete session.
- Batch detection events.
- Upload evidence snapshots.
- Backend scoring.
- PDF report generation.

### Phase 7: Admin dashboard and audit

- Admin dashboard KPIs.
- Audit logs.
- Master data editor APIs.
- User management.

---

## 14. Priority endpoints checklist

Build these first to make frontend dynamic:

```txt
GET    /api/public/home
GET    /api/colleges
GET    /api/colleges/:id
GET    /api/workflows
GET    /api/workflows/:key
GET    /api/document-families
GET    /api/regulations
GET    /api/equipment-requirements
POST   /api/auth/register
POST   /api/auth/login
GET    /api/auth/me
POST   /api/applications
GET    /api/applications
GET    /api/applications/:id
POST   /api/applications/:id/documents
POST   /api/inspections
PATCH  /api/inspections/:id/start
POST   /api/inspections/:id/events
POST   /api/inspections/:id/evidence
PATCH  /api/inspections/:id/complete
POST   /api/inspections/:id/report
```

---

## 15. Most important backend point

The current frontend is visually strong but **not actually connected to a backend**. The most critical backend module is the inspection system:

1. Create official inspection session.
2. Store detection events.
3. Store evidence snapshots.
4. Calculate compliance score server-side.
5. Generate PDF report.
6. Lock final report with audit hash.
7. Move application to DCI/EC review.

Once this is done, DantaSetu becomes a real approval workflow platform instead of a static demo website.
