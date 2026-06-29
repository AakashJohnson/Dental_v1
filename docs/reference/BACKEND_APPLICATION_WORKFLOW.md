# DCI portal Backend Application Workflow

## 1. Purpose

This document describes how to run, test, and validate the DCI portal application
submission workflow. It covers the process from applicant login through
government permission.

## 2. Services

| Service | Default URL | Purpose |
|---|---|---|
| Frontend | `http://localhost:5273` | User interface |
| Backend | `http://localhost:5000` | Authentication, applications, documents, inspections, and approvals |
| Detection service | `http://localhost:8000` | AI/mock equipment detection |
| MongoDB | `mongodb://localhost:27017/dci_portal` | Application data storage |

## 3. Start the Application

### Option A: Docker Compose

Prerequisite: Docker Desktop must be installed and running.

```powershell
Copy-Item .env.compose.example .env
docker compose up --build
```

Verify:

```powershell
Invoke-RestMethod http://localhost:5000/health
Invoke-RestMethod http://localhost:8000/health
```

### Option B: Run Services Manually

Prerequisites:

- Node.js
- MongoDB running on port `27017`
- Python for the detection service

Seed and start the backend:

```powershell
Set-Location backend
npm install
npm run seed
npm run dev
```

Start the frontend in another terminal:

```powershell
Set-Location frontend
npm install
npm run dev
```

## 4. Demo Accounts

| Role | Email | Password |
|---|---|---|
| Applicant | `applicant@example.com` | `apply123` |
| College | `college@dciportal.gov.in` | `college123` |
| DCI reviewer | `dci@dciportal.gov.in` | `dci12345` |
| Government | `govt@dciportal.gov.in` | `govt1234` |
| Administrator | `admin@dciportal.gov.in` | `admin123` |

## 5. Application Lifecycle

```text
Applicant creates application
        |
        v
      Draft
        |
        | Applicant submits
        v
    Submitted
        |
        | DCI begins review
        v
 Under Scrutiny
        |
        +------------------------+
        |                        |
        | deficiencies found     | application is complete
        v                        v
 Deficiency Raised       Inspection Scheduled
        |                        |
        | applicant responds     v
        v                Inspection Started
 Compliance Submitted            |
        |                        v
        +--------------> Inspection Completed
                                 |
                                 v
                         Assessor Review
                                 |
                                 v
                            EC Review
                                 |
                      +----------+----------+
                      |                     |
                      v                     v
                  Rejected              LoI Issued
                                            |
                                            v
                                    Permission Issued
                                            |
                                            v
                                        Approved
```

Supported application statuses:

```text
Draft
Submitted
Under Scrutiny
Deficiency Raised
Compliance Submitted
Inspection Scheduled
Inspection Started
Inspection Completed
Assessor Review
EC Review
LoI Issued
Permission Issued
Approved
Rejected
```

## 6. Applicant Submission Workflow

### Step 1: Login

```http
POST /api/auth/login
Content-Type: application/json

{
  "email": "applicant@example.com",
  "password": "apply123"
}
```

Save `data.token` from the response. Send it with all protected requests:

```http
Authorization: Bearer <token>
```

### Step 2: Create a Draft

Only `workflowKey` is currently required by the backend.

```http
POST /api/applications
Authorization: Bearer <applicant-token>
Content-Type: application/json

{
  "workflowKey": "establishment",
  "purpose": "Starting a new dental college",
  "intakeRequested": 100,
  "academicYear": "2026-2027"
}
```

Expected result:

- HTTP `201`
- Application number is generated.
- Status is `Draft`.

Available workflow keys:

| Key | Workflow |
|---|---|
| `establishment` | New dental college or new PG course |
| `seat-increase` | Increase BDS/MDS seats |
| `renewal` | Course renewal |
| `recognition` | Course recognition |
| `pre-pg` | Pre-PG inspection |
| `periodic` | Periodic inspection |
| `compliance` | Compliance verification |

### Step 3: Update the Draft

```http
PATCH /api/applications/<application-id>
Authorization: Bearer <applicant-token>
Content-Type: application/json

{
  "purpose": "Starting a new BDS college",
  "intakeRequested": 100,
  "currentIntake": 0,
  "proposedIntake": 100,
  "academicYear": "2026-2027",
  "collegeId": "<college-id>"
}
```

Applicants can only update their applications while the status is `Draft`.

### Step 4: Upload Documents

```http
POST /api/applications/<application-id>/documents
Authorization: Bearer <applicant-token>
Content-Type: multipart/form-data

file=<PDF, DOC, DOCX, JPG, or PNG>
documentTypeId=<optional-document-type-id>
familyId=<optional-family-id>
```

Rules:

- Maximum file size: `15 MB`
- Allowed types: PDF, DOC, DOCX, JPG, PNG
- Uploaded files receive a SHA-256 hash.
- Virus scan, OCR, and validation currently remain pending placeholders.

List uploaded documents:

```http
GET /api/applications/<application-id>/documents
Authorization: Bearer <applicant-token>
```

### Step 5: Submit the Application

Before submission, record the application payment:

```http
POST /api/applications/<application-id>/payment
Authorization: Bearer <applicant-token>
Content-Type: application/json

{
  "amount": 300000,
  "paymentMode": "Demand Draft",
  "transactionId": "DD-2026-0001"
}
```

Check whether the draft is ready:

```http
GET /api/applications/<application-id>/readiness
Authorization: Bearer <applicant-token>
```

```http
POST /api/applications/<application-id>/submit
Authorization: Bearer <applicant-token>
Content-Type: application/json

{}
```

Expected result:

- Status changes from `Draft` to `Submitted`.
- `submittedAt` is recorded.
- The applicant can no longer edit the application.
- Repeating the request returns an application-already-submitted error.
- Incomplete fields, unpaid fees, or missing mandatory document types prevent submission.

## 7. DCI Review Workflow

Login using the DCI account and use the returned reviewer token.

### Begin Scrutiny

```http
PATCH /api/applications/<application-id>/status
Authorization: Bearer <dci-token>
Content-Type: application/json

{
  "status": "Under Scrutiny",
  "remarks": "Application received for technical scrutiny."
}
```

### Raise a Deficiency

```http
POST /api/applications/<application-id>/deficiencies
Authorization: Bearer <dci-token>
Content-Type: application/json

{
  "code": "LAND-001",
  "clause": "Reg. 6(2)(c)",
  "description": "Land-use certificate is missing."
}
```

Expected result:

- A deficiency is added with status `Open`.
- Application status changes to `Deficiency Raised`.

### Applicant Submits Compliance

The applicant should upload corrective evidence before submitting compliance.

```http
POST /api/applications/<application-id>/compliance
Authorization: Bearer <applicant-token>
Content-Type: application/json

{}
```

Expected result:

- Open deficiencies change to `Resolved`.
- Application status changes to `Compliance Submitted`.

### Continue the Review

DCI or an administrator can move the application through:

```text
Inspection Scheduled
Inspection Completed
EC Review
Approved
Rejected
```

Example:

```http
PATCH /api/applications/<application-id>/status
Authorization: Bearer <dci-token>
Content-Type: application/json

{
  "status": "Inspection Scheduled",
  "remarks": "Inspection scheduled after successful scrutiny."
}
```

## 8. Government Decision Workflow

### Record Executive Committee Recommendation

```http
POST /api/applications/<application-id>/committee-review
Authorization: Bearer <committee-token>
Content-Type: application/json

{
  "recommendation": "Recommended",
  "remarks": "The Executive Committee recommends issuance of LoI."
}
```

A `Recommended` committee decision is required before the government can issue
the Letter of Intent. A `Rejected` decision moves the application to
`Rejected`.

### Issue Letter of Intent

```http
POST /api/applications/<application-id>/loi
Authorization: Bearer <government-token>
Content-Type: application/json

{
  "remarks": "Letter of Intent issued subject to stated conditions."
}
```

Expected status: `LoI Issued`

### Issue Permission

```http
POST /api/applications/<application-id>/permission
Authorization: Bearer <government-token>
Content-Type: application/json

{
  "validTill": "2027-07-31",
  "remarks": "Permission granted for the 2026-2027 academic year."
}
```

Expected status: `Permission Issued`

## 9. Frontend Test Workflow

1. Open `http://localhost:5273/login`.
2. Select **Applicant / Trust**.
3. Sign in with the applicant demo account.
4. Open **Dashboard > Applications**.
5. Click **New application**.
6. Select a workflow and enter the purpose and intake.
7. Click **Create** and verify the application appears as `Draft`.
8. Click **Submit** and verify the status changes to `Submitted`.
9. Sign out and sign in as **DCI Secretariat**.
10. Open **Dashboard > Applications**.
11. Change the application status to `Under Scrutiny`.
12. Sign in as **Central Government** to test LoI and permission actions.

## 10. PowerShell End-to-End API Test

The following script tests login, draft creation, submission, persistence, and
DCI review:

```powershell
$base = "http://localhost:5000/api"

$applicantLogin = Invoke-RestMethod `
  -Method Post `
  -Uri "$base/auth/login" `
  -ContentType "application/json" `
  -Body (@{
    email = "applicant@example.com"
    password = "apply123"
  } | ConvertTo-Json)

$applicantHeaders = @{
  Authorization = "Bearer $($applicantLogin.data.token)"
}

$draft = Invoke-RestMethod `
  -Method Post `
  -Uri "$base/applications" `
  -Headers $applicantHeaders `
  -ContentType "application/json" `
  -Body (@{
    workflowKey = "establishment"
    purpose = "Backend workflow test"
    intakeRequested = 100
    academicYear = "2026-2027"
  } | ConvertTo-Json)

$applicationId = $draft.data._id

$submitted = Invoke-RestMethod `
  -Method Post `
  -Uri "$base/applications/$applicationId/submit" `
  -Headers $applicantHeaders `
  -ContentType "application/json" `
  -Body "{}"

$dciLogin = Invoke-RestMethod `
  -Method Post `
  -Uri "$base/auth/login" `
  -ContentType "application/json" `
  -Body (@{
    email = "dci@dciportal.gov.in"
    password = "dci12345"
  } | ConvertTo-Json)

$dciHeaders = @{
  Authorization = "Bearer $($dciLogin.data.token)"
}

$reviewed = Invoke-RestMethod `
  -Method Patch `
  -Uri "$base/applications/$applicationId/status" `
  -Headers $dciHeaders `
  -ContentType "application/json" `
  -Body (@{
    status = "Under Scrutiny"
    remarks = "API workflow test"
  } | ConvertTo-Json)

[PSCustomObject]@{
  ApplicationNo = $draft.data.applicationNo
  InitialStatus = $draft.data.status
  SubmittedStatus = $submitted.data.status
  ReviewStatus = $reviewed.data.status
}
```

Expected output:

```text
InitialStatus   : Draft
SubmittedStatus : Submitted
ReviewStatus    : Under Scrutiny
```

## 11. Role Permissions

| Action | Allowed roles |
|---|---|
| Create application | Applicant, college, admin |
| View own application | Applicant or college owner |
| View all applications | Admin, DCI, committee, government |
| Edit draft | Application owner |
| Submit application | Application owner |
| Raise deficiency | DCI, admin |
| Submit compliance | Applicant, college, admin |
| Change application status | DCI, admin |
| Issue LoI | Government, admin |
| Issue permission | Government, admin |
| Verify documents | DCI, university, admin |

## 12. Test Cases

| Test | Expected result |
|---|---|
| Login with valid credentials | HTTP `200` and JWT token |
| Login with invalid credentials | HTTP `401` |
| Create without `workflowKey` | HTTP `400` |
| Create application as applicant | HTTP `201`, status `Draft` |
| Submit a draft | HTTP `200`, status `Submitted` |
| Submit the same application again | HTTP `400` |
| Applicant edits submitted application | HTTP `400` |
| Applicant changes review status | HTTP `403` |
| DCI changes review status | HTTP `200` |
| Applicant views another applicant's application | HTTP `403` |
| Upload unsupported file type | HTTP `400` |
| Upload file larger than 15 MB | Upload rejected |

## 13. Enforced Workflow Rules

The backend enforces:

- Required application fields and workflow-specific fields
- Payment completion before submission
- Mandatory document completeness before submission
- Mandatory document verification before inspection scheduling
- `collegeId` for workflows tied to an existing college
- New compliance evidence after a deficiency is raised
- Valid application status transitions
- Inspection-to-application status synchronization
- LoI only after EC Review
- Permission only after LoI

Virus scanning, OCR, payment-gateway verification, and external document
validation remain integration placeholders.

## 14. Recommended Definition of Done

An application submission feature is ready when:

- The applicant can create and edit a draft.
- Mandatory fields and documents are validated.
- The applicant can submit only a complete draft.
- Submitted applications cannot be edited by the applicant.
- DCI can review and raise deficiencies.
- Applicants can upload evidence and submit compliance.
- Inspection and committee review are recorded.
- Only government or admin users can issue LoI and permission.
- Every lifecycle action creates an audit log.
- API authorization and negative test cases pass.
