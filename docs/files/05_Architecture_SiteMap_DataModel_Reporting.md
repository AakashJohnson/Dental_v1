# Deliverable 05 — System Architecture, Site Map, Data Model & Reporting

---

## 1. System Architecture (text diagram)

```
┌──────────────────────────────────────────────────────────────────────────────┐
│                               CLIENT / PRESENTATION                            │
│  Applicant Portal │ Reviewer Portal │ Inspector (field) App │ Admin Portal │   │
│  Dashboards & Reporting UI                (web + mobile/PWA for field capture) │
└───────────────┬──────────────────────────────────────────────────────────────┘
                │  HTTPS / REST + WebSocket (live capture status)
┌───────────────▼──────────────────────────────────────────────────────────────┐
│                              API GATEWAY / BFF                                 │
│   AuthN/AuthZ (RBAC, MFA) · rate-limit · request routing · audit interceptor   │
└───────────────┬──────────────────────────────────────────────────────────────┘
                │
┌───────────────▼───────────────────────────────────────────────────────────────┐
│                              BACKEND SERVICES                                   │
│  ┌────────────────┐ ┌──────────────────┐ ┌───────────────────┐ ┌─────────────┐ │
│  │ Workflow Engine│ │ Compliance Engine│ │ AI Inspection Svc │ │ Doc Mgmt    │ │
│  │ (state machine,│ │ (rules, scoring, │ │ (DantaDrishti     │ │ System(DMS) │ │
│  │  SLA timers)   │ │  deficiency calc)│ │  orchestration)   │ │             │ │
│  └────────────────┘ └──────────────────┘ └───────────────────┘ └─────────────┘ │
│  ┌────────────────┐ ┌──────────────────┐ ┌───────────────────┐ ┌─────────────┐ │
│  │ User Mgmt /IAM │ │ Notification Svc │ │ Audit Service     │ │ Reporting   │ │
│  │                │ │ (email/SMS/in-app)│ │ (append-only log) │ │ Service     │ │
│  └────────────────┘ └──────────────────┘ └───────────────────┘ └─────────────┘ │
│  ┌────────────────┐ ┌──────────────────┐ ┌───────────────────┐                 │
│  │ Document-Gen / │ │ Fee & Payment Svc│ │ Master-Data /MDM  │                 │
│  │ e-Sign Svc     │ │                  │ │ (norms, versions) │                 │
│  └────────────────┘ └──────────────────┘ └───────────────────┘                 │
└───────────────┬───────────────────────────────────────┬───────────────────────┘
                │                                         │
┌───────────────▼───────────────┐        ┌───────────────▼───────────────────────┐
│           DATA STORES         │        │            INTEGRATIONS                │
│ Relational DB (cases, master) │        │ Govt system (decisions/ingest) (Q6)    │
│ Object store (video evidence) │        │ e-Sign provider · Payment gateway      │
│ Search index (documents)      │        │ Email/SMS gateway · GIS/Maps (geo/dist)│
│ Audit log store (immutable)   │        │ AI/ML services (vision, OCR, face)     │
│ Cache                         │        │ Third-party compliance/registries      │
└───────────────────────────────┘        └────────────────────────────────────────┘
```

**Style:** modular services around a central **Workflow Engine**; the **Compliance Engine** and **AI Inspection Service** are deliberately separate so AI capability and regulatory rules evolve independently (Findings 1 & 2). All write-paths emit audit events.

### 1.1 Backend service responsibilities

| Service | Responsibility |
|---|---|
| **Workflow Engine** | Owns the 11-state machine, per-workflow variants, guards, SLA timers, escalation; the single source of truth for case state & transitions. |
| **Compliance Engine** | Evaluates proforma/regulation rules (Required vs Available), computes deficiency lists, severity & risk score, suggests EC outcome. |
| **AI Inspection Service (DantaDrishti orchestration)** | Manages capture sessions, evidence integrity (geo/time/hash), invokes vision/face/OCR models, returns per-finding results + confidence; routes exceptions. |
| **Document Management System** | Versioned storage, validity tracking, translation checks, binding of docs to rules/cases/entities. |
| **Document-Gen & e-Sign** | Template-merge statutory documents; apply digital signatures; maintain document register. |
| **User Management / IAM** | Identities, roles, MFA, delegation, COI attributes. |
| **Notification Service** | Event/SLA-driven email/SMS/in-app. |
| **Audit Service** | Append-only, tamper-evident log of actions, decisions, overrides, evidence custody. |
| **Reporting Service** | Dashboards, statutory/MIS reports, analytics, exports. |
| **Fee & Payment Service** | Fee computation, gateway, reconciliation, exemptions. |
| **Master-Data / MDM** | Versioned, effective-dated norms, fees, SLA dates, templates, decision rules, geography, institution & faculty masters. |

---

## 2. Site Map

```
ROOT
├── Public
│   ├── Home / About the regulator (NDC/DARB) 
│   ├── Regulations & Norms library (read-only, versioned)
│   ├── Login / Register (Institution, Consultant)
│   └── Public verification (verify a LOP/Recognition by ID/QR)
│
├── Applicant Portal
│   ├── Dashboard (my cases, deadlines, alerts)
│   ├── New Application (select workflow → Form 1/2/3 wizard)
│   ├── My Cases → Case detail (timeline, documents, deficiencies, letters)
│   ├── Compliance Submission (respond to deficiencies)
│   ├── Payments & Receipts
│   ├── Documents (institution & faculty master, validity)
│   └── Notifications
│
├── Reviewer Portal (Scrutiny / Case Officer / EC / Government / Compliance)
│   ├── Work Queues (role-specific)
│   ├── Scrutiny Workspace (checklist + auto-checks)
│   ├── Scheduling & Assignment (assessor/observer, COI)
│   ├── EC Agenda & Decision Workspace (item groups, deficiency list, risk, evidence)
│   ├── Government Decision Workspace (LOI/LOP issuance)
│   ├── Compliance / Deficiency Backlog (Workflow 7)
│   └── Document Register & e-Sign
│
├── Inspector / Assessor Field App
│   ├── Assigned Visits
│   ├── Capture (section-by-section: clinics, labs, library, hostel, hospital, depts)
│   ├── AI Findings Review & Override
│   ├── Observer Verification
│   └── Report Assembly & Dual e-Sign
│
├── Admin Portal
│   ├── User & Role Management
│   ├── Master Data: Norms/Versions, Fee Schedule, SLA Dates
│   ├── Form & Document Templates
│   ├── Decision Rules (vocabulary → action)
│   ├── Integrations & Keys
│   └── Audit & Config History
│
└── Dashboards & Reporting
    ├── Pipeline by Stage & Deadline
    ├── Deficiency Analytics
    ├── Approval Outcomes & Capacity (seats/courses by state/year)
    ├── Integrity / Fraud Flags
    └── SLA & Workload
```

---

## 3. Database Entity Overview

### 3.1 Core entities & key relationships

```
Institution 1───* Case *───1 WorkflowType
Institution 1───* FacultyAppointment *───1 Faculty            (Faculty is national; appointments are per-college)
Case 1───* CaseStateHistory
Case 1───1 ApplicationForm (Form1/2/3 + Parts) 1───* DocumentUpload
Case 1───* InspectionAssignment *───1 Assessor               (≥2 per case)
Case 1───1 InspectionAssignment(Observer)
Case 1───* EvidenceItem (video/photo) ──1 EvidenceCustody
Case 1───* ComplianceResult *───1 NormRule                   (Required vs Available verdict)
Case 1───* DeficiencyItem 1───* ComplianceResponse           (College Reply / Inspector Observation)
Case 1───* ReviewDecision (Scrutiny/EC/Government)
Case 1───* GeneratedDocument (DeficiencyLetter/Report/LOI/LOP/Recognition…)
Case 1───* FeeTransaction
NormRule *───1 NormSet *───1 RegulationVersion               (effective-dated; keyed by course/intake/purpose)
All write entities ──* AuditEvent
```

### 3.2 Entity catalogue

| Entity | Type | Key attributes |
|---|---|---|
| **Institution** | Master | Name, type (Govt/Univ/Society/Trust), registration, status (permitted/recognised), seats by course, geo, attachments (hospital/medical college) |
| **Faculty** | Master | DCI Faculty ID, Aadhaar, name, DOB, qualifications; *national* — basis for ghost-faculty detection |
| **FacultyAppointment** | Transaction | Faculty↔Institution↔Department↔designation, joining/relieving dates, Form-16, affidavit, notice-period flag |
| **WorkflowType** | Master | One of the 7; statutory anchors; allowed transitions/variants |
| **Case** | Transaction | Workflow type, course, intake, specialty, current state, SLA timers, case number, year |
| **CaseStateHistory** | Audit | From/to state, actor, timestamp, reason |
| **ApplicationForm** | Transaction | Form 1/2/3 structured fields (Parts I–III), undertakings |
| **DocumentUpload** | Transaction | Type, issuing authority, no./date, valid-upto, translation status, hash |
| **InspectionAssignment** | Transaction | Case, assessor/observer, role, schedule, COI declaration |
| **EvidenceItem** | Transaction | Section/location, media ref (object store), geo, timestamp, confidence, linked NormRule |
| **EvidenceCustody** | Audit | Device, uploader, verifier, hash, chain |
| **NormSet / NormRule** | Master (versioned) | Required value, type (count/area/boolean/validity/ratio/cross-entity), course/intake/purpose, effective dates |
| **ComplianceResult** | Transaction | NormRule, available value, source (AI/doc/human), verdict (Compliant/Deficient/Review), override + reason |
| **DeficiencyItem** | Transaction | Requirement, quantified deficiency, severity, status (open/resolved), source case (for WF7) |
| **ComplianceResponse** | Transaction | College reply, evidence, inspector/observer observation, resolved flag (the strikethrough delta) |
| **ReviewDecision** | Transaction | Stage (Scrutiny/EC/Govt), outcome (vocabulary), rationale, signatories |
| **Undertaking** | Transaction | Text, signed-by (Principal), conditions |
| **GeneratedDocument** | Transaction | Type, template version, signatory, issue date, verification ID/QR, immutable copy |
| **FeeTransaction** | Transaction | Amount, schedule ref, exemption flag, gateway ref, status |
| **AuditEvent** | Audit | Actor, action, entity, before/after, timestamp, reason |
| **User / Role / Delegation** | Master | Identity, roles, scope, COI attributes, consultant mandates |
| **Geography** | Master | State/UT, coordinates (for distance rules, regional COI) |

### 3.3 Master vs Transaction vs Audit
- **Master (versioned/effective-dated):** Institution, Faculty, WorkflowType, NormSet/NormRule, RegulationVersion, FeeSchedule, DocumentTemplate, DecisionRule, Geography, User/Role.
- **Transaction:** Case, ApplicationForm, DocumentUpload, InspectionAssignment, EvidenceItem, ComplianceResult, DeficiencyItem, ComplianceResponse, ReviewDecision, Undertaking, GeneratedDocument, FeeTransaction.
- **Audit/log:** CaseStateHistory, EvidenceCustody, AuditEvent.

---

## 4. Integrations

| Integration | Purpose | Notes |
|---|---|---|
| **Government decision system** | Record/ingest Central-Government LOI/LOP/Recognition decisions | In-app recording vs external ingest to be confirmed (Q6) |
| **e-Signature provider** | Digitally sign assessment reports, EC recommendations, LOI/LOP | Wet-ink fallback (A5) |
| **Payment gateway** | Collect application/inspection/recognition fees; reconcile | Government-college exemption (A6) |
| **Email & SMS gateway** | Notifications & SLA alerts | Templated per event/role |
| **GIS / Maps** | Geo-distance verification (dental↔medical college/hospital/satellite), location plausibility | Replaces "taxi-meter" method (proforma) |
| **AI / ML vision services** | Object detection (chairs, equipment), area estimation, OCR (documents), face-match (attendance), people counting (OPD census) | DantaDrishti core; see Deliverable 06 |
| **Third-party compliance registries** | Validate Fire/AERB/PCB/NAAC/NIRF/ethics committee certificates where APIs exist | Else document-based verification |
| **Identity (Aadhaar/DCI Faculty ID)** | Faculty identity & de-duplication | Subject to data-protection controls (A7) |

---

## 5. Reporting Framework

### 5.1 Dashboards (role-based)
- **Applicant:** case status, upcoming deadlines, deficiencies outstanding, payments.
- **Case/Scrutiny Officer:** intake & scrutiny queues, SLA heat-map.
- **Assessor/Observer:** assigned visits, capture completeness, pending sign-offs.
- **Expert Committee:** agenda by item group, per-case risk score & deficiency count.
- **Government Authority:** recommendations pending decision, deadline proximity.
- **Compliance Officer:** deficiency backlog, re-verification pipeline, integrity flags.
- **Super Admin:** norm/version status, configuration history.

### 5.2 Standard / statutory reports
| Report | Content |
|---|---|
| **Pipeline by Stage & Deadline** | Cases per state vs statutory milestone; breaches highlighted |
| **Deficiency Analytics** | Most common deficiencies by section/department/region; resolved-vs-outstanding trends |
| **Approval Outcomes** | Counts by EC vocabulary outcome; partial/refusal/withdrawal rates |
| **Capacity Report** | Seats/courses permitted/recognised by state & year (BDS/MDS/Para-Dental) |
| **Integrity / Fraud Flags** | Ghost-faculty cross-college hits; distance/attendance/census mismatches |
| **SLA & Workload** | Officer/assessor/EC throughput and turnaround |
| **Fee & Revenue** | Collections, exemptions, additional-inspection fees |
| **Audit Extract** | Case-level immutable trail for disputes/§16A actions |

### 5.3 Compliance reporting framework
Every case yields a **Compliance Report** object assembled from `ComplianceResult` + `DeficiencyItem` + evidence links, structured exactly like the EC minutes table (Requirement / Deficiency / College Reply / Inspector Observation), with severity and resolved/outstanding status — enabling both per-case letters and cross-portfolio analytics.

---

*End of Deliverable 05. Continue to `06_Compliance_Engine_and_DantaDrishti_AI.md`.*
