import mongoose from 'mongoose';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { connectDB } from '../config/db.js';
import { STORAGE_ROOT, ensureStorage } from '../config/storage.js';
import env from '../config/env.js';
import User from '../models/User.js';
import College from '../models/College.js';
import Application from '../models/Application.js';
import Document from '../models/Document.js';
import DocumentType from '../models/DocumentType.js';
import InspectionSession from '../models/InspectionSession.js';
import InspectionProforma from '../models/InspectionProforma.js';
import Faculty from '../models/Faculty.js';
import AIFinding from '../models/AIFinding.js';
import InspectionAssignment from '../models/InspectionAssignment.js';
import AuditLog from '../models/AuditLog.js';
import { PROFORMA_SPEC, computeProformaCompliance, computeEquipmentCompliance } from '../config/proforma-spec.js';
import { nextSequence } from '../services/sequence.service.js';
import {
  STATUS,
  WORKFLOW_TYPES,
  EC_DECISIONS,
  APPLICATION_STATUS,
  WORKFLOW_KEYS,
  canonicalStatus,
  canonicalWorkflowKey,
} from '../constants/workflow.js';

async function requiredUser(email) {
  const user = await User.findOne({ email });
  if (!user) throw new Error(`Run npm run seed first. Missing demo user: ${email}`);
  return user;
}

// ── Inspection panel (assessors + observers) ─────────────────────────────────
// The team-assignment UI needs ≥2 distinct assessors + 1 observer that exist as
// REAL users (Mongo _ids), or the live assign-team endpoint rejects the slug ids
// with "Invalid _id". Mirrors frontend ASSESSOR_PANEL / VIRTUAL_OBSERVERS.
const ASSESSOR_PANEL_SEED = [
  { name: 'Dr. Arvind Khanna', state: 'Delhi', specialty: 'Prosthodontics' },
  { name: 'Dr. Lakshmi Pillai', state: 'Kerala', specialty: 'Conservative & Endodontics' },
  { name: 'Dr. Harpreet Grewal', state: 'Punjab', specialty: 'Oral & Maxillofacial Surgery' },
  { name: 'Dr. Suresh Reddy', state: 'Telangana', specialty: 'Periodontology' },
  { name: 'Dr. Ananya Bose', state: 'West Bengal', specialty: 'Orthodontics', isActive: false },
  { name: 'Dr. Gopal Nair', state: 'Karnataka', specialty: 'Oral Pathology' },
  { name: 'Dr. Vikram Sethi', state: 'Rajasthan', specialty: 'Paediatric Dentistry' },
];
const OBSERVER_PANEL_SEED = [
  { name: 'Dr. Nandita Rao', state: 'Andhra Pradesh', specialty: 'Prosthodontics' },
  { name: 'Dr. Kaushik Das', state: 'West Bengal', specialty: 'Periodontology' },
  { name: 'Dr. Shoba Iyer', state: 'Tamil Nadu', specialty: 'Conservative & Endodontics' },
  { name: 'Dr. Pavneet Kaur', state: 'Punjab', specialty: 'Orthodontics' },
  { name: 'Dr. Rajan Menon', state: 'Kerala', specialty: 'Oral & Maxillofacial Surgery' },
  { name: 'Dr. Hiren Borah', state: 'Assam', specialty: 'Public Health Dentistry' },
  { name: 'Dr. Meera Joshi', state: 'Maharashtra', specialty: 'Paediatric Dentistry' },
  { name: 'Dr. Nitin Verma', state: 'Punjab', specialty: 'Oral Pathology' },
];

const panelSlug = (name) => name.toLowerCase().replace(/[^a-z0-9]+/g, '.').replace(/(^\.|\.$)/g, '');

async function upsertPanelUser({ name, state, specialty, role, isActive = true }) {
  const email = `${panelSlug(name)}@panel.dciportal.gov.in`;
  let user = await User.findOne({ email });
  if (!user) {
    user = new User({ name, email, role, state, region: state, specialty, isActive });
    await user.setPassword('panel123');
    await user.save();
  } else {
    user.name = name; user.role = role; user.state = state; user.region = state;
    user.specialty = specialty; user.isActive = isActive;
    await user.save();
  }
  return user;
}

async function seedInspectionPanel() {
  const assessors = [];
  for (const a of ASSESSOR_PANEL_SEED) assessors.push(await upsertPanelUser({ ...a, role: 'assessor' }));
  const observers = [];
  for (const o of OBSERVER_PANEL_SEED) observers.push(await upsertPanelUser({ ...o, role: 'observer' }));
  console.log(`[seed:demo] inspection panel ready — ${assessors.length} assessors, ${observers.length} observers`);
  return { assessors, observers };
}

const DAY = 24 * 60 * 60 * 1000;
const daysAgo = (n) => new Date(Date.now() - n * DAY);
const daysAhead = (n) => new Date(Date.now() + n * DAY);

// Applicant-selectable workflows (doc 03). WF7 (Compliance Verification) is
// system-only, so applicant demo apps cycle WF1–6; WF7 is exercised by the
// dedicated DEMO-WF7-001 deficiency case below.
const W = WORKFLOW_TYPES;
const WORKFLOWS = [
  W.WORKFLOW_1_NEW_COLLEGE_FIRST_PG,
  W.WORKFLOW_2_INCREASE_BDS_MDS_SEATS,
  W.WORKFLOW_3_RENEWAL_BDS_MDS,
  W.WORKFLOW_4_RECOGNITION_BDS_MDS,
  W.WORKFLOW_5_PRE_PG_INSPECTION,
  W.WORKFLOW_6_PERIODIC_INSPECTION,
];
const PURPOSES = {
  [W.WORKFLOW_1_NEW_COLLEGE_FIRST_PG]: 'New dental college permission (BDS)',
  [W.WORKFLOW_2_INCREASE_BDS_MDS_SEATS]: 'Increase BDS intake capacity',
  [W.WORKFLOW_3_RENEWAL_BDS_MDS]: 'Annual BDS permission renewal',
  [W.WORKFLOW_4_RECOGNITION_BDS_MDS]: 'BDS course recognition review',
  [W.WORKFLOW_5_PRE_PG_INSPECTION]: 'Starting of MDS (Pre-PG) course',
  [W.WORKFLOW_6_PERIODIC_INSPECTION]: '5-yearly periodic re-verification (UG+PG)',
  [W.WORKFLOW_7_COMPLIANCE_VERIFICATION]: 'Compliance verification (WF7) re-assessment',
};

// Build a mostly-compliant proforma data object straight from the spec:
// number/area fields → their minimum; table cells → required; booleans → true.
// `shortfalls` keys (section.field or section.table.row) are intentionally under-filled.
function buildProformaData(intake, shortfalls = new Set()) {
  const data = {};
  const minOf = (f) => (f.intakeMin ? (f.intakeMin[intake] ?? f.intakeMin[100]) : f.min);
  const reqOf = (r) => (r.req50 != null || r.req100 != null ? (intake <= 50 ? r.req50 : r.req100) : r.required);
  for (const s of PROFORMA_SPEC.sections) {
    const sd = {};
    for (const f of s.fields || []) {
      const id = `${s.key}.${f.key}`;
      if (f.type === 'boolean') sd[f.key] = !shortfalls.has(id);
      else if (f.type === 'number' || f.type === 'area') sd[f.key] = shortfalls.has(id) ? Math.floor((minOf(f) || 1) * 0.4) : (minOf(f) || 1) + 2;
      else if (f.type === 'enum') sd[f.key] = f.options[1] || f.options[0];
      else sd[f.key] = `Demo ${f.label}`;
    }
    for (const t of s.tables || []) {
      const td = {};
      for (const r of t.rows || []) {
        const id = `${s.key}.${t.key}.${r.key}`;
        const req = reqOf(r);
        td[r.key] = shortfalls.has(id) ? Math.max(0, Math.floor(req * 0.4)) : req;
      }
      sd[t.key] = td;
    }
    data[s.key] = sd;
  }
  return data;
}

function demoPdfBuffer() {
  return Buffer.from(`%PDF-1.4
1 0 obj
<< /Type /Catalog /Pages 2 0 R >>
endobj
2 0 obj
<< /Type /Pages /Kids [3 0 R] /Count 1 >>
endobj
3 0 obj
<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>
endobj
4 0 obj
<< /Length 145 >>
stream
BT
/F1 18 Tf
72 720 Td
(Demo Essentiality Certificate) Tj
/F1 11 Tf
0 -28 Td
(Dummy document for the DCI portal demo application.) Tj
ET
endstream
endobj
5 0 obj
<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>
endobj
xref
0 6
0000000000 65535 f
0000000009 00000 n
0000000058 00000 n
0000000115 00000 n
0000000241 00000 n
0000000436 00000 n
trailer
<< /Root 1 0 R /Size 6 >>
startxref
506
%%EOF
`);
}

async function seedDemoDocument(application, uploadedBy, documentType, opts = {}) {
  const {
    status = 'Verified',
    originalName = 'Demo Essentiality Certificate.pdf',
    storageName = 'demo-essentiality-certificate.pdf',
  } = opts;
  ensureStorage();
  const pdf = demoPdfBuffer();
  const storageKey = path.posix.join('documents', String(application._id), storageName);
  const filePath = path.join(STORAGE_ROOT, ...storageKey.split('/'));
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, pdf);
  const verified = status === 'Verified';

  await Document.findOneAndUpdate(
    { applicationId: application._id, originalName },
    {
      $set: {
        applicationId: application._id,
        collegeId: application.collegeId,
        uploadedBy: uploadedBy._id,
        familyId: documentType.familyId,
        documentTypeId: documentType._id,
        originalName,
        storageKey,
        fileUrl: `${env.publicBaseUrl}/files/${storageKey}`,
        mimeType: 'application/pdf',
        sizeBytes: pdf.length,
        sha256: crypto.createHash('sha256').update(pdf).digest('hex'),
        virusScanStatus: 'Clean',
        ocrStatus: 'Completed',
        validationStatus: 'Valid',
        status,
        remarks: verified
          ? 'Demo document seeded for application detail view.'
          : 'Demo document awaiting scrutiny verification.',
        verifiedAt: verified ? new Date() : null,
      },
    },
    { upsert: true, new: true, runValidators: true }
  );
}

async function upsertApplication(no, doc, createdAt) {
  return Application.findOneAndUpdate(
    { applicationNo: no },
    { $set: { ...doc, applicationNo: no, createdAt, updatedAt: createdAt } },
    { upsert: true, new: true, runValidators: true, timestamps: false }
  );
}

async function upsertInspection(no, doc, createdAt) {
  return InspectionSession.findOneAndUpdate(
    { inspectionNo: no },
    { $set: { ...doc, inspectionNo: no, createdAt, updatedAt: createdAt } },
    { upsert: true, new: true, runValidators: true, timestamps: false }
  );
}

// ── SEED-ONLY canonical workflow-state setter ────────────────────────────────
// This is the ONLY place outside the workflow service that writes Application
// status, and it is intentionally NOT a runtime transition: it repairs demo data
// to a canonical state. It still (a) validates the target against the canonical
// STATUS / workflow enums, (b) writes an audit log tagged actorRole 'SEED_SYSTEM'
// with metadata.seedOnly. It MUST stay inside seed logic and MUST NOT be imported
// by any controller or runtime service.
async function seedSetCanonicalWorkflowState(application, status, workflowKey, reason) {
  if (!APPLICATION_STATUS.includes(status)) {
    throw new Error(`[seed] refusing to set a non-canonical status: ${status}`);
  }
  if (workflowKey && !WORKFLOW_KEYS.includes(workflowKey)) {
    throw new Error(`[seed] refusing to set a non-canonical workflowKey: ${workflowKey}`);
  }
  await Application.updateOne({ _id: application._id }, { $set: { status, workflowKey } });
  await AuditLog.create({
    actorRole: 'SEED_SYSTEM',
    action: 'seed.canonical-workflow-state',
    entityType: 'Application',
    entityId: application._id,
    before: { status: application.status, workflowKey: application.workflowKey },
    after: { status, workflowKey, reason, seedOnly: true },
  }).catch(() => {});
}

// Migrate any pre-existing applications written by an older (legacy-status) seed
// to the canonical state machine, so the dashboard never shows a stale status/key.
async function migrateLegacyApplications() {
  const apps = await Application.find().select('status workflowKey').lean();
  let migrated = 0;
  for (const a of apps) {
    const status = canonicalStatus(a.status);
    const workflowKey = canonicalWorkflowKey(a.workflowKey);
    if (status !== a.status || workflowKey !== a.workflowKey) {
      await seedSetCanonicalWorkflowState(a, status, workflowKey, 'legacy → canonical migration');
      migrated++;
    }
  }
  if (migrated) console.log(`[seed:demo] migrated ${migrated} legacy application(s) to canonical statuses/keys`);
}

async function run() {
  await connectDB();
  await migrateLegacyApplications();

  const [applicant, collegeUser, dci, committee, govt, inspector, assessor, observer] = await Promise.all([
    requiredUser('applicant@example.com'),
    requiredUser('college@dciportal.gov.in'),
    requiredUser('dci@dciportal.gov.in'),
    requiredUser('committee@dciportal.gov.in'),
    requiredUser('govt@dciportal.gov.in'),
    requiredUser('inspector@dciportal.gov.in'),
    requiredUser('assessor@dciportal.gov.in'),
    requiredUser('observer@dciportal.gov.in'),
  ]);

  // Real assessor/observer panel so the live assign-team endpoint accepts the
  // selected members (≥2 distinct assessors + 1 observer) as valid user ids.
  await seedInspectionPanel();

  const colleges = await College.find().sort({ name: 1 });
  if (colleges.length < 4) throw new Error('Run npm run seed first. At least four colleges are required.');

  const docType = await DocumentType.findOne({ name: 'Essentiality Certificate (Form 4)' }).lean();
  if (!docType) throw new Error('Run npm run seed first. Missing document type: Essentiality Certificate (Form 4)');

  // A small set of distinct scrutiny document types so applications still under
  // scrutiny get multiple UNVERIFIED documents — this is what surfaces the
  // one-click "Verify all (demo)" auto-mock for the Scrutiny Officer.
  const SCRUTINY_DOC_NAMES = [
    'Essentiality Certificate (Form 4)',
    'University Affiliation (Form 5)',
    'Title deed / 30-yr lease',
    'Built-up area certificate',
  ];
  const scrutinyDocTypes = await DocumentType.find({ name: { $in: SCRUTINY_DOC_NAMES } }).lean();
  const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

  const paidFee = (no) => ({ amount: 300000, paymentMode: 'Demand Draft', transactionId: `DD-${no}`, paidAt: new Date(), status: 'Paid' });
  const openDeficiency = (raisedAt) => ([{ code: 'DEF-INFRA-02', clause: 'Reg. 6(1)', description: 'Built-up area certificate pending re-verification.', status: 'Open', raisedBy: dci._id, raisedAt }]);

  // ── Rich portfolio for the demo APPLICANT (so their dashboard is full) ──
  // [status, count] — realistic funnel skew.
  const statusPlan = [
    [STATUS.APPROVED, 3], [STATUS.LETTER_OF_PERMISSION, 2], [STATUS.LETTER_OF_INTENT, 2], [STATUS.EC_REVIEW, 2],
    [STATUS.ASSESSOR_REVIEW, 1], [STATUS.AI_OBSERVER, 2], [STATUS.AI_INSPECTION, 1],
    [STATUS.INSPECTION_SCHEDULED, 2], [STATUS.GOVERNMENT_DECISION, 1], [STATUS.DEFICIENCY, 2],
    [STATUS.UNDER_SCRUTINY, 2], [STATUS.SUBMITTED, 2], [STATUS.REJECTED, 1], [STATUS.DRAFT, 1],
  ];
  const statuses = statusPlan.flatMap(([s, n]) => Array.from({ length: n }, () => s));

  const applicantApps = [];
  for (let i = 0; i < statuses.length; i++) {
    const status = statuses[i];
    const workflowKey = WORKFLOWS[i % WORKFLOWS.length];
    const college = colleges[i % colleges.length];
    const createdAt = daysAgo(Math.round((statuses.length - i) * 12.5)); // spread ~ last 6 months
    const no = `DEMO-APP-${String(i + 1).padStart(3, '0')}`;
    const base = i % 2 === 0 ? 50 : 100;
    const isDraft = status === 'Draft';

    const doc = {
      applicantUserId: applicant._id,
      collegeId: college._id,
      workflowKey,
      purpose: PURPOSES[workflowKey],
      intakeRequested: base,
      currentIntake: workflowKey === W.WORKFLOW_1_NEW_COLLEGE_FIRST_PG ? 0 : base,
      proposedIntake: workflowKey === W.WORKFLOW_2_INCREASE_BDS_MDS_SEATS ? base * 2 : base,
      academicYear: '2026-2027',
      status,
      submittedAt: isDraft ? undefined : new Date(createdAt.getTime() + 2 * DAY),
      fee: isDraft ? { amount: 300000, status: 'Pending' } : paidFee(no),
    };
    if (status === STATUS.DEFICIENCY) doc.deficiencies = openDeficiency(new Date(createdAt.getTime() + 6 * DAY));
    if ([STATUS.GOVERNMENT_DECISION, STATUS.LETTER_OF_INTENT, STATUS.LETTER_OF_PERMISSION, STATUS.APPROVED].includes(status)) {
      doc.decision = { outcome: EC_DECISIONS.APPROVE, recommendation: 'Recommended', rationale: 'Recommended by Executive Committee.', remarks: 'Recommended by Executive Committee.', decidedBy: committee._id, decidedAt: new Date(createdAt.getTime() + 20 * DAY), riskScore: 12, severityBand: 'minor' };
    }
    if ([STATUS.LETTER_OF_INTENT, STATUS.LETTER_OF_PERMISSION, STATUS.APPROVED].includes(status)) {
      doc.loi = { issuedAt: new Date(createdAt.getTime() + 24 * DAY), issuedBy: govt._id, remarks: 'Performance guarantee required before permission.', accepted: status !== STATUS.LETTER_OF_INTENT, acceptedAt: status !== STATUS.LETTER_OF_INTENT ? new Date(createdAt.getTime() + 26 * DAY) : undefined, bankGuaranteeLakh: 100, bankGuaranteeRef: status !== STATUS.LETTER_OF_INTENT ? `BG-${no}` : undefined, bankGuaranteeVerified: status !== STATUS.LETTER_OF_INTENT };
    }
    if ([STATUS.LETTER_OF_PERMISSION, STATUS.APPROVED].includes(status)) {
      doc.permission = { issuedAt: new Date(createdAt.getTime() + 30 * DAY), issuedBy: govt._id, validTill: daysAhead(330), remarks: 'Letter of Permission granted.', grantedSeats: base, verificationId: `LOP-${no}` };
    }
    if (status === STATUS.REJECTED) doc.decision = { outcome: EC_DECISIONS.REFUSE, recommendation: 'Rejected', rationale: 'Did not meet Annexure-II minimum requirements.', remarks: 'Did not meet Annexure-II minimum requirements.', decidedBy: committee._id, decidedAt: new Date(createdAt.getTime() + 18 * DAY) };

    applicantApps.push(await upsertApplication(no, doc, createdAt));
  }

  // ── Staff / college demo applications (admin & reviewer dashboards) ──
  const staffDemos = [
    { no: 'DEMO-COLLEGE-001', collegeId: colleges[0]._id, workflowKey: W.WORKFLOW_3_RENEWAL_BDS_MDS, status: STATUS.SUBMITTED, days: 12 },
    { no: 'DEMO-UNIVERSITY-001', collegeId: colleges[1]._id, workflowKey: W.WORKFLOW_4_RECOGNITION_BDS_MDS, status: STATUS.UNDER_SCRUTINY, days: 40, scrutiny: { status: 'University Review', remarks: 'Affiliation certificate verification pending.' } },
    { no: 'DEMO-COMMITTEE-001', collegeId: colleges[2]._id, workflowKey: W.WORKFLOW_2_INCREASE_BDS_MDS_SEATS, status: STATUS.EC_REVIEW, days: 70, decision: { recommendation: 'Recommended', remarks: 'Awaiting Executive Committee recommendation.', riskScore: 18, severityBand: 'major' } },
    { no: 'DEMO-GOVT-001', collegeId: colleges[3]._id, workflowKey: W.WORKFLOW_1_NEW_COLLEGE_FIRST_PG, status: STATUS.GOVERNMENT_DECISION, days: 95, decision: { outcome: EC_DECISIONS.APPROVE, recommendation: 'Recommended', remarks: 'Recommended by Executive Committee.' } },
  ];
  const staffApps = {};
  for (const d of staffDemos) {
    staffApps[d.no] = await upsertApplication(d.no, {
      applicantUserId: collegeUser._id,
      collegeId: d.collegeId,
      workflowKey: d.workflowKey,
      purpose: PURPOSES[d.workflowKey],
      intakeRequested: 100, currentIntake: d.workflowKey === W.WORKFLOW_1_NEW_COLLEGE_FIRST_PG ? 0 : 100, proposedIntake: 100,
      academicYear: '2026-2027',
      status: d.status,
      submittedAt: daysAgo(d.days - 2),
      fee: paidFee(d.no),
      ...(d.scrutiny ? { scrutiny: d.scrutiny } : {}),
      ...(d.decision ? { decision: d.decision } : {}),
      ...(d.loi ? { loi: d.loi } : {}),
    }, daysAgo(d.days));
  }

  // ── Inspections (global — power inspector / assessor / admin dashboards) ──
  const inspPlan = [
    ['Accepted', 92, 'Recommended', 80], ['Reviewed', 88, 'Recommended', 64], ['Accepted', 81, 'Recommended', 52],
    ['Completed', 76, 'Conditional', 30], ['Submitted', 69, 'Conditional', 22], ['Completed', 58, 'Conditional', 16],
    ['Reviewed', 47, 'Deficient', 12], ['Rejected', 38, 'Deficient', 9], ['Started', null, null, 3],
    ['Started', null, null, 1], ['Scheduled', null, null, -2], ['Scheduled', null, null, -6],
  ];
  const allApps = [...applicantApps, ...Object.values(staffApps)];
  let inspCount = 0;
  for (let i = 0; i < inspPlan.length; i++) {
    const [status, score, verdict, dayOffset] = inspPlan[i];
    const app = allApps[(i * 3) % allApps.length];
    const createdAt = daysAgo(Math.max(1, 60 - i * 5));
    const upcoming = dayOffset < 0;
    await upsertInspection(`DEMO-INS-${String(i + 1).padStart(3, '0')}`, {
      applicationId: app._id,
      collegeId: app.collegeId,
      workflowKey: app.workflowKey,
      purpose: `${PURPOSES[app.workflowKey]} — field inspection`,
      mode: i % 3 === 0 ? 'Live' : i % 3 === 1 ? 'UploadedVideo' : 'Demo',
      status,
      conductedBy: inspector._id,
      assessorId: assessor._id,
      observerIds: [observer._id],
      ...(upcoming ? { scheduledAt: daysAhead(-dayOffset) } : { scheduledAt: daysAgo(dayOffset + 1) }),
      ...(score != null ? {
        score, verdict,
        weightedGot: Math.round(score * 0.12), weightedTotal: 12,
        startedAt: daysAgo(dayOffset + 1), endedAt: daysAgo(dayOffset),
        ...(['Reviewed', 'Accepted', 'Rejected'].includes(status) ? { reviewedBy: assessor._id, reviewedAt: daysAgo(dayOffset - 1 > 0 ? dayOffset - 1 : 1), reviewRemarks: 'Verified against Annexure-II minimums.' } : {}),
        ...(['Submitted', 'Completed', 'Reviewed', 'Accepted', 'Rejected'].includes(status) ? { submittedAt: daysAgo(dayOffset) } : {}),
      } : {}),
    }, createdAt);
    inspCount++;
  }

  // Seed a verified demo document for staff apps + the first few applicant apps.
  // Applications still in scrutiny (Submitted / Under Scrutiny) instead get a set
  // of UNVERIFIED documents so the Scrutiny Officer can demo "Verify all (demo)".
  const scrutinyStates = [STATUS.SUBMITTED, STATUS.UNDER_SCRUTINY];
  const scrutinyApps = applicantApps.filter((a) => scrutinyStates.includes(a.status));
  const docApps = [...Object.values(staffApps), ...applicantApps.slice(0, 8), ...scrutinyApps];
  const seenDocApps = new Set();
  for (const application of docApps) {
    const key = String(application._id);
    if (seenDocApps.has(key)) continue;
    seenDocApps.add(key);
    if (scrutinyStates.includes(application.status) && scrutinyDocTypes.length) {
      for (const dt of scrutinyDocTypes) {
        await seedDemoDocument(application, collegeUser, dt, {
          status: 'Uploaded',
          originalName: `Demo ${dt.name}.pdf`,
          storageName: `demo-${slug(dt.name)}.pdf`,
        });
      }
    } else {
      await seedDemoDocument(application, collegeUser, docType);
    }
  }

  // ── Remote AI-inspection demo content ──────────────────────────────────────
  // 1) A submitted, mostly-compliant proforma (with a couple of shortfalls).
  async function seedProforma(application, shortfalls, status) {
    const intake = application.proposedIntake || application.intakeRequested || 100;
    const data = buildProformaData(intake, new Set(shortfalls));
    const compliance = computeProformaCompliance(data, intake);
    const existing = await InspectionProforma.findOne({ applicationId: application._id });
    const doc = {
      proformaNo: existing?.proformaNo || await nextSequence('PRF'),
      applicationId: application._id, collegeId: application.collegeId, filledBy: applicant._id,
      workflowKey: application.workflowKey, intake, status, data, compliance,
      submittedAt: status !== 'Draft' ? new Date() : undefined,
    };
    await InspectionProforma.findOneAndUpdate({ applicationId: application._id }, { $set: doc }, { upsert: true, new: true });
  }
  await seedProforma(applicantApps[0], ['equipment.totalChairs', 'hospital.totalBeds', 'library.libraryArea'], 'Submitted');
  await seedProforma(applicantApps[1], [], 'Draft');

  // 2) An AwaitingWalkthrough session the applicant can record (idempotent per app).
  async function ensureSession(application, fields) {
    let s = await InspectionSession.findOne({ applicationId: application._id, mode: 'SelfWalkthrough' });
    const base = {
      applicationId: application._id, collegeId: application.collegeId, workflowKey: application.workflowKey,
      purpose: application.purpose, mode: 'SelfWalkthrough', allocatedObserverId: observer._id, observerIds: [observer._id],
      window: { start: daysAhead(1), end: daysAhead(4) }, scheduledAt: daysAhead(1), conductedBy: inspector._id, ...fields,
    };
    if (!s) s = await InspectionSession.create({ inspectionNo: await nextSequence('INS'), ...base });
    else { Object.assign(s, base); await s.save(); }
    return s;
  }
  await ensureSession(applicantApps[1], { status: 'AwaitingWalkthrough' });

  // 3) An AI-analysed session waiting for the observer. The score, report and the
  //    observer's department-wise checklist all derive from the institute's actual
  //    Major-Equipment proforma (VIII–IX, Annexure II) reconciled with AI detection.
  const counts = { dental_chair: 8, hospital_bed: 70, faculty: 6, radiology: 2, scrub: 2, sterilisation: 1, pharmacy: 1 };
  await seedProforma(applicantApps[2], ['equipment.totalChairs', 'equipment.omfsDept.chairs', 'equipment.omrDept.opg'], 'Submitted');
  const analysedIntake = applicantApps[2].proposedIntake || applicantApps[2].intakeRequested || 100;
  const analysedProf = await InspectionProforma.findOne({ applicationId: applicantApps[2]._id }).lean();
  const equip = computeEquipmentCompliance(analysedProf?.data || {}, analysedIntake, counts);
  const analysed = await ensureSession(applicantApps[2], {
    status: 'AIAnalysed', summaryCounts: counts, endedAt: daysAgo(1),
    video: { fileUrl: '', durationSec: 42, uploadedAt: daysAgo(1) },
    score: equip.score, verdict: equip.verdict,
    aiAnalysis: { counts, anomalies: equip.anomalies, frameCount: 540, engine: 'browser-cocossd', generatedAt: daysAgo(1) },
    aiReport: {
      recommendation: equip.verdict,
      summary: `AI verification of the Major-Equipment proforma (VIII–IX, Annexure II) computed ${equip.score}% compliance with ${equip.deficiencies.length} shortfall(s). A remote observer review is advised before EC consideration.`,
      narrative: `On AI video verification the institution achieved ${equip.score}% equipment compliance against Annexure-II. ${equip.deficiencies.slice(0, 3).map((d) => `${d.label} (required ${d.required}, declared ${d.available})`).join('; ')}. Recommended ${equip.verdict}, subject to observer confirmation.`,
      defects: equip.deficiencies.slice(0, 6).map((d) => ({ clause: d.clause, text: `${d.label}: required ${d.required}, declared ${d.available}.`, severity: d.critical ? 'critical' : 'major' })),
      model: 'template-fallback (seed)', generatedAt: daysAgo(1),
    },
    equipmentReview: {
      intake: analysedIntake, score: equip.score, verdict: equip.verdict, criticalMissing: equip.criticalMissing,
      weightMet: equip.weightMet, weightTotal: equip.weightTotal, departments: equip.departments, deficiencies: equip.deficiencies, generatedAt: daysAgo(1),
    },
  });

  // ── Medical-college attachment + AI pre-review demo cases (Tasks 2 & 3) ─────
  // One compliant (< 10 km) and one non-compliant (> 10 km) geo-compliance case,
  // plus a stored AI pre-review verdict so DCI/Admin dashboards show them live.
  const compliantApp = applicantApps[0];
  compliantApp.medicalAttachment = {
    dentalCollege: { name: compliantApp.collegeId ? 'Demo Dental College' : 'Proposed Dental College', address: 'Campus Road', lat: 21.1066, lng: 79.0594 },
    medical: { name: 'Bharat Medical College & Hospital', address: 'Hingna Road', lat: 21.1310, lng: 79.0210 },
    roadDistanceKm: 4.2, distanceSource: 'Google Maps', mouSigned: true, mouValidTill: daysAhead(1800),
    hospitalBeds: 320, ownCampus100BedHospital: false,
    compliance: { status: 'Passed', rule: '≤ 10 km', reason: 'Medical college 4.2 km by road — within the 10 km limit.', limitKm: 10, evaluatedAt: new Date() },
  };
  compliantApp.aiReview = {
    status: 'Passed', score: 88, model: 'rule-based-prescreen-v1', reviewedAt: new Date(),
    findings: [
      { key: 'documents', label: 'Mandatory documents uploaded', ok: true, severity: 'ok', detail: 'Core annexures on file.' },
      { key: 'geo-distance', label: 'Hospital road-distance compliance (Reg 6(2)(h))', ok: true, severity: 'ok', detail: '4.2 km — within the 10 km limit.' },
    ],
  };
  compliantApp.markModified('medicalAttachment');
  compliantApp.markModified('aiReview');
  await compliantApp.save();

  const nonCompliantApp = applicantApps[2];
  nonCompliantApp.medicalAttachment = {
    dentalCollege: { name: 'Demo Dental College (non-compliant)', address: 'GS Road', lat: 26.1445, lng: 91.7362 },
    medical: { name: 'Kamakhya Medical College', address: 'Nilachal Hills', lat: 26.2400, lng: 91.6600 },
    roadDistanceKm: 12.4, distanceSource: 'Google Maps', mouSigned: true, mouValidTill: daysAhead(420),
    hospitalBeds: 180, ownCampus100BedHospital: false,
    compliance: { status: 'Failed', rule: '> 10 km, no campus hospital', reason: 'Medical college 12.4 km by road — exceeds the 10 km limit; no campus 100-bed hospital.', limitKm: 10, evaluatedAt: new Date() },
  };
  nonCompliantApp.aiReview = {
    status: 'Deficient', score: 58, model: 'rule-based-prescreen-v1', reviewedAt: new Date(),
    findings: [
      { key: 'geo-distance', label: 'Hospital road-distance compliance (Reg 6(2)(h))', ok: false, severity: 'critical', detail: '12.4 km — exceeds the 10 km limit.' },
    ],
  };
  nonCompliantApp.markModified('medicalAttachment');
  nonCompliantApp.markModified('aiReview');
  await nonCompliantApp.save();

  // ── POC: detection scenarios (C4) — one CLEAN college, one DEFICIENT ───────
  // The deficient college drives the WF7 deficiency loop when its walkthrough is analysed.
  const deficientCollege = colleges.find((c) => c.status === 'Deficient') || colleges[colleges.length - 1];
  const cleanCollege = colleges.find((c) => c.status === 'Recognised' && String(c._id) !== String(deficientCollege._id)) || colleges.find((c) => String(c._id) !== String(deficientCollege._id));
  cleanCollege.detectionScenario = 'clean';
  deficientCollege.detectionScenario = 'deficient';
  await cleanCollege.save();
  await deficientCollege.save();

  // A live WF7 case: deficient college, application Under Scrutiny, with an
  // AwaitingWalkthrough session the demo can analyse → deficiencies → EC ask-compliance.
  // A live WF7 DEFICIENCY case with a REOPENED compliance window (brief §16).
  const wf7App = await upsertApplication('DEMO-WF7-001', {
    applicantUserId: collegeUser._id, collegeId: deficientCollege._id, workflowKey: W.WORKFLOW_7_COMPLIANCE_VERIFICATION,
    purpose: PURPOSES[W.WORKFLOW_7_COMPLIANCE_VERIFICATION], intakeRequested: 100, currentIntake: 100, proposedIntake: 100,
    academicYear: '2026-2027', status: STATUS.DEFICIENCY, submittedAt: daysAgo(40), fee: paidFee('DEMO-WF7-001'),
    complianceRound: 1,
    clarification: { deadline: daysAhead(20) },
    deficiencies: [
      { code: 'DEF-INFRA-02', clause: 'Reg. 6(1)', description: 'Built-up area certificate pending re-verification.', severity: 'major', status: 'Outstanding', round: 1, raisedBy: committee._id, raisedAt: daysAgo(30) },
      { code: 'DEF-EQUIP-01', clause: 'Annexure II', description: 'Dental chairs below the prescribed minimum for the intake.', severity: 'gross', status: 'Outstanding', round: 1, raisedBy: committee._id, raisedAt: daysAgo(30) },
    ],
    decision: { outcome: EC_DECISIONS.ASK_COMPLIANCE, recommendation: 'Deficient', rationale: 'Compliance asked for built-up area + equipment shortfalls.', decidedBy: committee._id, decidedAt: daysAgo(30), riskScore: 46, severityBand: 'gross' },
  }, daysAgo(40));
  await seedProforma(wf7App, ['equipment.totalChairs', 'hospital.totalBeds'], 'Submitted');

  // An EC-review case carrying a deficiency list + risk score (brief §16).
  const ecApp = await upsertApplication('DEMO-EC-001', {
    applicantUserId: collegeUser._id, collegeId: colleges[2]._id, workflowKey: W.WORKFLOW_5_PRE_PG_INSPECTION,
    purpose: PURPOSES[W.WORKFLOW_5_PRE_PG_INSPECTION], intakeRequested: 100, currentIntake: 100, proposedIntake: 100,
    academicYear: '2026-2027', status: STATUS.EC_REVIEW, submittedAt: daysAgo(25), fee: paidFee('DEMO-EC-001'),
    deficiencies: [
      { code: 'DEF-FAC-03', clause: 'Annexure III', description: 'Two PG teaching faculty short in Prosthodontics.', severity: 'major', status: 'Open', round: 1, raisedBy: assessor._id, raisedAt: daysAgo(8) },
    ],
    decision: { riskScore: 34, severityBand: 'major' },
  }, daysAgo(25));

  // A Withdrawn (§16A adverse) case exercising a terminal state.
  await upsertApplication('DEMO-ADVERSE-001', {
    applicantUserId: collegeUser._id, collegeId: deficientCollege._id, workflowKey: W.WORKFLOW_6_PERIODIC_INSPECTION,
    purpose: PURPOSES[W.WORKFLOW_6_PERIODIC_INSPECTION], intakeRequested: 100, currentIntake: 100, proposedIntake: 100,
    academicYear: '2026-2027', status: STATUS.WITHDRAWN, submittedAt: daysAgo(120), fee: paidFee('DEMO-ADVERSE-001'),
    decision: { outcome: EC_DECISIONS.WITHDRAW_OR_STOP_ADMISSION, recommendation: 'Rejected', remarks: 'Gross deficiencies: ICU absent, census mismatch, faculty absent both days.', decidedBy: committee._id, decidedAt: daysAgo(40), severityBand: 'integrity', riskScore: 88 },
    adverse: { action: 'Withdrawal of Recognition', orderedBy: govt._id, orderedAt: daysAgo(30), hearing: { offered: true, heldAt: daysAgo(35), remarks: 'Hearing concluded.' } },
  }, daysAgo(120));

  // AI findings PENDING observer verification for an AI + Observer case.
  const aiObsApp = applicantApps.find((a) => a.status === STATUS.AI_OBSERVER) || applicantApps[10];
  if (aiObsApp) {
    const aiSession = await ensureSession(aiObsApp, { status: 'AIAnalysed', collegeId: aiObsApp.collegeId });
    await AIFinding.deleteMany({ applicationId: aiObsApp._id });
    await AIFinding.insertMany([
      { applicationId: aiObsApp._id, sessionId: aiSession._id, section: 'Clinics', item: 'Dental chairs', aiVerdict: 'Deficient (8/10)', confidence: 0.91, riskImpact: 'gross', status: 'PENDING_OBSERVER_REVIEW' },
      { applicationId: aiObsApp._id, sessionId: aiSession._id, section: 'Hospital', item: 'Hospital beds', aiVerdict: 'Compliant', confidence: 0.88, riskImpact: 'none', status: 'PENDING_OBSERVER_REVIEW' },
      { applicationId: aiObsApp._id, sessionId: aiSession._id, section: 'Faculty', item: 'Faculty present', aiVerdict: 'Low confidence', confidence: 0.42, lowConfidence: true, riskImpact: 'major', status: 'PENDING_OBSERVER_REVIEW' },
    ]);
  }

  // An Inspection Scheduled case WITH a full team assignment (2 assessors + observer).
  const schedApp = applicantApps.find((a) => a.status === STATUS.INSPECTION_SCHEDULED) || applicantApps[13];
  if (schedApp) {
    await InspectionAssignment.findOneAndUpdate(
      { applicationId: schedApp._id },
      {
        applicationId: schedApp._id,
        assessors: [assessor._id, inspector._id],
        observer: observer._id,
        schedule: [{ date: daysAhead(3), scope: 'Full inspection — clinics, labs, hospital' }],
        coiDeclarations: [
          { userId: assessor._id, role: 'assessor', declared: true, hasConflict: false },
          { userId: inspector._id, role: 'assessor', declared: true, hasConflict: false },
          { userId: observer._id, role: 'observer', declared: true, hasConflict: false },
        ],
        caseOfficerApproved: true, approvedBy: dci._id, approvedAt: new Date(),
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
  }

  // ── National Faculty master (C8) incl. a GHOST appointed at two colleges ───
  await Faculty.deleteMany({ dciFacultyId: { $in: ['DCI-FAC-0001', 'DCI-FAC-0002', 'DCI-FAC-0003'] } });
  await Faculty.create([
    { dciFacultyId: 'DCI-FAC-0001', name: 'Dr. A. Sharma', specialty: 'Prosthodontics', appointments: [{ collegeId: cleanCollege._id, department: 'Prosthodontics', designation: 'Professor' }] },
    { dciFacultyId: 'DCI-FAC-0002', name: 'Dr. R. Iyer', specialty: 'Periodontology', appointments: [{ collegeId: deficientCollege._id, department: 'Periodontology', designation: 'Reader' }] },
    // Ghost faculty — same person appointed at BOTH colleges (integrity flag).
    { dciFacultyId: 'DCI-FAC-0003', name: 'Dr. M. Verma', specialty: 'Oral Surgery', appointments: [
      { collegeId: cleanCollege._id, department: 'OMFS', designation: 'Professor' },
      { collegeId: deficientCollege._id, department: 'OMFS', designation: 'Professor' },
    ] },
  ]);

  console.log(`[seed:demo] applicant applications: ${applicantApps.length}, staff applications: ${Object.keys(staffApps).length}, inspections: ${inspCount}; proformas: 3; walkthrough sessions: awaiting + analysed (${analysed.inspectionNo}) + WF7; 7 workflows; scenarios: clean=${cleanCollege.name} deficient=${deficientCollege.name}; faculty: 3 (1 ghost); +Withdrawn adverse case`);
  await mongoose.connection.close();
}

run().catch(async (error) => {
  console.error('[seed:demo] failed:', error);
  await mongoose.connection.close().catch(() => {});
  process.exit(1);
});
