// ──────────────────────────────────────────────────────────────────
// Offline demo engine — a role-scoped, in-memory backend.
//
// When the real API is unreachable (or the session was opened with a
// demo token), api/client.js routes every call here instead. Each demo
// persona is BOUND to its own entities, so the portal behaves like a
// real multi-tenant system:
//   · college  → sees ONLY its own college (dc-003), its applications,
//                its issued show-list, its deficiency windows
//   · applicant→ sees only the Trust's applications (incl. proposed
//                new colleges)
//   · observer → sees only sessions allocated to them
//   · dci/committee/govt/admin → global queues
// Mutations update the in-memory store, so flows are interactive.
// ──────────────────────────────────────────────────────────────────
import { COLLEGES, WORKFLOWS, DOCUMENT_FAMILIES, ELIGIBILITY, KPIS } from './data.js';
import { COLLEGE_HISTORY, DEPARTMENT_REQUIREMENTS, FEE_SCHEDULE, BANK_GUARANTEES, requiredBankGuaranteeLakh } from './regulatory.js';
import { computeAllowedActions, visibleSectionsFor } from './permissions.js';

export const DEMO_TOKEN_PREFIX = 'demo.';
export const isDemoToken = (t) => typeof t === 'string' && t.startsWith(DEMO_TOKEN_PREFIX);

// ── Personas ────────────────────────────────────────────────────────
export const DEMO_USERS = {
  applicant: { _id: 'u-applicant', name: 'Sunrise Education Trust', email: 'applicant@example.com', password: 'apply123', role: 'applicant' },
  college: { _id: 'u-college', name: 'Maitri Dental College (Dean)', email: 'college@dciportal.gov.in', password: 'college123', role: 'college', collegeId: 'dc-003' },
  inspector: { _id: 'u-inspector', name: 'Dr. Priyank Rai', email: 'inspector@dciportal.gov.in', password: 'inspect123', role: 'inspector' },
  assessor: { _id: 'u-assessor', name: 'Dr. T. Murali Mohan', email: 'assessor@dciportal.gov.in', password: 'assess123', role: 'assessor' },
  observer: { _id: 'u-observer', name: 'Dr. Nandita Rao (Virtual Observer)', email: 'observer@dciportal.gov.in', password: 'observe123', role: 'observer' },
  // Operational case-handling roles (own their respective workflow actions — the
  // DCI Secretariat no longer borrows these; brief role-ownership matrix).
  scrutiny_officer: { _id: 'u-scrutiny', name: 'Dr. Anita Verma (Scrutiny Officer)', email: 'scrutiny@dciportal.gov.in', password: 'scrut123', role: 'scrutiny_officer' },
  case_officer: { _id: 'u-caseofficer', name: 'Shri R. Balakrishnan (Case Officer)', email: 'caseofficer@dciportal.gov.in', password: 'caseof123', role: 'case_officer' },
  compliance_officer: { _id: 'u-compliance', name: 'Ms. Kavya Iyer (Compliance Officer)', email: 'compliance@dciportal.gov.in', password: 'comply123', role: 'compliance_officer' },
  dci: { _id: 'u-dci', name: 'DCI Secretariat', email: 'dci@dciportal.gov.in', password: 'dci12345', role: 'dci' },
  committee: { _id: 'u-committee', name: 'Executive Committee (DARB)', email: 'committee@dciportal.gov.in', password: 'commit123', role: 'committee' },
  govt: { _id: 'u-govt', name: 'MoHFW Dental Education Section', email: 'govt@dciportal.gov.in', password: 'govt1234', role: 'govt' },
  university: { _id: 'u-university', name: 'Registrar, MPMSU', email: 'university@dciportal.gov.in', password: 'univ1234', role: 'university' },
  admin: { _id: 'u-admin', name: 'Portal Super Admin', email: 'admin@dciportal.gov.in', password: 'admin123', role: 'admin' },
};

const sanitizeUser = ({ password, ...u }) => u;
const tokenFor = (u) => `${DEMO_TOKEN_PREFIX}${u.role}`;
export function userFromToken(token) {
  if (!isDemoToken(token)) return null;
  const role = token.slice(DEMO_TOKEN_PREFIX.length);
  return DEMO_USERS[role] ? sanitizeUser(DEMO_USERS[role]) : null;
}

// ── College refs (populated-document shape) ────────────────────────
const collegeRef = (id) => {
  const c = COLLEGES.find((x) => x.id === id);
  return c ? { _id: c.id, id: c.id, name: c.name, city: c.city, state: c.state, intake: c.intake, status: c.status } : null;
};
const PROPOSED = {
  sunrise: { _id: 'dc-new-1', id: 'dc-new-1', name: 'Sunrise Dental College & Hospital (Proposed), Nagpur', city: 'Nagpur', state: 'Maharashtra', intake: 0, status: 'Proposed' },
  lotus: { _id: 'dc-new-2', id: 'dc-new-2', name: 'Lotus Dental College (Proposed), Bhopal', city: 'Bhopal', state: 'Madhya Pradesh', intake: 0, status: 'Proposed' },
};

// "Today" anchor: the demo is written around 11 Jun 2026 (BDS window opens 15 Jun).
const D = (s) => new Date(s).toISOString();

// ── Applications store ──────────────────────────────────────────────
// Extra (non-breaking) fields used by the role-aware UI:
//   decisionOutcome — DARB vocabulary key (regulatory.DECISION_OUTCOMES)
//   sla             — { kind, windowDays, dueAt, label }
//   gate            — eligibility gate result for the workflow
//   guarantee       — bank-guarantee condition attached to the decision
const APPLICATIONS = [
  // ── Applicant trust portfolio ──
  {
    _id: 'app-2026-0001', applicationNo: 'DCI-2026-0001', applicantUserId: 'u-applicant',
    collegeId: PROPOSED.sunrise, workflowKey: 'establishment', purpose: 'New dental college permission (BDS, Form 1)',
    intakeRequested: 100, currentIntake: 0, proposedIntake: 100, academicYear: '2027-2028', status: 'Draft',
    fee: { amount: 600000, status: 'Pending' }, createdAt: D('2026-06-02'),
    sla: { kind: 'window-opens', label: 'Form 1 window 15 Jun – 7 Jul 2026', dueAt: D('2026-07-07') },
    gate: { ok: true, reasons: ['Trust registered under Societies Act 1860', '5.2-acre plot, 30-yr Govt lease on record', 'No students admitted'] },
    // Compliant medical-college attachment (< 10 km by road) — Reg 6(2)(h).
    medicalAttachment: {
      dentalCollege: { name: 'Sunrise Dental College (Proposed), Nagpur', address: 'Wardha Road, Nagpur', lat: 21.1066, lng: 79.0594 },
      medical: { name: 'Bharat Medical College & Hospital, Nagpur', address: 'Hingna Road, Nagpur', lat: 21.1310, lng: 79.0210 },
      roadDistanceKm: 4.2, distanceSource: 'Google Maps', mouSigned: true, mouValidTill: D('2031-06-30'),
      hospitalBeds: 320, ownCampus100BedHospital: false,
      compliance: { status: 'Passed', rule: '≤ 10 km', reason: 'Medical college 4.2 km by road — within the 10 km limit.', limitKm: 10, evaluatedAt: D('2026-06-02') },
    },
    aiReview: {
      status: 'Passed', score: 88, model: 'rule-based-prescreen-v1', reviewedAt: D('2026-06-02'),
      findings: [
        { key: 'documents', label: 'Mandatory documents uploaded', ok: true, severity: 'ok', detail: 'Core annexures on file.' },
        { key: 'medical-attachment', label: 'Medical college / hospital attachment proof', ok: true, severity: 'ok', detail: 'Attached to Bharat Medical College (MOU signed).' },
        { key: 'geo-distance', label: 'Hospital road-distance compliance (Reg 6(2)(h))', ok: true, severity: 'ok', detail: '4.2 km — within the 10 km limit.' },
        { key: 'proforma', label: 'Statutory proforma (100 seats)', ok: true, severity: 'ok', detail: 'Requirements set for 100 seats.' },
      ],
    },
    deficiencies: [], documents: [],
  },
  {
    _id: 'app-2025-0002', applicationNo: 'DCI-2025-0148', applicantUserId: 'u-ext-lotus',
    collegeId: PROPOSED.lotus, workflowKey: 'establishment', purpose: 'New dental college permission (BDS, Form 1)',
    intakeRequested: 50, currentIntake: 0, proposedIntake: 50, academicYear: '2026-2027', status: 'Inspection Scheduled',
    fee: { amount: 600000, status: 'Paid', paymentMode: 'Demand Draft', transactionId: 'DD-884211', paidAt: D('2025-06-28') },
    submittedAt: D('2025-07-01'), createdAt: D('2025-06-20'),
    scrutiny: { status: 'Scrutiny Passed', remarks: 'Essentiality Certificate verified; medical-college MOU distance confirmed. Cleared for joint assessment — assign the inspection team.', completedAt: D('2026-01-10') },
    sla: { kind: 'stage-deadline', label: 'Joint assessment to be scheduled', dueAt: D('2026-12-31') },
    deficiencies: [], documents: [],
  },
  {
    _id: 'app-2026-0003', applicationNo: 'DCI-2026-0079', applicantUserId: 'u-applicant',
    collegeId: collegeRef('dc-005'), workflowKey: 'renewal', purpose: 'Renewal — 3rd year BDS (50 seats)',
    intakeRequested: 50, currentIntake: 50, proposedIntake: 50, academicYear: '2026-2027', status: 'Deficiency Raised',
    fee: { amount: 100000, status: 'Paid', paymentMode: 'Online', transactionId: 'TXN-220145', paidAt: D('2026-04-02') },
    submittedAt: D('2026-04-05'), createdAt: D('2026-04-01'),
    decisionOutcome: 'COMPLIANCE_WINDOW_10D',
    sla: { kind: 'compliance-window', windowDays: 10, label: 'Compliance report due in 10 days of memo (08 Jun)', dueAt: D('2026-06-18') },
    deficiencies: [
      { _id: 'def-0003-1', code: 'INF-AREA-01', clause: 'Reg. 6(2)(c)', description: '3rd floor under construction — built-up 38,000 of 50,000 sq ft (Year-3 norm).', status: 'Open', severity: 'critical', raisedAt: D('2026-06-08') },
      { _id: 'def-0003-2', code: 'INF-LECT-02', clause: 'Proforma §IV', description: 'Lecture halls 3,200 sq ft available against 6,400 sq ft required.', status: 'Open', severity: 'major', raisedAt: D('2026-06-08') },
      { _id: 'def-0003-3', code: 'HOSTEL-03', clause: 'Reg. 6(2)(d)', description: 'Hostel shared with sister institution — exclusive blocks required.', status: 'Open', severity: 'major', raisedAt: D('2026-06-08') },
      { _id: 'def-0003-4', code: 'AFFIL-04', clause: 'Reg. 6(2)(f)', description: 'University affiliation for 2026-27 not produced.', status: 'Open', severity: 'critical', raisedAt: D('2026-06-08') },
    ],
    documents: [],
  },

  // ── College (dc-003 · Maitri) — the logged-in college's own case files ──
  {
    _id: 'app-2026-0004', applicationNo: 'DCI-2026-0402', applicantUserId: 'u-college',
    collegeId: collegeRef('dc-003'), workflowKey: 'renewal', purpose: 'Renewal — 2nd year BDS (50 seats)',
    intakeRequested: 50, currentIntake: 50, proposedIntake: 50, academicYear: '2026-2027', status: 'Approved',
    fee: { amount: 100000, status: 'Paid', paymentMode: 'Demand Draft', transactionId: 'DD-streq-104', paidAt: D('2026-01-20') },
    submittedAt: D('2026-01-31'), createdAt: D('2026-01-18'),
    decision: { recommendation: 'Recommended', remarks: 'Renewal for ONE batch (50 seats, AY 2026-27) with Principal’s undertaking that remaining deficiencies will be cured. Violation ⇒ admissions irregular (NDC Act 2023).', decidedAt: D('2026-05-21') },
    decisionOutcome: 'APPROVED_WITH_UNDERTAKING',
    permission: { issuedAt: D('2026-05-30'), validTill: D('2027-05-31'), remarks: 'Valid for one batch only.' },
    undertaking: { signedBy: 'Principal, Maitri Dental College', uploadedAt: D('2026-05-28'), text: 'Deficiency rectification initiated with State Govt; to be completed before next renewal.' },
    sla: { kind: 'undertaking-cure', label: 'Cure undertaken deficiencies before next renewal (apply by 31 Jul 2026)', dueAt: D('2026-07-31') },
    deficiencies: [
      { _id: 'def-0004-1', code: 'STAFF-PHD-01', clause: 'Annexure III', description: 'Reader (Public Health Dentistry) vacant.', status: 'Open', severity: 'major', raisedAt: D('2026-04-24') },
      { _id: 'def-0004-2', code: 'EQP-VAN-02', clause: 'Proforma §IX — PHD', description: 'Mobile dental van (2 chairs) not available.', status: 'Open', severity: 'major', raisedAt: D('2026-04-24') },
      { _id: 'def-0004-3', code: 'NTS-03', clause: 'Proforma §VI(c)', description: '4 non-teaching posts vacant of 105.', status: 'Open', severity: 'minor', raisedAt: D('2026-04-24') },
    ],
    documents: [
      { _id: 'doc-0004-1', documentTypeId: { name: 'Principal’s Undertaking', clause: 'DARB 21.05.2026' }, familyId: { family: 'Faculty & Staff' }, originalName: 'undertaking-maitri-2026.pdf', status: 'Verified', fileUrl: '#', validationStatus: 'Valid' },
      { _id: 'doc-0004-2', documentTypeId: { name: 'University Affiliation (Form 5)', clause: 'Reg. 6(2)(f)' }, familyId: { family: 'Essentiality & Affiliation' }, originalName: 'mpmsu-affiliation-2026-27.pdf', status: 'Verified', fileUrl: '#', validationStatus: 'Valid' },
    ],
  },
  {
    _id: 'app-2026-0005', applicationNo: 'DCI-2026-0561D', applicantUserId: 'u-college',
    collegeId: collegeRef('dc-003'), workflowKey: 'seat-increase', purpose: 'Increase of BDS seats 50 → 100 (Form 3)',
    intakeRequested: 100, currentIntake: 50, proposedIntake: 100, academicYear: '2027-2028', status: 'Draft',
    fee: { amount: 300000, status: 'Pending' }, createdAt: D('2026-06-05'),
    gate: {
      ok: false,
      reasons: [
        'Reg 19(a): BDS course must be RECOGNISED for the existing intake — Maitri is currently "Permitted" (first batch reaches finals in 2027).',
        'Open deficiencies from renewal undertaking must be cured (mobile van, PHD Reader).',
      ],
      rule: 'Reg. 19 qualifying criteria',
    },
    sla: { kind: 'window-opens', label: 'Form 3 window 15 Jun – 7 Jul (if eligibility cured)', dueAt: D('2026-07-07') },
    deficiencies: [], documents: [],
  },

  // ── Staff-visible national queue (every DARB decision pattern) ──
  {
    _id: 'app-2026-0006', applicationNo: 'DCI-2026-0341', applicantUserId: 'u-ext-srisai',
    collegeId: collegeRef('dc-002'), workflowKey: 'seat-increase', purpose: 'Increase of BDS seats 40 → 50 (Form 3)',
    intakeRequested: 50, currentIntake: 40, proposedIntake: 50, academicYear: '2026-2027', status: 'LoI Issued',
    fee: { amount: 300000, status: 'Paid', paymentMode: 'Demand Draft', transactionId: 'DD-7781', paidAt: D('2026-03-12') },
    submittedAt: D('2026-03-15'), createdAt: D('2026-03-10'),
    decision: { recommendation: 'Recommended', remarks: 'Compliance verification satisfactory; approved subject to performance bank guarantee.', decidedAt: D('2026-05-21') },
    decisionOutcome: 'APPROVED_WITH_BANK_GUARANTEE',
    guarantee: { amount: '₹50 lakh', basis: 'BDS seat increase up to 50', furnishedAt: D('2026-06-02'), bank: 'Canara Bank, Secunderabad' },
    loi: { issuedAt: D('2026-05-25'), remarks: '₹50 lakh PBG from a scheduled commercial bank, valid for the full course duration.' },
    sla: { kind: 'stage-deadline', label: 'Letter of Permission due by 31 May (issued track)', dueAt: D('2026-06-30') },
    deficiencies: [], documents: [],
  },
  {
    _id: 'app-2026-0007', applicationNo: 'DCI-2026-0455', applicantUserId: 'u-ext-kaveri',
    collegeId: collegeRef('dc-004'), workflowKey: 'pre-pg', purpose: 'Starting MDS Periodontology — 3 seats (Form 2)',
    intakeRequested: 3, currentIntake: 0, proposedIntake: 3, academicYear: '2026-2027', status: 'Deficiency Raised',
    fee: { amount: 300000, status: 'Paid', paymentMode: 'Online', transactionId: 'TXN-99812', paidAt: D('2026-04-01') },
    submittedAt: D('2026-04-02'), createdAt: D('2026-03-28'),
    decisionOutcome: 'COMPLIANCE_WINDOW_3D',
    sla: { kind: 'compliance-window', windowDays: 3, label: 'MDS-track compliance due in 3 days of memo (10 Jun)', dueAt: D('2026-06-13') },
    deficiencies: [
      { _id: 'def-0007-1', code: 'PG-FAC-01', clause: 'MDS Regs', description: '1 Lecturer (MDS Periodontology) short.', status: 'Open', severity: 'major', raisedAt: D('2026-06-10') },
      { _id: 'def-0007-2', code: 'PG-EQP-02', clause: 'Proforma §IX — Perio', description: 'Surgical motor with physiodispenser missing.', status: 'Open', severity: 'major', raisedAt: D('2026-06-10') },
      { _id: 'def-0007-3', code: 'PG-INF-03', clause: 'MDS Regs', description: 'No separate PG clinical bay.', status: 'Open', severity: 'critical', raisedAt: D('2026-06-10') },
    ],
    documents: [],
  },
  {
    _id: 'app-2026-0008', applicationNo: 'DCI-2026-0473', applicantUserId: 'u-ext-rajputana',
    collegeId: collegeRef('dc-007'), workflowKey: 'seat-increase', purpose: 'Restoration of BDS seats 50 → 100 (Form 3)',
    intakeRequested: 100, currentIntake: 50, proposedIntake: 100, academicYear: '2026-2027', status: 'Rejected',
    fee: { amount: 300000, status: 'Paid', paymentMode: 'Demand Draft', transactionId: 'DD-3321', paidAt: D('2026-02-10') },
    submittedAt: D('2026-02-12'), createdAt: D('2026-02-08'),
    decision: { recommendation: 'Rejected', remarks: 'Gross deficiencies (hospital manpower rosters absent, 14 non-functional chairs, Fire & Safety expired). Restoration not considered at this stage; intake restricted to 50 for AY 2026-27. Referred to UG-PG DE Board.', decidedAt: D('2026-05-21') },
    decisionOutcome: 'NOT_CONSIDERED_THIS_STAGE', intakeCap: 50,
    deficiencies: [
      { _id: 'def-0008-1', code: 'HOSP-MAN-01', clause: 'Annexure I', description: 'Nursing/health/engineering rosters not produced.', status: 'Open', severity: 'critical', raisedAt: D('2026-04-24') },
      { _id: 'def-0008-2', code: 'EQP-CHAIR-02', clause: 'Annexure II', description: '14 dental chairs non-functional.', status: 'Open', severity: 'critical', raisedAt: D('2026-04-24') },
      { _id: 'def-0008-3', code: 'FIRE-03', clause: 'Proforma §IV', description: 'Fire & Safety certificate expired 17 Feb 2026.', status: 'Open', severity: 'critical', raisedAt: D('2026-04-24') },
    ],
    documents: [],
  },
  {
    _id: 'app-2026-0009', applicationNo: 'DCI-2026-0533', applicantUserId: 'u-ext-nellai',
    collegeId: collegeRef('dc-010'), workflowKey: 'periodic', purpose: 'Periodic inspection — BDS (100) + MDS specialities',
    intakeRequested: 100, currentIntake: 100, proposedIntake: 100, academicYear: '2026-2027', status: 'Rejected',
    fee: { amount: 100000, status: 'Paid', paymentMode: 'Demand Draft', transactionId: 'DD-1019', paidAt: D('2026-04-20') },
    submittedAt: D('2026-04-22'), createdAt: D('2026-04-18'),
    decision: { recommendation: 'Rejected', remarks: 'Initiation of withdrawal of recognition u/s 25(1)(f) NDC Act 2023; stoppage of BDS & MDS admissions from AY 2026-27; State Govt to relocate enrolled students. Fraud indicators: hospital declared on-campus, GPS shows 16 km; court orders in lieu of certificates; patient records fabricated.', decidedAt: D('2026-05-21') },
    decisionOutcome: 'WITHDRAWAL_INITIATED', fraudFlag: true,
    sla: { kind: 'hearing', label: 'UG-PG DE Board consultation & hearing', dueAt: D('2026-06-25') },
    deficiencies: [
      { _id: 'def-0009-1', code: 'FRAUD-GEO-01', clause: 'Reg 6(2)(h)', description: 'Hospital declared on-campus; GPS-verified road distance 16.0 km.', status: 'Open', severity: 'critical', raisedAt: D('2026-05-08') },
      { _id: 'def-0009-2', code: 'FRAUD-DOC-02', clause: 'Reg 6(2)(e)', description: 'Court orders produced in lieu of Essentiality Certificate and purchase vouchers.', status: 'Open', severity: 'critical', raisedAt: D('2026-05-08') },
      { _id: 'def-0009-3', code: 'FRAUD-PAT-03', clause: 'Proforma §III', description: 'Inpatient case sheets absent; patient interview contradicts admission register.', status: 'Open', severity: 'critical', raisedAt: D('2026-05-08') },
    ],
    documents: [],
  },
  {
    _id: 'app-2026-0010', applicationNo: 'DCI-2026-0509', applicantUserId: 'u-ext-tndc',
    collegeId: collegeRef('dc-008'), workflowKey: 'compliance', purpose: 'NOC for change of college name',
    intakeRequested: 100, currentIntake: 100, proposedIntake: 100, academicYear: '2026-2027', status: 'Under Scrutiny',
    fee: { amount: 0, status: 'Paid', paymentMode: 'Exempt', transactionId: '—', paidAt: D('2026-04-13') },
    submittedAt: D('2026-04-13'), createdAt: D('2026-04-13'),
    scrutiny: { status: 'Policy Reference', remarks: 'No provision under the Dentists Act / NDC Act 2023 for a name-change NOC — forwarded to the Commission for guidance.' },
    decisionOutcome: 'PENDING_POLICY_CLARIFICATION',
    deficiencies: [], documents: [],
  },
  {
    _id: 'app-2026-0011', applicationNo: 'DCI-2026-0218', applicantUserId: 'u-ext-bharat',
    collegeId: collegeRef('dc-001'), workflowKey: 'seat-increase', purpose: 'MDS Prosthodontics seat increase 3 → 5',
    intakeRequested: 5, currentIntake: 3, proposedIntake: 5, academicYear: '2026-2027', status: 'Permission Issued',
    fee: { amount: 300000, status: 'Paid', paymentMode: 'Online', transactionId: 'TXN-55310', paidAt: D('2026-03-25') },
    submittedAt: D('2026-03-28'), createdAt: D('2026-03-22'),
    decision: { recommendation: 'Recommended', remarks: 'Approved with ₹5 lakh/seat bank guarantee; UG-PG DE Board consulted.', decidedAt: D('2026-05-21') },
    decisionOutcome: 'APPROVED_WITH_BANK_GUARANTEE',
    guarantee: { amount: '₹10 lakh', basis: 'PG Degree seat increase (₹5L × 2 seats)', furnishedAt: D('2026-05-27'), bank: 'SBI, Pune Main' },
    loi: { issuedAt: D('2026-05-24'), remarks: 'Subject to PBG of ₹10 lakh.' },
    permission: { issuedAt: D('2026-06-03'), validTill: D('2027-04-30'), remarks: 'Renewable yearly until first increased batch reaches finals.' },
    deficiencies: [], documents: [],
  },
  {
    _id: 'app-2026-0012', applicationNo: 'DCI-2026-0290', applicantUserId: 'u-ext-coastal',
    collegeId: collegeRef('dc-006'), workflowKey: 'periodic', purpose: 'Periodic inspection (5-yearly)',
    intakeRequested: 100, currentIntake: 100, proposedIntake: 100, academicYear: '2025-2026', status: 'Approved',
    fee: { amount: 100000, status: 'Paid', paymentMode: 'Online', transactionId: 'TXN-41220', paidAt: D('2026-03-01') },
    submittedAt: D('2026-03-02'), createdAt: D('2026-02-26'),
    decision: { recommendation: 'Recommended', remarks: 'Standards maintained; NAAC A+; Grade A retained.', decidedAt: D('2026-03-30') },
    decisionOutcome: 'APPROVED',
    deficiencies: [], documents: [],
  },
  {
    _id: 'app-2026-0013', applicationNo: 'DCI-2026-0561', applicantUserId: 'u-ext-brahmaputra',
    collegeId: collegeRef('dc-009'), workflowKey: 'seat-increase', purpose: 'Increase of BDS seats 50 → 100 (Form 3)',
    intakeRequested: 100, currentIntake: 50, proposedIntake: 100, academicYear: '2027-2028', status: 'Under Scrutiny',
    fee: { amount: 300000, status: 'Paid', paymentMode: 'Demand Draft', transactionId: 'DD-9921', paidAt: D('2026-06-01') },
    submittedAt: D('2026-06-03'), createdAt: D('2026-05-30'),
    scrutiny: { status: 'Geo-compliance flag', remarks: 'Attached medical college 12.4 km by road (limit 10 km; 30 km relaxation requires owned campus 100-bed hospital). One ragging case on record (2025-26).' },
    gate: { ok: false, reasons: ['Reg 6(2)(h): medical college 12.4 km > 10 km and no owned campus 100-bed hospital', 'Anti-ragging: 1 reported case (2025-26)'], rule: 'Reg 6(2)(h) · 4th/11th Amendment' },
    // Non-compliant medical-college attachment (> 10 km, no campus hospital).
    medicalAttachment: {
      dentalCollege: { name: 'Brahmaputra Dental College, Guwahati', address: 'GS Road, Guwahati', lat: 26.1445, lng: 91.7362 },
      medical: { name: 'Kamakhya Medical College, Guwahati', address: 'Nilachal Hills, Guwahati', lat: 26.2400, lng: 91.6600 },
      roadDistanceKm: 12.4, distanceSource: 'Google Maps', mouSigned: true, mouValidTill: D('2027-07-31'),
      hospitalBeds: 180, ownCampus100BedHospital: false,
      compliance: { status: 'Failed', rule: '> 10 km, no campus hospital', reason: 'Medical college 12.4 km by road — exceeds the 10 km limit, and no owned campus 100-bed hospital qualifies for the 30 km relaxation.', limitKm: 10, evaluatedAt: D('2026-06-08') },
    },
    aiReview: {
      status: 'Deficient', score: 58, model: 'rule-based-prescreen-v1', reviewedAt: D('2026-06-08'),
      findings: [
        { key: 'documents', label: 'Mandatory documents uploaded', ok: true, severity: 'ok', detail: 'Core annexures on file.' },
        { key: 'medical-attachment', label: 'Medical college / hospital attachment proof', ok: true, severity: 'ok', detail: 'Attached to Kamakhya Medical College (MOU signed).' },
        { key: 'geo-distance', label: 'Hospital road-distance compliance (Reg 6(2)(h))', ok: false, severity: 'critical', detail: '12.4 km — exceeds the 10 km limit, no campus 100-bed hospital.' },
        { key: 'eligibility', label: 'Eligibility gate', ok: false, severity: 'critical', detail: 'Reg 6(2)(h) distance gate failing.' },
        { key: 'proforma', label: 'Statutory proforma (100 seats)', ok: true, severity: 'ok', detail: 'Requirements set for 100 seats.' },
      ],
    },
    deficiencies: [
      { _id: 'def-0013-1', code: 'GEO-01', clause: 'Reg 6(2)(h)', description: 'Medical-college road distance 12.4 km (GPS-verified) exceeds the 10 km limit.', status: 'Open', severity: 'critical', raisedAt: D('2026-06-08') },
    ],
    documents: [],
  },
  {
    _id: 'app-2026-0014', applicationNo: 'DCI-2026-0388', applicantUserId: 'u-ext-tndc',
    collegeId: collegeRef('dc-008'), workflowKey: 'renewal', purpose: 'Renewal — MDS Orthodontics (2 seats)',
    intakeRequested: 2, currentIntake: 2, proposedIntake: 2, academicYear: '2026-2027', status: 'EC Review',
    fee: { amount: 100000, status: 'Paid', paymentMode: 'Online', transactionId: 'TXN-60777', paidAt: D('2026-04-25') },
    submittedAt: D('2026-04-28'), createdAt: D('2026-04-22'),
    scrutiny: { status: 'Cleared', remarks: 'Verification inspection satisfactory — placed before the Executive Committee.' },
    sla: { kind: 'stage-deadline', label: 'EC recommendation due before 15 Jun board', dueAt: D('2026-06-15') },
    deficiencies: [], documents: [],
  },
  {
    _id: 'app-2014-0015', applicationNo: 'DCI-2014-0892', applicantUserId: 'u-ext-bharat',
    collegeId: collegeRef('dc-001'), workflowKey: 'recognition', purpose: 'Recognition of BDS (first batch at finals)',
    intakeRequested: 100, currentIntake: 100, proposedIntake: 100, academicYear: '2013-2014', status: 'Approved',
    fee: { amount: 200000, status: 'Paid', paymentMode: 'Demand Draft', transactionId: 'DD-2014-11', paidAt: D('2013-10-02') },
    submittedAt: D('2013-10-05'), createdAt: D('2013-09-28'),
    decision: { recommendation: 'Recommended', remarks: 'Recognition u/s 10(2) notified in the Gazette.', decidedAt: D('2014-03-11') },
    decisionOutcome: 'APPROVED',
    deficiencies: [], documents: [],
  },
];

// ── Inspection sessions ─────────────────────────────────────────────
const obsRef = { _id: 'u-observer', name: DEMO_USERS.observer.name };
const CHECK = (key, min, det, critical = false) => ({ requirementKey: key, requiredMin: min, detectedCount: det, satisfied: det >= min, critical });

// Equipment & Dental Departments (proforma VIII–IX · Annexure II) — mirrors the
// backend proforma-spec so the observer reviews the full department-wise checklist.
// Item tuple: [key, label, required, critical?, detectKey?, isBoolean?]
const EQUIP_DEPTS = [
  ['overview', 'Dental Chairs — Overall', [
    ['totalChairs', 'Total functional electrical dental chairs', 200, true, 'dental_chair'],
    ['chairsFunctional', 'All chairs functioning & electrically operated', 'Yes', false, null, true],
  ]],
  ['prosthoDept', 'IX. Prosthodontics & Crown & Bridge', [
    ['chairs', 'Dental Chairs & Units', 34, true], ['articulator', 'Semi Adjustable Articulator (with Face Bow)', 2],
    ['tracer', 'Extra/Intra Oral Tracer', 2], ['dewaxing', 'Dewaxing Unit', 3], ['lightCure', 'Light Cure Unit', 2],
    ['castingMachine', 'Dental Casting Machine (Centrifugal)', 1], ['autoclave', 'Autoclave (135°C, ≥20L)', 2],
    ['porcelainFurnace', 'Porcelain Furnace', 2], ['phantomHeads', 'Phantom Heads', 50],
  ]],
  ['conservativeDept', 'IX. Conservative Dentistry & Endodontics', [
    ['chairs', 'Dental Chairs & Units', 30, true], ['lightCure', 'Light Cure Unit', 4], ['apexLocator', 'Apex Locator', 2],
    ['rvg', 'RVG / Intra-oral Sensor', 1], ['ultrasonic', 'Ultrasonic Endo Unit', 2], ['autoclave', 'Autoclave', 2],
  ]],
  ['omfsDept', 'IX. Oral & Maxillofacial Surgery', [
    ['chairs', 'Dental Chairs & Units', 25, true], ['otTables', 'OT Tables (major/minor)', 2, true],
    ['boylesApparatus', "Boyle's Apparatus", 1], ['monitors', 'Patient Monitors', 2], ['omfsBeds', 'Earmarked OMFS Beds', 5, true],
  ]],
  ['perioDept', 'IX. Periodontology', [
    ['chairs', 'Dental Chairs & Units', 15], ['ultrasonicScaler', 'Ultrasonic Scalers', 4],
    ['electrocautery', 'Electrocautery Unit', 1], ['autoclave', 'Autoclave', 1],
  ]],
  ['orthoDept', 'IX. Orthodontics & Dentofacial Orthopedics', [
    ['chairs', 'Dental Chairs & Units', 15], ['cephalostat', 'Cephalostat / Tracing Setup', 1],
    ['spotWelder', 'Spot Welder', 2], ['lathe', 'Lathe / Lab Setup', 2],
  ]],
  ['pedoDept', 'IX. Paediatric & Preventive Dentistry', [
    ['chairs', 'Dental Chairs & Units', 15], ['paedChairs', 'Paediatric Operatory Chairs', 2], ['xray', 'Intra-oral X-ray', 1],
  ]],
  ['omrDept', 'IX. Oral Medicine & Radiology', [
    ['chairs', 'Dental Chairs & Units', 15], ['iopa', 'IOPA X-ray Units', 2, true], ['opg', 'OPG / Panoramic X-ray', 1, true],
    ['rvg', 'RVG / Digital Sensor', 1], ['leadAprons', 'Lead Aprons (AERB)', 4],
  ]],
  ['phdDept', 'IX. Public Health Dentistry', [
    ['chairs', 'Dental Chairs & Units', 10], ['mobileClinic', 'Mobile Dental Clinic (Van)', 1, true], ['portableChairs', 'Portable Dental Chairs (field)', 2],
  ]],
  ['oralPathDept', 'IX. Oral Pathology & Microbiology', [
    ['microscopes', 'Binocular Microscopes', 10], ['microtome', 'Microtome', 1],
    ['tissueProcessor', 'Tissue Processor', 1], ['centrifuge', 'Centrifuge', 1],
  ]],
];

// Build a department-wise equipmentReview. `declared` overrides specific items
// ('deptKey.itemKey' -> value); anything omitted defaults to meeting the minimum.
// `detected` provides AI camera counts keyed by detectKey (e.g. dental_chair).
function buildEquipReview({ intake = 100, declared = {}, detected = {}, generatedAt } = {}) {
  let weightMet = 0, weightTotal = 0, criticalMissing = false;
  const deficiencies = [];
  const departments = EQUIP_DEPTS.map(([key, title, items]) => {
    const rows = items.map(([ik, label, required, critical = false, detectKey = null, isBool = false]) => {
      const av = declared[`${key}.${ik}`] !== undefined ? declared[`${key}.${ik}`] : (isBool ? 'Yes' : required);
      const det = detectKey ? (detected[detectKey] !== undefined ? detected[detectKey] : null) : null;
      const met = isBool ? av === 'Yes' : Number(av) >= Number(required);
      const w = critical ? 2 : 1;
      weightTotal += w;
      if (met) weightMet += w;
      else { if (critical) criticalMissing = true; deficiencies.push({ section: 'VIII–IX. Major Equipment & Dental Departments', label, required, available: av, clause: 'Annexure II', critical }); }
      return { key: ik, label, required, available: av, detected: det, met, critical, clause: 'Annexure II' };
    });
    return { key, title, clause: 'Annexure II', total: rows.length, met: rows.filter((r) => r.met).length, items: rows };
  });
  const score = weightTotal ? Math.round((weightMet / weightTotal) * 100) : 0;
  let verdict = 'Deficient';
  if (score >= 80 && !criticalMissing) verdict = 'Recommended';
  else if (score >= 50) verdict = 'Conditional';
  return { intake, score, verdict, criticalMissing, weightMet, weightTotal, departments, deficiencies, generatedAt: generatedAt || D('2026-06-05') };
}

const INSPECTIONS = [
  // dc-003 — the college user's OWN upcoming walkthrough (AwaitingWalkthrough)
  {
    _id: 'ins-2026-201', inspectionNo: 'INS-2026-201', applicationId: { _id: 'app-2026-0004', applicationNo: 'DCI-2026-0402', status: 'Approved' },
    collegeId: collegeRef('dc-003'), workflowKey: 'renewal', purpose: 'Renewal verification — AI self-walkthrough (undertaking items)',
    mode: 'SelfWalkthrough', status: 'AwaitingWalkthrough', blind: true,
    conductedBy: 'u-inspector', assessorId: 'u-assessor', observerIds: ['u-observer'], allocatedObserverId: obsRef,
    window: { start: D('2026-06-12'), end: D('2026-06-15') }, scheduledAt: D('2026-06-12'), createdAt: D('2026-06-08'),
  },
  // dc-005 — AI-analysed, waiting for observer (the observer's queue)
  {
    _id: 'ins-2026-202', inspectionNo: 'INS-2026-202', applicationId: { _id: 'app-2026-0003', applicationNo: 'DCI-2026-0079', status: 'Deficiency Raised' },
    collegeId: collegeRef('dc-005'), workflowKey: 'renewal', purpose: 'Renewal — 3rd year BDS verification',
    mode: 'SelfWalkthrough', status: 'AIAnalysed', blind: true,
    conductedBy: 'u-inspector', assessorId: 'u-assessor', observerIds: ['u-observer'], allocatedObserverId: obsRef,
    window: { start: D('2026-06-04'), end: D('2026-06-07') }, scheduledAt: D('2026-06-04'),
    startedAt: D('2026-06-05'), endedAt: D('2026-06-05'), createdAt: D('2026-06-01'),
    video: { fileUrl: '', durationSec: 312, uploadedAt: D('2026-06-05') },
    summaryCounts: { dental_chair: 38, hospital_bed: 92, faculty: 31, radiology: 2, scrub: 3, sterilisation: 2, pharmacy: 1 },
    score: 64, verdict: 'Conditional',
    checklistResult: [
      CHECK('dental_chair', 100, 38, true), CHECK('hospital_bed', 100, 92, true), CHECK('faculty', 36, 31),
      CHECK('radiology', 1, 2), CHECK('scrub', 1, 3), CHECK('sterilisation', 1, 2), CHECK('pharmacy', 1, 1),
    ],
    aiAnalysis: {
      counts: { dental_chair: 38, hospital_bed: 92, faculty: 31 },
      anomalies: [
        { requirementKey: 'dental_chair', claimed: 100, detected: 38, severity: 'critical', note: 'Proforma claims 100 chairs; continuous sweep detected 38 — possible loop-cut at 02:41.' },
        { requirementKey: 'lecture_hall_area', claimed: 6400, detected: 3200, severity: 'major', note: 'Declared 6,400 sq ft; visual area estimate ~3,200 sq ft.' },
      ],
      frameCount: 9360, engine: 'server-yolo11n', generatedAt: D('2026-06-05'),
    },
    aiReport: {
      recommendation: 'Conditional',
      summary: 'AI verification computed 64% compliance. Dental chairs and Year-3 built-up area fall short of Reg 6(2)(c)/(k) norms; affiliation for 2026-27 unverified. Observer confirmation advised before DARB.',
      narrative: 'On AI video verification, Ganga Dental College achieved a computed compliance of 64%. Dental chairs (required 100 by Year 3) were detected at 38; built-up lecture-hall area is visually estimated at half the declared figure; the GPS-tracked hospital route measured 6.1 km (compliant). Recommended Conditional, subject to the 10-day compliance memo of 08 Jun 2026.',
      defects: [
        { clause: 'Reg. 6(2)(k)', text: 'Dental chairs: required ≥ 100 (Year-3), AI-detected 38.', severity: 'critical' },
        { clause: 'Reg. 6(2)(c)', text: 'Built-up area: 38,000 of 50,000 sq ft; 3rd floor under construction.', severity: 'critical' },
        { clause: 'Reg. 6(2)(f)', text: 'University affiliation for 2026-27 not produced on camera (OCR found 2025-26 letter).', severity: 'major' },
      ],
      model: 'DantaDrishti v2 + Reg-Counsel', generatedAt: D('2026-06-05'),
    },
    equipmentReview: buildEquipReview({
      generatedAt: D('2026-06-05'),
      declared: {
        'overview.totalChairs': 120, 'prosthoDept.chairs': 22, 'prosthoDept.phantomHeads': 30,
        'conservativeDept.chairs': 24, 'omfsDept.omfsBeds': 3, 'perioDept.ultrasonicScaler': 2, 'omrDept.opg': 0,
      },
      detected: { dental_chair: 38 },
    }),
  },
  // dc-004 — second item in observer queue (3-day MDS window)
  {
    _id: 'ins-2026-203', inspectionNo: 'INS-2026-203', applicationId: { _id: 'app-2026-0007', applicationNo: 'DCI-2026-0455', status: 'Deficiency Raised' },
    collegeId: collegeRef('dc-004'), workflowKey: 'pre-pg', purpose: 'Pre-PG — MDS Periodontology readiness',
    mode: 'SelfWalkthrough', status: 'AIAnalysed', blind: true,
    conductedBy: 'u-inspector', assessorId: 'u-assessor', observerIds: ['u-observer'], allocatedObserverId: obsRef,
    window: { start: D('2026-06-08'), end: D('2026-06-10') }, scheduledAt: D('2026-06-08'),
    startedAt: D('2026-06-09'), endedAt: D('2026-06-09'), createdAt: D('2026-06-06'),
    video: { fileUrl: '', durationSec: 248, uploadedAt: D('2026-06-09') },
    summaryCounts: { dental_chair: 3, faculty: 6, sterilisation: 1 },
    score: 71, verdict: 'Conditional',
    checklistResult: [CHECK('pg_chairs', 3, 3, true), CHECK('pg_guides', 2, 1, true), CHECK('surgical_motor', 1, 0, true)],
    aiAnalysis: {
      counts: { dental_chair: 3, faculty: 6 },
      anomalies: [{ requirementKey: 'surgical_motor', claimed: 1, detected: 0, severity: 'major', note: 'Physiodispenser not demonstrated in working state.' }],
      frameCount: 7440, engine: 'server-yolo11n', generatedAt: D('2026-06-09'),
    },
    aiReport: {
      recommendation: 'Conditional',
      summary: 'PG operatory chairs verified (3 programmable). Surgical motor absent; one PG guide short of the 30-point publication requirement. 3-day compliance window running.',
      narrative: 'Pre-PG verification for MDS Periodontology found 3 programmable PG chairs with assistant consoles. The surgical motor with physiodispenser was not demonstrated; faculty roll-call matched 6 of 7 declared staff. Recommended Conditional pending the 3-day MDS compliance window.',
      defects: [
        { clause: 'Proforma §IX — Perio', text: 'Surgical motor with physiodispenser: required 1, demonstrated 0.', severity: 'major' },
        { clause: 'MDS Regs', text: 'PG guide publications: 1 of 2 guides below 30 points (non-indexed journal).', severity: 'major' },
      ],
      model: 'DantaDrishti v2 + Reg-Counsel', generatedAt: D('2026-06-09'),
    },
    equipmentReview: buildEquipReview({
      generatedAt: D('2026-06-09'),
      declared: { 'perioDept.ultrasonicScaler': 2, 'perioDept.electrocautery': 0, 'omrDept.iopa': 1, 'oralPathDept.microtome': 0 },
    }),
  },
  // dc-010 — the fraud case, fully reviewed (anomaly storm)
  {
    _id: 'ins-2026-204', inspectionNo: 'INS-2026-204', applicationId: { _id: 'app-2026-0009', applicationNo: 'DCI-2026-0533', status: 'Rejected' },
    collegeId: collegeRef('dc-010'), workflowKey: 'periodic', purpose: 'Periodic inspection — BDS + MDS',
    mode: 'SelfWalkthrough', status: 'Rejected', blind: true,
    conductedBy: 'u-inspector', assessorId: 'u-assessor', observerIds: ['u-observer'], allocatedObserverId: obsRef,
    window: { start: D('2026-05-06'), end: D('2026-05-08') }, scheduledAt: D('2026-05-06'),
    startedAt: D('2026-05-07'), endedAt: D('2026-05-07'), submittedAt: D('2026-05-08'), createdAt: D('2026-05-02'),
    video: { fileUrl: '', durationSec: 421, uploadedAt: D('2026-05-07') },
    summaryCounts: { dental_chair: 41, hospital_bed: 34, faculty: 18 },
    score: 31, verdict: 'Deficient',
    checklistResult: [CHECK('dental_chair', 200, 41, true), CHECK('hospital_bed', 100, 34, true), CHECK('icu_beds', 10, 0, true), CHECK('faculty', 59, 18, true)],
    aiAnalysis: {
      counts: { dental_chair: 41, hospital_bed: 34, faculty: 18 },
      anomalies: [
        { requirementKey: 'gps_distance', claimed: 0, detected: 16, severity: 'critical', note: 'Hospital declared on-campus; GPS-tracked drive measured 16.0 km.' },
        { requirementKey: 'hospital_bed', claimed: 100, detected: 34, severity: 'critical', note: 'ICU and critical-care wards not found.' },
        { requirementKey: 'patient_census', claimed: 118, detected: 22, severity: 'critical', note: 'OPD register shows 118; desk census and interviews support ~22.' },
        { requirementKey: 'document_ocr', claimed: 1, detected: 0, severity: 'critical', note: 'Essentiality Certificate close-up was a court order (W.P.(C) 9912/2025).' },
      ],
      frameCount: 12630, engine: 'server-yolo11n', generatedAt: D('2026-05-08'),
    },
    aiReport: {
      recommendation: 'Deficient',
      summary: 'Computed compliance 31% with 8 integrity anomalies including GPS distance fraud and fabricated patient records. Withdrawal track recommended.',
      narrative: 'Periodic AI inspection of Nellai Dental College recorded systemic non-compliance: 41 of 200 chairs, 34 of 100 hospital beds, no ICU/critical care, and four integrity anomalies (16 km GPS mismatch, court orders in lieu of certificates, census fabrication, duplicate-frame loop at 05:12). Recommended initiation of withdrawal u/s 25(1)(f) NDC Act 2023 with stoppage of admissions.',
      defects: [
        { clause: 'Reg 6(2)(h)', text: 'Hospital declared on-campus; physically-measured road distance 16.0 km.', severity: 'critical' },
        { clause: 'Annexure I', text: 'Hospital beds 34 of 100; ICU (4) and critical care (6) absent.', severity: 'critical' },
        { clause: 'Proforma §III', text: 'Patient census fabricated — register 118/day vs verified ~22/day.', severity: 'critical' },
      ],
      model: 'DantaDrishti v2 + Anomaly Sentinel', generatedAt: D('2026-05-08'),
    },
    equipmentReview: buildEquipReview({
      generatedAt: D('2026-05-08'),
      declared: {
        'overview.totalChairs': 41, 'prosthoDept.chairs': 12, 'prosthoDept.phantomHeads': 18, 'prosthoDept.autoclave': 0, 'prosthoDept.porcelainFurnace': 0,
        'conservativeDept.chairs': 10, 'conservativeDept.ultrasonic': 0, 'omfsDept.chairs': 8, 'omfsDept.otTables': 0, 'omfsDept.omfsBeds': 0, 'omfsDept.monitors': 0,
        'perioDept.chairs': 5, 'perioDept.ultrasonicScaler': 1, 'orthoDept.chairs': 4, 'pedoDept.chairs': 4,
        'omrDept.chairs': 3, 'omrDept.iopa': 0, 'omrDept.opg': 0, 'omrDept.leadAprons': 0, 'phdDept.chairs': 2, 'phdDept.mobileClinic': 0,
        'oralPathDept.microscopes': 3, 'oralPathDept.microtome': 0, 'oralPathDept.tissueProcessor': 0,
      },
      detected: { dental_chair: 41 },
    }),
    observerReview: {
      decision: 'Rejected', ownVerdict: 'Deficient', agreesWithAi: true, remarks: 'Anomalies independently confirmed on replay; recommend withdrawal track.', signedAt: D('2026-05-09'),
      sectionSignoffs: [
        { key: 'overview', title: 'Dental Chairs — Overall', verified: true, remarks: 'Only 41 chairs on continuous sweep vs 200 required.' },
        { key: 'omfsDept', title: 'IX. Oral & Maxillofacial Surgery', verified: true, remarks: 'No OT tables or earmarked OMFS beds visible.' },
        { key: 'omrDept', title: 'IX. Oral Medicine & Radiology', verified: true, remarks: 'IOPA/OPG units absent; AERB lead aprons not shown.' },
      ],
    },
    reviewedBy: 'u-assessor', reviewedAt: D('2026-05-10'), reviewRemarks: 'Joint report forwarded to DARB with fraud flags.',
  },
  // dc-002 — clean accepted verification
  {
    _id: 'ins-2026-205', inspectionNo: 'INS-2026-205', applicationId: { _id: 'app-2026-0006', applicationNo: 'DCI-2026-0341', status: 'LoI Issued' },
    collegeId: collegeRef('dc-002'), workflowKey: 'seat-increase', purpose: 'Seat increase 40→50 — joint verification',
    mode: 'Live', status: 'Accepted',
    conductedBy: 'u-inspector', assessorId: 'u-assessor', observerIds: ['u-observer'], allocatedObserverId: obsRef,
    window: { start: D('2026-04-22'), end: D('2026-04-24') }, scheduledAt: D('2026-04-23'),
    startedAt: D('2026-04-23'), endedAt: D('2026-04-23'), submittedAt: D('2026-04-24'), createdAt: D('2026-04-18'),
    video: { fileUrl: '', durationSec: 286, uploadedAt: D('2026-04-23') },
    summaryCounts: { dental_chair: 118, hospital_bed: 104, faculty: 41 },
    score: 87, verdict: 'Recommended',
    checklistResult: [CHECK('dental_chair', 100, 118, true), CHECK('hospital_bed', 100, 104, true), CHECK('faculty', 36, 41)],
    aiAnalysis: { counts: { dental_chair: 118, hospital_bed: 104 }, anomalies: [], frameCount: 8580, engine: 'server-yolo11n', generatedAt: D('2026-04-23') },
    aiReport: {
      recommendation: 'Recommended',
      summary: 'Capacity verified for the enhanced intake of 50: 118 chairs, 104 beds, faculty muster matched. Approved subject to ₹50L bank guarantee.',
      narrative: 'Joint verification at Sri Sai College of Dental Surgery confirmed headroom for the proposed intake: 118 functional chairs, 104 hospital beds, GPS-verified medical-college distance 7.8 km. No anomalies. Recommended.',
      defects: [], model: 'DantaDrishti v2', generatedAt: D('2026-04-24'),
    },
    equipmentReview: buildEquipReview({ generatedAt: D('2026-04-24'), declared: { 'overview.totalChairs': 210 } }),
    observerReview: {
      decision: 'Accepted', ownVerdict: 'Recommended', agreesWithAi: true, remarks: 'Clean walkthrough; no integrity flags.', signedAt: D('2026-04-25'),
      sectionSignoffs: [
        { key: 'overview', title: 'Dental Chairs — Overall', verified: true, remarks: '118 chairs counted — comfortably above the enhanced-intake minimum.' },
        { key: 'omfsDept', title: 'IX. Oral & Maxillofacial Surgery', verified: true, remarks: 'OT tables and OMFS beds confirmed.' },
        { key: 'omrDept', title: 'IX. Oral Medicine & Radiology', verified: true, remarks: 'IOPA + OPG functional; lead aprons present.' },
      ],
    },
    reviewedBy: 'u-assessor', reviewedAt: D('2026-04-25'), reviewRemarks: 'Verified against Annexure-II minimums.',
  },
  // dc-009 — upcoming scheduled (inspector queue)
  {
    _id: 'ins-2026-206', inspectionNo: 'INS-2026-206', applicationId: { _id: 'app-2026-0013', applicationNo: 'DCI-2026-0561', status: 'Under Scrutiny' },
    collegeId: collegeRef('dc-009'), workflowKey: 'seat-increase', purpose: 'Seat increase 50→100 — scrutiny inspection (geo flag)',
    mode: 'SelfWalkthrough', status: 'Scheduled', blind: true,
    conductedBy: 'u-inspector', assessorId: 'u-assessor', observerIds: ['u-observer'], allocatedObserverId: obsRef,
    window: { start: D('2026-06-20'), end: D('2026-06-23') }, scheduledAt: D('2026-06-20'), createdAt: D('2026-06-09'),
  },
  // dc-006 — periodic accepted, top score
  {
    _id: 'ins-2026-207', inspectionNo: 'INS-2026-207', applicationId: { _id: 'app-2026-0012', applicationNo: 'DCI-2026-0290', status: 'Approved' },
    collegeId: collegeRef('dc-006'), workflowKey: 'periodic', purpose: 'Periodic inspection (5-yearly)',
    mode: 'UploadedVideo', status: 'Accepted',
    conductedBy: 'u-inspector', assessorId: 'u-assessor', observerIds: ['u-observer'], allocatedObserverId: obsRef,
    window: { start: D('2026-03-17'), end: D('2026-03-19') }, scheduledAt: D('2026-03-18'),
    startedAt: D('2026-03-18'), endedAt: D('2026-03-18'), submittedAt: D('2026-03-19'), createdAt: D('2026-03-12'),
    video: { fileUrl: '', durationSec: 355, uploadedAt: D('2026-03-18') },
    summaryCounts: { dental_chair: 221, hospital_bed: 142, faculty: 63 },
    score: 96, verdict: 'Recommended',
    checklistResult: [CHECK('dental_chair', 200, 221, true), CHECK('hospital_bed', 100, 142, true), CHECK('faculty', 59, 63)],
    aiAnalysis: { counts: { dental_chair: 221, hospital_bed: 142 }, anomalies: [], frameCount: 10650, engine: 'server-yolo11n', generatedAt: D('2026-03-18') },
    aiReport: {
      recommendation: 'Recommended',
      summary: 'Campus-hospital model verified (owned, 142 beds, 0 km). Standards maintained; Grade A retained.',
      narrative: 'Periodic AI inspection of Coastal Dental Academy verified 221 chairs and the owned 142-bed campus hospital. All statutory committees displayed; zero anomalies across 10,650 frames.',
      defects: [], model: 'DantaDrishti v2', generatedAt: D('2026-03-19'),
    },
    observerReview: { decision: 'Accepted', ownVerdict: 'Recommended', agreesWithAi: true, remarks: 'Exemplary.', signedAt: D('2026-03-20') },
    reviewedBy: 'u-assessor', reviewedAt: D('2026-03-20'), reviewRemarks: 'Grade A retained.',
  },
];

// ── Recording provenance (chain-of-custody for the self-walkthrough) ──
// Every uploaded walkthrough carries WHO recorded it, WHEN (capture clock),
// WHERE (GPS lat/lng + reverse-geocoded place) and on WHICH device/network.
// Surfaced at the top of the AI Inspection Report for evidentiary integrity.
const CITY_GEO = {
  Varanasi: { lat: 25.3176, lng: 82.9739, district: 'Varanasi' },
  Mysuru: { lat: 12.2958, lng: 76.6394, district: 'Mysuru' },
  Tirunelveli: { lat: 8.7139, lng: 77.7567, district: 'Tirunelveli' },
  Hyderabad: { lat: 17.385, lng: 78.4867, district: 'Hyderabad' },
  Mangaluru: { lat: 12.9141, lng: 74.856, district: 'Dakshina Kannada' },
  Indore: { lat: 22.7196, lng: 75.8577, district: 'Indore' },
  Pune: { lat: 18.5204, lng: 73.8567, district: 'Pune' },
  Chennai: { lat: 13.0827, lng: 80.2707, district: 'Chennai' },
  Guwahati: { lat: 26.1445, lng: 91.7362, district: 'Kamrup (M)' },
  Jaipur: { lat: 26.9124, lng: 75.7873, district: 'Jaipur' },
};
const DEVICE_POOL = [
  { make: 'Samsung', model: 'Galaxy S23 5G', os: 'Android 14', carrier: 'Jio 5G' },
  { make: 'Apple', model: 'iPhone 14 Pro', os: 'iOS 17.5', carrier: 'Airtel 5G' },
  { make: 'Xiaomi', model: 'Redmi Note 13 Pro', os: 'Android 13', carrier: 'Vi 4G' },
  { make: 'OnePlus', model: 'Nord CE 3 5G', os: 'Android 14', carrier: 'Jio 5G' },
  { make: 'Vivo', model: 'V29 5G', os: 'Android 14', carrier: 'BSNL 4G' },
];
const REC_FACULTY = [
  { name: 'Dr. Anjali Verma', designation: 'Reader · Conservative Dentistry' },
  { name: 'Dr. Rohan Kulkarni', designation: 'Professor · Periodontology' },
  { name: 'Dr. Meera Nair', designation: 'Reader · Oral Medicine & Radiology' },
  { name: 'Dr. S. Karthik', designation: 'Professor · Prosthodontics' },
  { name: 'Dr. Imran Qureshi', designation: 'Reader · Oral & Maxillofacial Surgery' },
];
const REC_TIMES = ['09:48', '11:12', '10:05', '14:20', '12:36', '08:54', '15:10'];

INSPECTIONS.forEach((s, idx) => {
  if (!s.video || s.video.recording) return;
  const geo = CITY_GEO[s.collegeId?.city];
  if (!geo) return;
  const dev = DEVICE_POOL[idx % DEVICE_POOL.length];
  const day = new Date(s.video.uploadedAt).toISOString().slice(0, 10);
  const time = REC_TIMES[idx % REC_TIMES.length];
  // Tiny per-inspection jitter so two campuses never share an exact pin.
  const lat = +(geo.lat + ((idx % 5) - 2) * 0.0021).toFixed(6);
  const lng = +(geo.lng + ((idx % 3) - 1) * 0.0024).toFixed(6);
  s.video.recording = {
    recordedBy: REC_FACULTY[idx % REC_FACULTY.length],
    recordedAt: D(`${day}T${time}:00+05:30`),
    uploadedAt: s.video.uploadedAt,
    durationSec: s.video.durationSec,
    frameCount: s.aiAnalysis?.frameCount ?? null,
    engine: s.aiAnalysis?.engine ?? null,
    device: {
      make: dev.make,
      model: dev.model,
      os: dev.os,
      app: 'DantaDrishti Capture 2.3.1',
      carrier: dev.carrier,
      ip: `49.36.${40 + idx}.${17 + (idx % 200)}`,
    },
    location: {
      lat,
      lng,
      accuracyM: 6 + (idx % 4) * 2,
      place: `${s.collegeId?.name} Campus`,
      district: geo.district,
      state: s.collegeId?.state,
      source: 'Device GPS + GLONASS',
      mockLocation: false,
    },
  };
});

// ── Users & audit (admin) ───────────────────────────────────────────
const ADMIN_USERS = [
  ...Object.values(DEMO_USERS).map((u) => ({ ...sanitizeUser(u), isActive: true })),
  { _id: 'u-ext-srisai', name: 'Sri Sai College (Dean)', email: 'dean@srisaidental.edu.in', role: 'college', isActive: true },
  { _id: 'u-ext-rajputana', name: 'Rajputana Institute (Dean)', email: 'dean@rajputanadental.ac.in', role: 'college', isActive: true },
  { _id: 'u-ext-nellai', name: 'Nellai Dental College (Dean)', email: 'dean@nellaidental.ac.in', role: 'college', isActive: false },
];
const AUDIT_LOGS = [
  { _id: 'log-01', createdAt: D('2026-06-10'), action: 'deficiency_memo_issued', entityType: 'Application', actorRole: 'dci', detail: 'DCI-2026-0455 — 3-day MDS compliance window' },
  { _id: 'log-02', createdAt: D('2026-06-09'), action: 'inspection_allocated', entityType: 'InspectionSession', actorRole: 'dci', detail: 'INS-2026-206 → observer Dr. N. Rao (window 20–23 Jun)' },
  { _id: 'log-03', createdAt: D('2026-06-08'), action: 'showlist_issued', entityType: 'InspectionSession', actorRole: 'observer', detail: 'INS-2026-201 — 36-item to-show list issued to Maitri Dental College' },
  { _id: 'log-04', createdAt: D('2026-06-05'), action: 'ai_analysis_completed', entityType: 'InspectionSession', actorRole: 'inspector', detail: 'INS-2026-202 — score 64, 2 anomalies' },
  { _id: 'log-05', createdAt: D('2026-06-03'), action: 'permission_issued', entityType: 'Application', actorRole: 'govt', detail: 'DCI-2026-0218 — MDS Prostho 3→5 (PBG ₹10L)' },
  { _id: 'log-06', createdAt: D('2026-05-30'), action: 'undertaking_recorded', entityType: 'Application', actorRole: 'college', detail: 'DCI-2026-0402 — Principal’s undertaking (Maitri)' },
  { _id: 'log-07', createdAt: D('2026-05-21'), action: 'darb_decisions_published', entityType: 'Board', actorRole: 'committee', detail: '21.05.2026 board — 24 items incl. withdrawal initiation (Nellai)' },
  { _id: 'log-08', createdAt: D('2026-05-09'), action: 'fraud_flags_confirmed', entityType: 'InspectionSession', actorRole: 'observer', detail: 'INS-2026-204 — GPS 16 km mismatch + census fabrication' },
];

// ── Proforma (compact spec mirroring the statutory IP-BDS sections) ─
const PROFORMA_SPEC = {
  sections: [
    {
      key: 'permissions', title: 'Requisite Permissions', icon: 'FileCheck2', clause: 'Reg 6(2)(e)–(f)',
      fields: [
        { key: 'essentialityNo', label: 'Essentiality Certificate no. (Form 4)', type: 'text', required: true },
        { key: 'essentialityValid', label: 'Essentiality Certificate valid', type: 'boolean', critical: true },
        { key: 'affiliationCurrent', label: 'University affiliation covers CURRENT year', type: 'boolean', critical: true },
        { key: 'societyRegistered', label: 'Society/Trust registration verified', type: 'boolean' },
      ],
      tables: [],
    },
    {
      key: 'attachment', title: 'Medical College / Hospital Attachment', icon: 'MapPin', clause: 'Reg 6(2)(h)',
      fields: [
        { key: 'mode', label: 'Attachment mode', type: 'enum', options: ['Medical college ≤10 km', 'Own campus 100-bed hospital', 'Govt hospital tie-up'] },
        { key: 'distanceKm', label: 'Road distance (km, physically verified)', type: 'number', min: 0, critical: true },
        { key: 'mouValid', label: 'MOU valid (5-year prospective)', type: 'boolean', critical: true },
        { key: 'exclusive', label: 'Only dental college attached to this medical college', type: 'boolean' },
      ],
      tables: [],
    },
    {
      key: 'hospital', title: 'Attached General Hospital (Annexure I)', icon: 'BedDouble', clause: 'Annexure I',
      fields: [
        { key: 'totalBeds', label: 'Total beds', type: 'number', intakeMin: { 50: 100, 100: 100 }, critical: true },
        { key: 'icuBeds', label: 'ICU beds (4%)', type: 'number', min: 4, critical: true },
        { key: 'criticalBeds', label: 'Critical-care beds (6%)', type: 'number', min: 6, critical: true },
        { key: 'areaPerBed', label: 'Covered area per bed (sq m)', type: 'number', min: 20 },
      ],
      tables: [],
    },
    {
      key: 'clinical', title: 'Clinical Material', icon: 'Stethoscope', clause: 'Proforma §III',
      fields: [
        { key: 'newPatientsPerDay', label: 'New patients per day', type: 'number', intakeMin: { 50: 75, 100: 100 }, critical: true },
        { key: 'censusMatches', label: 'Registration-desk census matches department registers', type: 'boolean', critical: true },
      ],
      tables: [],
    },
    {
      key: 'infrastructure', title: 'Land, Building & Safety', icon: 'Building2', clause: 'Reg 6(2)(c) · Proforma §IV',
      fields: [
        { key: 'landAcres', label: 'Contiguous land (acres)', type: 'number', min: 5, critical: true },
        { key: 'builtUpArea', label: 'Built-up area (sq ft)', type: 'area', intakeMin: { 50: 50000, 100: 100000 }, critical: true },
        { key: 'fireValid', label: 'Fire & Safety certificate within validity', type: 'boolean', critical: true },
        { key: 'aerbValid', label: 'AERB licence for all radiology units', type: 'boolean' },
        { key: 'cctvLive', label: 'CCTV functional in clinical areas', type: 'boolean' },
      ],
      tables: [],
    },
    {
      key: 'staff', title: 'Teaching & Non-teaching Staff', icon: 'Users', clause: 'Annexure III',
      fields: [
        { key: 'professors', label: 'Professors (incl. Principal)', type: 'number', intakeMin: { 50: 6, 100: 6 }, critical: true },
        { key: 'readers', label: 'Readers', type: 'number', intakeMin: { 50: 11, 100: 13 }, critical: true },
        { key: 'lecturers', label: 'Lecturers', type: 'number', intakeMin: { 50: 30, 100: 40 } },
        { key: 'nonTeaching', label: 'Non-teaching staff', type: 'number', intakeMin: { 50: 105, 100: 170 } },
        { key: 'biometric', label: 'DCI biometric attendance live', type: 'boolean' },
      ],
      tables: [],
    },
    {
      key: 'equipment', title: 'Dental Chairs & Equipment', icon: 'Armchair', clause: 'Annexure II · Reg 6(2)(k)',
      fields: [
        { key: 'totalChairs', label: 'Total electrical dental chairs', type: 'number', intakeMin: { 50: 100, 100: 200 }, critical: true },
        { key: 'mobileVan', label: 'Mobile dental van (2 chairs) operational', type: 'boolean', critical: true },
      ],
      tables: [
        {
          key: 'deptChairs', title: 'Department-wise chairs', clause: 'IP-BDS Proforma §IX',
          rows: DEPARTMENT_REQUIREMENTS.map((d) => ({ key: d.key, label: d.name, req50: d.chairs50, req100: d.chairs100, critical: ['pros', 'cons', 'omfs'].includes(d.key) })),
        },
      ],
    },
    {
      key: 'library', title: 'Central Library', icon: 'BookOpen', clause: 'Proforma §VII',
      fields: [
        { key: 'libraryArea', label: 'Library area (sq ft)', type: 'area', intakeMin: { 50: 4500, 100: 8000 } },
        { key: 'journals', label: 'Journals (national + international, per speciality)', type: 'number', min: 18 },
      ],
      tables: [],
    },
  ],
};

function buildProformaData(intake, shortfalls = []) {
  const short = new Set(shortfalls);
  const data = {};
  const minOf = (f) => (f.intakeMin ? (intake <= 50 ? f.intakeMin[50] : f.intakeMin[100]) : f.min);
  for (const s of PROFORMA_SPEC.sections) {
    const sd = {};
    for (const f of s.fields || []) {
      const id = `${s.key}.${f.key}`;
      if (f.type === 'boolean') sd[f.key] = !short.has(id);
      else if (f.type === 'number' || f.type === 'area') sd[f.key] = short.has(id) ? Math.floor((minOf(f) || 1) * 0.4) : (minOf(f) || 1) + 2;
      else if (f.type === 'enum') sd[f.key] = f.options[0];
      else sd[f.key] = `Demo ${f.label}`;
    }
    for (const t of s.tables || []) {
      const td = {};
      for (const r of t.rows || []) {
        const req = intake <= 50 ? r.req50 : r.req100;
        td[r.key] = short.has(`${s.key}.${t.key}.${r.key}`) ? Math.floor(req * 0.4) : req;
      }
      sd[t.key] = td;
    }
    data[s.key] = sd;
  }
  return data;
}

function computeProformaCompliance(data, intake) {
  let met = 0, total = 0;
  const deficiencies = [];
  const sections = [];
  for (const s of PROFORMA_SPEC.sections) {
    let sMet = 0, sTotal = 0;
    for (const f of s.fields || []) {
      sTotal += 1; total += 1;
      const v = data?.[s.key]?.[f.key];
      const min = f.intakeMin ? (intake <= 50 ? f.intakeMin[50] : f.intakeMin[100]) : f.min;
      const ok = f.type === 'boolean' ? v === true : min != null ? Number(v) >= min : v != null && v !== '';
      if (ok) { sMet += 1; met += 1; }
      else deficiencies.push({ section: s.title, field: f.label, clause: s.clause, severity: f.critical ? 'critical' : 'major' });
    }
    for (const t of s.tables || []) {
      for (const r of t.rows || []) {
        sTotal += 1; total += 1;
        const req = intake <= 50 ? r.req50 : r.req100;
        const v = Number(data?.[s.key]?.[t.key]?.[r.key] ?? 0);
        if (v >= req) { sMet += 1; met += 1; }
        else deficiencies.push({ section: s.title, field: r.label, clause: t.clause, severity: r.critical ? 'critical' : 'major' });
      }
    }
    sections.push({ key: s.key, met: sMet, total: sTotal });
  }
  const score = total ? Math.round((met / total) * 100) : 0;
  return { score, verdict: score >= 90 ? 'Compliant' : score >= 65 ? 'Conditional' : 'Deficient', weightMet: met, weightTotal: total, deficiencies, sections };
}

const PROFORMAS = {
  'app-2026-0004': {
    _id: 'prf-0004', proformaNo: 'PRF-2026-0104', applicationId: 'app-2026-0004', status: 'Submitted', intake: 50,
    data: buildProformaData(50, ['equipment.mobileVan', 'staff.readers']),
    submittedAt: D('2026-04-20'),
  },
  'app-2026-0003': {
    _id: 'prf-0003', proformaNo: 'PRF-2026-0079', applicationId: 'app-2026-0003', status: 'Submitted', intake: 50,
    data: buildProformaData(50, ['infrastructure.builtUpArea', 'equipment.totalChairs', 'permissions.affiliationCurrent']),
    submittedAt: D('2026-04-10'),
  },
};
Object.values(PROFORMAS).forEach((p) => { p.compliance = computeProformaCompliance(p.data, p.intake); });

// ── Scoping ─────────────────────────────────────────────────────────
// ── Canonical state machine (mirrors backend constants/workflow.js) ─────────
const LEGACY_STATUS = {
  'AI Review': 'Under Scrutiny',
  'Deficiency Raised': 'Deficiency',
  'Compliance Submitted': 'Deficiency',
  'Virtual Observer Assigned': 'Inspection Scheduled',
  'Walkthrough Awaiting': 'Inspection Scheduled',
  'Walkthrough Done': 'AI Inspection',
  'Inspection Started': 'AI Inspection',
  'AI Analysed': 'AI + Observer',
  'Observer Review': 'AI + Observer',
  'Inspection Completed': 'AI + Observer',
  'Report Generated': 'Assessor Review',
  'Awaiting Government': 'Government Decision',
  'LoI Issued': 'Letter of Intent',
  'Permission Issued': 'Letter of Permission',
};
const LEGACY_WF = {
  establishment: 'WORKFLOW_1_NEW_COLLEGE_FIRST_PG',
  'seat-increase': 'WORKFLOW_2_INCREASE_BDS_MDS_SEATS',
  renewal: 'WORKFLOW_3_RENEWAL_BDS_MDS',
  recognition: 'WORKFLOW_4_RECOGNITION_BDS_MDS',
  'pre-pg': 'WORKFLOW_5_PRE_PG_INSPECTION',
  periodic: 'WORKFLOW_6_PERIODIC_INSPECTION',
  compliance: 'WORKFLOW_7_COMPLIANCE_VERIFICATION',
};
export const toCanonicalStatus = (s) => LEGACY_STATUS[s] || s;
export const toCanonicalWorkflow = (k) => LEGACY_WF[k] || k;

// Canonicalize the hand-authored demo records once, at module load.
APPLICATIONS.forEach((a) => {
  a.status = toCanonicalStatus(a.status);
  a.workflowKey = toCanonicalWorkflow(a.workflowKey);
  if (a.applicationId?.status) a.applicationId.status = toCanonicalStatus(a.applicationId.status);
});
INSPECTIONS.forEach((s) => {
  s.workflowKey = toCanonicalWorkflow(s.workflowKey);
  if (s.applicationId?.status) s.applicationId.status = toCanonicalStatus(s.applicationId.status);
});

// Per-(role × state) next-step guidance (mirrors backend guidance.service.js).
const DEMO_GUIDE = {
  Draft: { applicant: 'Complete the form, upload annexures, pay the fee, and submit.', _: 'Awaiting the applicant.' },
  Submitted: { case_officer: 'Verify completeness and forward to the Council.', _: 'Awaiting government intake.' },
  'Under Scrutiny': { scrutiny_officer: 'Run the scrutiny checklist; pass, clarify, or reject.', _: 'Technical scrutiny in progress.' },
  'Inspection Scheduled': { case_officer: 'Assign ≥2 assessors + 1 observer, clear COI, approve the schedule.', _: 'Inspection scheduling in progress.' },
  'AI Inspection': { assessor: 'Capture the walkthrough; run AI analysis.', _: 'AI capture in progress.' },
  'AI + Observer': { observer: 'Verify each AI finding, then sign off.', _: 'Observer verification in progress.' },
  'Assessor Review': { assessor: 'Assemble and dual-sign the Joint Assessment Report.', _: 'Assessor report being finalised.' },
  'EC Review': { committee: 'Review deficiency list + risk score and record a decision.', _: 'EC decision pending.' },
  Deficiency: { applicant: 'Submit per-line compliance responses before the deadline.', compliance_officer: 'Validate compliance and trigger re-verification.', _: 'Awaiting applicant compliance.' },
  'Government Decision': { govt: 'Issue the LOI, reject, or record an adverse order.', _: 'Government decision pending.' },
  'Letter of Intent': { applicant: 'Accept conditions and furnish the bank guarantee.', _: 'Awaiting LOI acceptance + bank guarantee.' },
  'Letter of Permission': { govt: 'Issue / finalise the Letter of Permission.', _: 'Letter of Permission issued.' },
  Approved: { _: 'Approved — no further action.' },
  Rejected: { _: 'Application rejected (terminal).' },
  Withdrawn: { _: 'Recognition withdrawn (terminal adverse).' },
  Stopped: { _: 'Admissions stopped (terminal adverse).' },
};
const DEMO_PROGRESS = ['Draft', 'Submitted', 'Under Scrutiny', 'Inspection Scheduled', 'AI Inspection', 'AI + Observer', 'Assessor Review', 'EC Review', 'Government Decision', 'Letter of Intent', 'Letter of Permission', 'Approved'];
function demoGuidance(role, app) {
  const g = DEMO_GUIDE[app.status] || {};
  const idx = DEMO_PROGRESS.indexOf(app.status);
  return {
    applicationId: app._id,
    applicationNo: app.applicationNo,
    currentState: app.status,
    workflowType: app.workflowKey,
    nextAction: g[role] || g._ || 'No action required.',
    pendingDocuments: (app.deficiencies || []).filter((d) => ['Open', 'Outstanding'].includes(d.status)).map((d) => ({ description: d.description, severity: d.severity })),
    deadline: null,
    notificationMessage: g[role] || g._ || '',
    progressSteps: DEMO_PROGRESS.map((s, i) => ({ state: s, done: idx >= 0 && i < idx, current: s === app.status })),
  };
}

function scopedApplications(user) {
  if (!user) return [];
  if (user.role === 'applicant') return APPLICATIONS.filter((a) => a.applicantUserId === user._id);
  if (user.role === 'college') return APPLICATIONS.filter((a) => a.collegeId?._id === user.collegeId || a.applicantUserId === user._id);
  return APPLICATIONS; // staff roles see the national queue
}

// Attach the server-style action envelope so the UI renders buttons ONLY from
// allowedActions (mirrors backend serializers.withEnvelope · brief §3/§8).
function withActions(user, app) {
  if (!app) return app;
  return {
    ...app,
    viewerRole: user?.role,
    allowedActions: computeAllowedActions(user, app),
    visibleSections: visibleSectionsFor(user?.role),
  };
}
function scopedInspections(user) {
  if (!user) return [];
  if (user.role === 'applicant') {
    const myApps = new Set(scopedApplications(user).map((a) => a._id));
    return INSPECTIONS.filter((s) => myApps.has(s.applicationId?._id));
  }
  if (user.role === 'college') return INSPECTIONS.filter((s) => s.collegeId?._id === user.collegeId);
  if (user.role === 'observer') return INSPECTIONS.filter((s) => (s.observerIds || []).includes(user._id) || s.allocatedObserverId?._id === user._id);
  return INSPECTIONS;
}

// ── Geo-compliance (mirrors backend geo-compliance.service.js) ──────────────
const GEO_RULE_DEMO = { baseKm: 10, relaxedKm: 30, windingFactor: 1.3 };
function haversineKmDemo(a, b) {
  if (!a || !b || a.lat == null || a.lng == null || b.lat == null || b.lng == null) return null;
  const toRad = (d) => (d * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b.lat - a.lat), dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
function computeGeoComplianceDemo(att = {}) {
  let km = null, source = null;
  if (att.roadDistanceKm != null && att.roadDistanceKm !== '') { km = Number(att.roadDistanceKm); source = att.distanceSource || 'Manual'; }
  else {
    const straight = haversineKmDemo(att.dentalCollege, att.medical);
    if (straight != null) { km = Math.round(straight * GEO_RULE_DEMO.windingFactor * 10) / 10; source = 'Estimated (no API key)'; }
  }
  const ownsCampus = !!att.ownCampus100BedHospital && Number(att.hospitalBeds || 0) >= 100;
  let compliance;
  if (km == null) compliance = { status: 'Pending Proof', rule: 'Distance not measured', reason: 'Road distance not measured — add coordinates or upload proof.', limitKm: 10 };
  else if (km <= GEO_RULE_DEMO.baseKm) compliance = { status: 'Passed', rule: '≤ 10 km', reason: `Medical college ${km} km by road — within the 10 km limit.`, limitKm: 10 };
  else if (km <= GEO_RULE_DEMO.relaxedKm && ownsCampus) compliance = { status: 'Relaxed', rule: '≤ 30 km + campus 100-bed hospital', reason: `Medical college ${km} km by road — within the 30 km relaxation (owns a ${att.hospitalBeds}-bed campus hospital).`, limitKm: 30 };
  else compliance = { status: 'Failed', rule: km > 30 ? '> 30 km' : '> 10 km, no campus hospital', reason: `Medical college ${km} km by road — exceeds the ${ownsCampus ? '30 km relaxed' : '10 km'} limit.`, limitKm: ownsCampus ? 30 : 10 };
  compliance.evaluatedAt = new Date().toISOString();
  return { roadDistanceKm: km, distanceSource: source, compliance, googleMapsConfigured: !!(import.meta.env.VITE_GOOGLE_MAPS_API_KEY) };
}
// Demo AI pre-review: derive a verdict from the app's known signals.
function computeAiReviewDemo(app) {
  const intake = app.proposedIntake || app.intakeRequested || 100;
  const findings = [];
  const f = (key, label, ok, detail, critical = false) => findings.push({ key, label, ok, severity: ok ? 'ok' : (critical ? 'critical' : 'major'), detail });
  const docsOk = (app.documents || []).length > 0 && (app.documents || []).every((d) => d.status !== 'Rejected');
  f('documents', 'Mandatory documents uploaded', docsOk, docsOk ? `${(app.documents || []).length} document(s) on file.` : 'No verifiable documents uploaded yet.', true);
  const att = app.medicalAttachment;
  const geo = att ? computeGeoComplianceDemo(att) : null;
  const geoOk = geo && ['Passed', 'Relaxed'].includes(geo.compliance.status);
  f('medical-attachment', 'Medical college / hospital attachment proof', !!(att?.medical?.name && att?.mouSigned), att?.medical?.name ? `Attached to ${att.medical.name}.` : 'No medical attachment recorded.', true);
  f('geo-distance', 'Hospital road-distance compliance (Reg 6(2)(h))', !!geoOk, geo ? `${geo.roadDistanceKm != null ? geo.roadDistanceKm + ' km — ' : ''}${geo.compliance.reason}` : 'Distance not provided.', true);
  const gateOk = app.gate ? app.gate.ok : true;
  f('eligibility', 'Eligibility gate', gateOk, gateOk ? 'No statutory blockers.' : (app.gate?.reasons?.[0] || 'Gate failing.'), true);
  const defOk = !(app.deficiencies || []).some((d) => d.status === 'Open' && d.severity === 'critical');
  f('deficiencies', 'No open critical deficiencies', defOk, defOk ? 'No open critical deficiencies.' : 'Open critical deficiency present.', false);
  f('proforma', `Statutory proforma (${intake} seats)`, true, `Requirements set for ${intake} seats.`, false);
  let weight = 0, got = 0;
  for (const x of findings) { const w = x.severity === 'critical' ? 2 : 1; weight += w; if (x.ok) got += w; }
  const score = weight ? Math.round((got / weight) * 100) : 0;
  const criticalFail = findings.some((x) => !x.ok && x.severity === 'critical');
  return { status: !criticalFail && score >= 75 ? 'Passed' : 'Deficient', score, findings, model: 'rule-based-prescreen-v1 (demo)', reviewedAt: new Date().toISOString() };
}

// Demo submission readiness — MUST mirror the real backend contract
// ({ ready, errors:[{field,...}] }) so the DraftCompletion UI + submit gating
// behave identically in demo mode. Gates: fee → documents → medical distance
// (workflows that need it) → inspection proforma.
const NEEDS_MEDICAL_ATTACHMENT = ['WORKFLOW_1_NEW_COLLEGE_FIRST_PG', 'WORKFLOW_2_INCREASE_BDS_MDS_SEATS', 'WORKFLOW_5_PRE_PG_INSPECTION', 'WORKFLOW_4_RECOGNITION_BDS_MDS'];
function demoReadiness(app) {
  const errors = [];
  if (app.fee?.status !== 'Paid') {
    errors.push({ field: 'fee.status', message: 'Application fee must be recorded as Paid before submission' });
  }
  // Documents: demo can't track all 39 types, so the gate clears once the demo
  // auto-fill / bulk / any upload has populated documents.
  const docsOk = app._docsComplete || (app.documents || []).length > 0;
  if (!docsOk) {
    errors.push({ field: 'documents', message: 'Mandatory documents are missing', missingDocuments: [{ documentTypeId: 'demo', name: 'Upload documents (or use Auto-fill all (demo))' }] });
  }
  if (NEEDS_MEDICAL_ATTACHMENT.includes(app.workflowKey)) {
    const status = app.medicalAttachment?.compliance?.status;
    if (status !== 'Passed' && status !== 'Relaxed') {
      errors.push({ field: 'medicalAttachment', message: 'Medical college / hospital distance (Reg 6(2)(h)) must be measured and compliant before submission.', complianceStatus: status || 'Pending Proof' });
    }
  }
  const pf = PROFORMAS[app._id] || PROFORMAS[app.applicationNo] || Object.values(PROFORMAS).find((p) => p.applicationId === app._id);
  if (!pf || !['Submitted', 'Verified'].includes(pf.status)) {
    errors.push({ field: 'proforma', message: pf ? 'The inspection proforma is still in Draft — submit it before submitting the application.' : 'The inspection proforma has not been started — fill and submit it before submitting the application.', proformaStatus: pf?.status || 'Not started' });
  }
  return { ready: errors.length === 0, errors };
}

// ── Router ──────────────────────────────────────────────────────────
const json = (x) => JSON.parse(JSON.stringify(x)); // defensive copies
const notFound = (what) => { const e = new Error(`${what} not found (demo mode)`); e.status = 404; throw e; };
const badReq = (msg) => { const e = new Error(msg); e.status = 422; throw e; };

// ── Inspection team assignments (Inspection Scheduled → AI Inspection) ──
// In-memory store keyed by applicationId, mirroring the backend
// InspectionAssignment model + gateStatus() (inspection.controller.js).
const TEAM_ASSIGNMENTS = {};
const rndHex = (n) => Array.from({ length: n }, () => Math.floor(Math.random() * 16).toString(16)).join('').toUpperCase();
function demoGateStatus(a) {
  const teamComplete = (a.assessors?.length || 0) >= 2 && !!a.observer;
  const coiClear =
    (a.coiDeclarations?.length || 0) >= (a.assessors?.length || 0) + (a.observer ? 1 : 0) &&
    (a.coiDeclarations || []).every((c) => c.declared && !c.hasConflict);
  const scheduled = (a.schedule?.length || 0) >= 1;
  return {
    teamComplete,
    coiClear,
    scheduled,
    caseOfficerApproved: !!a.caseOfficerApproved,
    ready: teamComplete && coiClear && scheduled && !!a.caseOfficerApproved,
  };
}
// Statuses from which a team may be assigned (all map to Inspection Scheduled).
const SCHEDULABLE_FOR_TEAM = ['Inspection Scheduled', 'Under Scrutiny', 'Deficiency Raised', 'Deficiency', 'Virtual Observer Assigned'];

/**
 * Resolve an API call against the in-memory demo backend.
 * Mirrors apiFetch's contract: returns the `data` payload or throws.
 */
export function resolveDemo(path, options = {}, token = null) {
  const method = (options.method || 'GET').toUpperCase();
  const [rawPath, queryString] = path.split('?');
  const parts = rawPath.split('/').filter(Boolean);
  const q = Object.fromEntries(new URLSearchParams(queryString || ''));
  let body = {};
  if (options.body && !(options.body instanceof FormData)) {
    try { body = JSON.parse(options.body); } catch { body = {}; }
  }
  const user = userFromToken(token);

  // ── auth ──
  if (parts[0] === 'auth') {
    if (parts[1] === 'login' && method === 'POST') {
      const account = Object.values(DEMO_USERS).find((u) => u.email === body.email && u.password === body.password);
      if (!account) { const e = new Error('Invalid demo credentials. Use the preset accounts (e.g. college@dciportal.gov.in / college123).'); e.status = 401; throw e; }
      return json({ user: sanitizeUser(account), token: tokenFor(account), demo: true });
    }
    if (parts[1] === 'register' && method === 'POST') {
      const role = body.role || 'applicant';
      const u = { _id: `u-reg-${Date.now()}`, name: body.name || 'Demo User', email: body.email, role, ...(role === 'college' ? { collegeId: 'dc-005' } : {}) };
      return json({ user: u, token: `${DEMO_TOKEN_PREFIX}${role}`, demo: true });
    }
    if (parts[1] === 'me') {
      if (!user) { const e = new Error('Demo session expired'); e.status = 401; throw e; }
      return json({ user });
    }
  }

  // ── colleges ──
  if (parts[0] === 'colleges') {
    if (parts.length === 1) {
      let items = COLLEGES.map((c) => ({ ...c, _id: c.id }));
      if (q.search) items = items.filter((c) => `${c.name} ${c.city} ${c.state}`.toLowerCase().includes(q.search.toLowerCase()));
      const counts = { All: items.length };
      ['Recognised', 'Permitted', 'Under Inspection'].forEach((s) => { counts[s] = items.filter((c) => c.status === s).length; });
      if (q.status && q.status !== 'All') items = items.filter((c) => c.status === q.status);
      return json({ items, counts });
    }
    const c = COLLEGES.find((x) => x.id === parts[1]) || notFound('College');
    return json({ ...c, _id: c.id, history: COLLEGE_HISTORY[c.id] || null });
  }

  // ── workflows ──
  if (parts[0] === 'workflows') {
    if (parts.length === 1) return json(WORKFLOWS);
    return json(WORKFLOWS.find((w) => w.key === parts[1]) || notFound('Workflow'));
  }

  // ── applications ──
  if (parts[0] === 'applications') {
    if (parts.length === 1 && method === 'GET') {
      let items = scopedApplications(user);
      if (q.status) items = items.filter((a) => a.status === q.status);
      if (q.workflow) items = items.filter((a) => a.workflowKey === q.workflow);
      return json(items.map((a) => withActions(user, a)));
    }
    if (parts.length === 1 && method === 'POST') {
      // Resolve the institution: an existing college, a freshly proposed one,
      // or (college role) the user's own college by default.
      let college = body.collegeId ? collegeRef(body.collegeId) : null;
      if (!college && body.proposedCollegeName) {
        const cityState = [body.city, body.state].filter(Boolean).join(', ');
        college = {
          _id: `dc-new-${Date.now()}`, id: `dc-new-${Date.now()}`,
          name: `${body.proposedCollegeName} (Proposed)${body.city ? `, ${body.city}` : ''}`,
          city: body.city || '', state: body.state || '', intake: 0, status: 'Proposed',
          location: cityState,
        };
      }
      if (!college && user?.collegeId) college = collegeRef(user.collegeId);
      if (!college) college = PROPOSED.sunrise;

      const FEES = { WORKFLOW_1_NEW_COLLEGE_FIRST_PG: 600000, WORKFLOW_2_INCREASE_BDS_MDS_SEATS: 300000, WORKFLOW_5_PRE_PG_INSPECTION: 300000, WORKFLOW_3_RENEWAL_BDS_MDS: 100000, WORKFLOW_4_RECOGNITION_BDS_MDS: 200000, WORKFLOW_6_PERIODIC_INSPECTION: 100000, WORKFLOW_7_COMPLIANCE_VERIFICATION: 0 };
      const workflowKey = toCanonicalWorkflow(body.workflowKey || 'WORKFLOW_1_NEW_COLLEGE_FIRST_PG');
      const feeAmount = body.feeExempt ? 0 : (FEES[workflowKey] ?? 300000);

      // WF7 cannot be created manually (system-only).
      if (workflowKey === 'WORKFLOW_7_COMPLIANCE_VERIFICATION') {
        const e = new Error('Compliance Verification (Workflow 7) is created by the system from a deficiency case — it cannot be started manually.');
        e.status = 403; throw e;
      }
      // Statutory eligibility gates evaluated at draft creation.
      let gate;
      if (workflowKey === 'WORKFLOW_2_INCREASE_BDS_MDS_SEATS' && college.status && !['Recognised'].includes(college.status)) {
        gate = {
          ok: false,
          reasons: [`Reg 19(a): the BDS course must be RECOGNISED for the existing intake — ${college.name} is currently "${college.status}".`],
          rule: 'Reg. 19 qualifying criteria',
        };
      }
      if (workflowKey === 'WORKFLOW_1_NEW_COLLEGE_FIRST_PG') {
        gate = { ok: true, reasons: ['Eligible body under Reg 6(1)', 'No students admitted', 'Form 1 scheme to be completed within the statutory window'] };
      }

      const app = {
        _id: `app-new-${Date.now()}`, applicationNo: `DCI-2026-D${String(APPLICATIONS.length + 1).padStart(3, '0')}`,
        applicantUserId: user?._id || 'u-applicant', collegeId: college,
        workflowKey, purpose: body.purpose || 'New application',
        intakeRequested: body.intakeRequested || body.proposedIntake || 100, currentIntake: body.currentIntake || 0,
        proposedIntake: body.proposedIntake || 100, academicYear: body.academicYear || '2027-2028',
        status: 'Draft', fee: { amount: feeAmount, status: body.feeExempt ? 'Paid' : 'Pending', ...(body.feeExempt ? { paymentMode: 'Exempt (Govt college)', paidAt: new Date().toISOString() } : {}) },
        ...(gate ? { gate } : {}),
        sla: { kind: 'window-opens', label: 'Form window 15 Jun – 7 Jul 2026', dueAt: D('2026-07-07') },
        createdAt: new Date().toISOString(), deficiencies: [], documents: [],
      };
      APPLICATIONS.unshift(app);
      return json(app);
    }
    const app = APPLICATIONS.find((a) => a._id === parts[1] || a.applicationNo === parts[1]) || notFound('Application');
    if (parts.length === 2 && method === 'GET') return json(withActions(user, app));
    if (parts.length === 2 && method === 'PATCH') { Object.assign(app, body); return json(withActions(user, app)); }
    const action = parts[2];
    if (action === 'readiness') {
      return json(demoReadiness(app));
    }
    if (action === 'fee-quote') {
      return json({ applicationFeeINR: app.fee?.amount || 300000, bankGuaranteeLakh: 100, exempt: false, source: 'demo' });
    }
    if (action === 'sla') {
      return json({ status: app.status, tracked: false });
    }
    if (action === 'payment' && method === 'POST') { app.fee = { ...app.fee, ...body, status: 'Paid', paidAt: new Date().toISOString() }; return json(app); }
    if (action === 'submit' && method === 'POST') {
      if (app.gate && !app.gate.ok) { const e = new Error(`Eligibility gate failed — ${app.gate.reasons[0]}`); e.status = 422; throw e; }
      const rd = demoReadiness(app);
      if (!rd.ready) {
        const e = new Error('Application is incomplete and cannot be submitted');
        e.status = 422;
        e.payload = { success: false, message: e.message, errors: rd.errors };
        throw e;
      }
      // Pipeline reacts to submission: auto-forward into the scrutiny queue.
      app.submittedAt = new Date().toISOString();
      app.status = 'Under Scrutiny';
      return json(app);
    }
    if (action === 'status' && method === 'PATCH') { app.status = body.status || app.status; return json(app); }
    if (action === 'deficiencies' && method === 'POST') {
      app.deficiencies = app.deficiencies || [];
      app.deficiencies.push({ _id: `def-${Date.now()}`, code: body.code, clause: body.clause, description: body.description, status: 'Open', severity: body.severity || 'major', raisedAt: new Date().toISOString() });
      app.status = 'Deficiency';
      return json(app);
    }
    if (action === 'compliance' && method === 'POST') {
      (app.deficiencies || []).forEach((d) => { if (d.status === 'Open') d.status = 'Responded'; });
      app.status = 'Deficiency'; // stays in Deficiency until the compliance officer validates
      return json(app);
    }
    if (action === 'committee-review' && method === 'POST') {
      app.decision = { recommendation: body.recommendation, remarks: body.remarks, decidedAt: new Date().toISOString() };
      // Approve-class → Government Decision; ask-compliance → Deficiency; refuse → Government Decision.
      app.status = body.recommendation === 'Deficient' ? 'Deficiency' : 'Government Decision';
      return json(app);
    }
    // ── AI completeness screen (not a workflow state) ──
    if (action === 'ai-review' && method === 'POST') {
      app.aiReview = computeAiReviewDemo(app);
      return json({ aiReview: app.aiReview, status: app.status });
    }
    // ── Medical attachment + geo-compliance (Task 2) ──
    if (action === 'medical-attachment' && (method === 'PUT' || method === 'POST')) {
      const prev = app.medicalAttachment || {};
      const att = {
        dentalCollege: body.dentalCollege || prev.dentalCollege || {},
        medical: body.medical || prev.medical || {},
        roadDistanceKm: body.roadDistanceKm != null ? Number(body.roadDistanceKm) : prev.roadDistanceKm,
        distanceSource: body.distanceSource || prev.distanceSource || null,
        proofUrl: body.proofUrl ?? prev.proofUrl,
        mouSigned: body.mouSigned ?? prev.mouSigned ?? false,
        mouValidTill: body.mouValidTill ?? prev.mouValidTill,
        hospitalBeds: body.hospitalBeds != null ? Number(body.hospitalBeds) : prev.hospitalBeds,
        ownCampus100BedHospital: body.ownCampus100BedHospital ?? prev.ownCampus100BedHospital ?? false,
      };
      const geo = computeGeoComplianceDemo(att);
      att.roadDistanceKm = geo.roadDistanceKm ?? att.roadDistanceKm;
      att.distanceSource = geo.distanceSource ?? att.distanceSource;
      att.compliance = geo.compliance;
      app.medicalAttachment = att;
      return json({ medicalAttachment: att, googleMapsConfigured: geo.googleMapsConfigured });
    }
    if (action === 'geo-compliance' && method === 'GET') {
      return json(computeGeoComplianceDemo(app.medicalAttachment || {}));
    }
    if (action === 'loi' && method === 'POST') {
      // Validate the performance bank guarantee against the required amount +
      // validity, mirroring the backend (bankGuarantee.service.js · doc 03 §2.10).
      const required = requiredBankGuaranteeLakh(app);
      const furnished = Number(body.bankGuaranteeLakh) || 0;
      if (required > 0 && furnished < required) {
        const e = new Error(`The performance bank guarantee must be at least ₹${required} Lakh for this workflow; ₹${furnished} Lakh was provided.`);
        e.status = 422;
        throw e;
      }
      if (body.bankGuaranteeValidTill && new Date(body.bankGuaranteeValidTill) <= new Date()) {
        const e = new Error('The bank-guarantee validity date must be in the future.');
        e.status = 422;
        throw e;
      }
      app.loi = {
        issuedAt: new Date().toISOString(),
        remarks: body.remarks || 'LOI issued.',
        requiredBankGuaranteeLakh: required,
        bankGuaranteeLakh: furnished || undefined,
        bankGuaranteeRef: body.bankGuaranteeRef || undefined,
        bankGuaranteeValidTill: body.bankGuaranteeValidTill || undefined,
      };
      app.status = 'Letter of Intent';
      return json(app);
    }
    if (action === 'permission' && method === 'POST') {
      app.permission = { issuedAt: new Date().toISOString(), validTill: D('2027-05-31'), remarks: body.remarks || 'Letter of Permission granted (valid 1 year).' };
      app.status = 'Letter of Permission';
      return json(app);
    }
    if (action === 'documents') {
      if (method === 'GET') return json(app.documents || []);
      // Sub-actions: /documents/bulk and /documents/demo-fill clear the gate.
      if (parts[3] === 'demo-fill') {
        app._docsComplete = true;
        const created = 39;
        app.documents = Array.from({ length: created }, (_, i) => ({ _id: `doc-demo-${i}`, documentTypeId: { name: `Demo document ${i + 1}` }, familyId: { family: 'Demo' }, originalName: `demo_${i + 1}.pdf`, status: 'Uploaded', fileUrl: '#' }));
        return json({ created, alreadyPresent: 0, total: created });
      }
      if (parts[3] === 'bulk') {
        app._docsComplete = true;
        app.documents = [...(app.documents || []), { _id: `doc-${Date.now()}`, documentTypeId: { name: 'Bulk upload' }, familyId: { family: 'Demo' }, originalName: 'bulk.pdf', status: 'Uploaded', fileUrl: '#' }];
        return json({ uploaded: [{ file: 'bulk.pdf' }], errors: [], uploadedCount: 1, failedCount: 0 });
      }
      const doc = { _id: `doc-${Date.now()}`, documentTypeId: { name: 'Uploaded document' }, familyId: { family: 'General' }, originalName: 'upload.pdf', status: 'Uploaded', fileUrl: '#' };
      app.documents = [...(app.documents || []), doc];
      app._docsComplete = true;
      return json(doc);
    }
  }

  // ── EC (Executive Committee) decision ──
  if (parts[0] === 'ec') {
    const app = APPLICATIONS.find((a) => a._id === parts[1] || a.applicationNo === parts[1]) || notFound('Application');
    if (parts[2] === 'decision' && method === 'POST') {
      const REC = {
        APPROVE: 'Recommended',
        APPROVE_ON_UNDERTAKING: 'Conditional',
        ASK_COMPLIANCE: 'Deficient',
        NOT_GRANTED_TILL_DEFICIENCIES_RECTIFIED: 'Deficient',
        PARTIAL_APPROVAL_OR_RESTRAIN_CAPACITY: 'Conditional',
        REFUSE: 'Rejected',
        WITHDRAW_OR_STOP_ADMISSION: 'Rejected',
      };
      const recommendation = REC[body.decision] || 'Recommended';
      app.decision = {
        outcome: body.decision,
        recommendation,
        rationale: body.rationale,
        remarks: body.rationale,
        restrainedToSeats: body.restrainedToSeats,
        decidedAt: new Date().toISOString(),
      };
      // Ask-compliance / not-granted → Deficiency; everything else → Government Decision.
      app.status = recommendation === 'Deficient' ? 'Deficiency' : 'Government Decision';
      return json(withActions(user, app));
    }
    if (parts[2] === 'review' && method === 'GET') return json(withActions(user, app));
    notFound('EC route');
  }

  // ── Government decision (LoI / LoP / reject / adverse) ──
  if (parts[0] === 'government') {
    const app = APPLICATIONS.find((a) => a._id === parts[1] || a.applicationNo === parts[1]) || notFound('Application');
    if (parts[2] === 'decision' && method === 'POST') {
      if (body.decision === 'ISSUE_LOI') {
        app.loi = {
          issuedAt: new Date().toISOString(),
          remarks: body.remarks || 'Letter of Intent issued.',
          bankGuaranteeLakh: body.bankGuaranteeLakh,
          requiredBankGuaranteeLakh: body.bankGuaranteeLakh,
        };
        app.status = 'Letter of Intent';
      } else if (body.decision === 'REJECT') {
        app.status = 'Rejected';
      } else if (body.decision === 'WITHDRAW') {
        app.status = 'Withdrawn';
      } else if (body.decision === 'STOP_ADMISSIONS') {
        app.status = 'Stopped';
      }
      app.decision = { ...(app.decision || {}), govtOutcome: body.decision, govtRemarks: body.remarks, decidedAt: new Date().toISOString() };
      return json(withActions(user, app));
    }
    if (parts[2] === 'loi' && method === 'POST') {
      app.loi = {
        ...(app.loi || {}),
        accepted: true,
        acceptedAt: new Date().toISOString(),
        bankGuaranteeLakh: body.bankGuaranteeLakh,
        bankGuaranteeRef: body.bankGuaranteeRef,
        bankGuaranteeValidTill: body.bankGuaranteeValidTill,
        bankGuaranteeVerified: true,
      };
      return json(withActions(user, app));
    }
    if (parts[2] === 'lop' && method === 'POST') {
      app.permission = {
        issuedAt: new Date().toISOString(),
        validTill: body.validTill,
        remarks: body.remarks || 'Letter of Permission issued.',
        grantedSeats: body.grantedSeats || app.decision?.restrainedToSeats || app.proposedIntake || app.intakeRequested,
        verificationId: `LOP-${Date.now().toString(16).toUpperCase()}`,
      };
      app.status = 'Approved';
      return json(withActions(user, app));
    }
    notFound('Government route');
  }

  // ── inspections ──
  if (parts[0] === 'inspections') {
    if (parts.length === 1 && method === 'GET') return json(scopedInspections(user));
    if (parts.length === 1 && method === 'POST') {
      const app = APPLICATIONS.find((a) => a._id === body.applicationId);
      const s = {
        _id: `ins-new-${Date.now()}`, inspectionNo: `INS-2026-${String(INSPECTIONS.length + 210)}`,
        applicationId: app ? { _id: app._id, applicationNo: app.applicationNo, status: app.status } : null,
        collegeId: app?.collegeId || null, workflowKey: app?.workflowKey || 'WORKFLOW_3_RENEWAL_BDS_MDS', purpose: body.purpose || 'Field inspection',
        mode: body.mode || 'SelfWalkthrough', status: 'Scheduled', scheduledAt: body.scheduledAt || new Date().toISOString(),
        conductedBy: user?._id, assessorId: 'u-assessor', observerIds: ['u-observer'], allocatedObserverId: obsRef,
        createdAt: new Date().toISOString(),
      };
      INSPECTIONS.unshift(s);
      return json(s);
    }
    if (parts[1] === 'allocate' && method === 'POST') {
      const app = APPLICATIONS.find((a) => a._id === body.applicationId) || notFound('Application');
      const s = {
        _id: `ins-new-${Date.now()}`, inspectionNo: `INS-2026-${String(INSPECTIONS.length + 210)}`,
        applicationId: { _id: app._id, applicationNo: app.applicationNo, status: app.status },
        collegeId: app.collegeId, workflowKey: app.workflowKey, purpose: `${app.purpose} — AI self-walkthrough`,
        mode: 'SelfWalkthrough', status: 'AwaitingWalkthrough', blind: true,
        window: { start: body.windowStart || new Date().toISOString(), end: body.windowEnd || D('2026-06-30') },
        scheduledAt: body.windowStart || new Date().toISOString(),
        conductedBy: 'u-inspector', assessorId: 'u-assessor', observerIds: ['u-observer'], allocatedObserverId: obsRef,
        createdAt: new Date().toISOString(),
      };
      INSPECTIONS.unshift(s);
      app.status = 'Inspection Scheduled';
      return json(s);
    }
    // Team assignment + COI + schedule (parts[1] is an APPLICATION id here).
    if (parts[2] === 'assign-team' && method === 'POST') {
      const app = APPLICATIONS.find((a) => a._id === parts[1] || a.applicationNo === parts[1]) || notFound('Application');
      if (!SCHEDULABLE_FOR_TEAM.includes(app.status)) badReq('Team can only be assigned while the application is in Inspection Scheduled.');
      const assessors = Array.from(new Set((body.assessorIds || []).map(String)));
      if (assessors.length < 2) badReq('At least 2 distinct assessors must be assigned.');
      if (!body.observerId) badReq('An observer must be assigned.');
      const team = [...assessors, String(body.observerId)];
      const coiByUser = Object.fromEntries((body.coi || []).map((c) => [String(c.userId), c]));
      const coiDeclarations = team.map((uid) => {
        const declared = coiByUser[uid];
        return {
          userId: uid,
          role: assessors.includes(uid) ? 'assessor' : 'observer',
          declared: true,
          hasConflict: !!declared?.hasConflict,
          conflictReason: declared?.conflictReason || undefined,
        };
      });
      if (coiDeclarations.some((c) => c.hasConflict)) {
        badReq('A conflict of interest was declared/detected for an assigned member — reassign the team.');
      }
      const scheduleDays = Array.isArray(body.schedule)
        ? body.schedule.filter((d) => d?.date).map((d) => ({ date: d.date, scope: d.scope || 'Full inspection' }))
        : [];
      const approved = !!body.approveSchedule;
      const prev = TEAM_ASSIGNMENTS[app._id] || {};
      const assignment = {
        applicationId: app._id,
        assessors,
        observer: String(body.observerId),
        schedule: scheduleDays,
        coiDeclarations,
        caseOfficerApproved: approved,
        reverification: !!(app.complianceRound > 0),
        visitCredentials: approved ? (prev.visitCredentials || `VISIT-${rndHex(10)}`) : prev.visitCredentials,
      };
      TEAM_ASSIGNMENTS[app._id] = assignment;
      app.status = 'Inspection Scheduled'; // constituting the team schedules the inspection
      return json({ assignment, gates: demoGateStatus(assignment), visitCredentials: assignment.visitCredentials });
    }
    if (parts[2] === 'assignment' && method === 'GET') {
      const a = TEAM_ASSIGNMENTS[parts[1]];
      if (!a) notFound('Inspection assignment');
      return json({ assignment: a, gates: demoGateStatus(a) });
    }

    const s = INSPECTIONS.find((x) => x._id === parts[1] || x.inspectionNo === parts[1]) || notFound('Inspection');
    if (parts.length === 2 && method === 'GET') return json(s);
    const action = parts[2];
    if (action === 'start') { s.status = 'Started'; s.startedAt = new Date().toISOString(); if (body.mode) s.mode = body.mode; return json(s); }
    if (action === 'events') { return json({ buffered: Array.isArray(body.events) ? body.events.length : 0 }); }
    if (action === 'counts') { s.summaryCounts = body.summaryCounts || body || s.summaryCounts; return json(s); }
    if (action === 'video') { s.video = { fileUrl: '', durationSec: 180, uploadedAt: new Date().toISOString() }; s.status = 'WalkthroughDone'; s.endedAt = new Date().toISOString(); return json(s); }
    if (action === 'evidence') { return json({ stored: true }); }
    if (action === 'complete') {
      s.status = 'Completed'; s.endedAt = new Date().toISOString();
      const c = s.summaryCounts || {};
      const chairs = c.dental_chair ?? 0; const beds = c.hospital_bed ?? 0;
      s.score = Math.max(10, Math.min(98, Math.round((Math.min(chairs / 100, 1) * 0.5 + Math.min(beds / 100, 1) * 0.3 + 0.2) * 100)));
      s.verdict = s.score >= 80 ? 'Recommended' : s.score >= 55 ? 'Conditional' : 'Deficient';
      return json(s);
    }
    if (action === 'analyze' || action === 'report') {
      s.status = 'AIAnalysed';
      // Build the department-wise equipment checklist (VIII–IX) the report is graded on.
      if (!s.equipmentReview) {
        const det = s.summaryCounts?.dental_chair;
        s.equipmentReview = buildEquipReview({ generatedAt: new Date().toISOString(), detected: det != null ? { dental_chair: det } : {} });
      }
      s.score = s.score ?? s.equipmentReview.score; s.verdict = s.verdict ?? s.equipmentReview.verdict;
      s.aiReport = s.aiReport || {
        recommendation: s.verdict,
        summary: `AI verification of the Major-Equipment proforma (VIII–IX, Annexure II) computed ${s.score}% compliance for ${s.collegeId?.name || 'the institution'}.`,
        narrative: `Template narrative generated in demo mode for ${s.inspectionNo}.`,
        defects: (s.equipmentReview.deficiencies || []).slice(0, 6).map((d) => ({ clause: d.clause, text: `${d.label}: required ${d.required}, declared ${d.available}.`, severity: d.critical ? 'critical' : 'major' })),
        model: 'DantaDrishti v2 (demo)', generatedAt: new Date().toISOString(),
      };
      return json(s);
    }
    if (action === 'review') { s.status = body.status || 'Reviewed'; s.reviewedBy = user?._id; s.reviewedAt = new Date().toISOString(); s.reviewRemarks = body.remarks || s.reviewRemarks; return json(s); }
    if (action === 'observer-review') {
      s.observerReview = {
        decision: body.decision, ownVerdict: body.ownVerdict || s.verdict, agreesWithAi: body.agreesWithAi ?? true, remarks: body.remarks,
        sectionSignoffs: Array.isArray(body.sectionSignoffs) ? body.sectionSignoffs : [], signedAt: new Date().toISOString(),
      };
      s.status = body.decision === 'Rejected' ? 'Rejected' : 'Reviewed';
      return json(s);
    }
  }

  // ── proforma ──
  if (parts[0] === 'proforma') {
    if (parts[1] === 'spec') return json(PROFORMA_SPEC);
    if (parts[1] === 'by-application') {
      const appId = parts[2];
      if (!PROFORMAS[appId]) {
        const app = APPLICATIONS.find((a) => a._id === appId) || notFound('Application');
        const intake = app.proposedIntake || 100;
        PROFORMAS[appId] = { _id: `prf-${Date.now()}`, proformaNo: `PRF-2026-${String(Object.keys(PROFORMAS).length + 200)}`, applicationId: appId, status: 'Draft', intake, data: buildProformaData(intake, []) };
        PROFORMAS[appId].compliance = computeProformaCompliance(PROFORMAS[appId].data, intake);
      }
      return json(PROFORMAS[appId]);
    }
    const p = Object.values(PROFORMAS).find((x) => x._id === parts[1]) || notFound('Proforma');
    if (parts[2] === 'section' && method === 'PATCH') {
      p.data[body.sectionKey] = { ...(p.data[body.sectionKey] || {}), ...(body.values || {}) };
      p.compliance = computeProformaCompliance(p.data, p.intake);
      return json(p);
    }
    if (parts[2] === 'demo-fill' && method === 'POST') {
      p.data = buildProformaData(p.intake || 100, []);
      return json(p);
    }
    if (parts[2] === 'submit') { p.status = 'Submitted'; p.submittedAt = new Date().toISOString(); return json(p); }
    if (parts[2] === 'verify') { p.status = 'Verified'; return json(p); }
    if (parts[2] === 'compliance') return json(p.compliance);
    return json(p);
  }

  // ── dashboard workflow guidance ──
  if (parts[0] === 'dashboard' && parts[1] === 'workflow-guidance') {
    const role = user?.role || 'applicant';
    if (q.applicationId) {
      const app = APPLICATIONS.find((a) => a._id === q.applicationId || a.applicationNo === q.applicationId) || notFound('Application');
      return json(demoGuidance(role, app));
    }
    const items = scopedApplications(user).map((a) => demoGuidance(role, a));
    return json({ role, count: items.length, items });
  }

  // ── notifications (derived from the caller's scoped cases) ──
  if (parts[0] === 'notifications') {
    if (parts[1] === 'read') return json({ ok: true });
    const role = user?.role || 'applicant';
    const items = scopedApplications(user).slice(0, 12).map((a, i) => ({
      _id: `ntf-${a._id}-${i}`,
      applicationId: a._id,
      applicationNo: a.applicationNo,
      type: 'status_changed',
      toStatus: a.status,
      message: demoGuidance(role, a).nextAction,
      read: false,
      createdAt: a.submittedAt || a.createdAt || new Date().toISOString(),
    }));
    return json(items);
  }

  // ── admin ──
  if (parts[0] === 'admin') {
    if (parts[1] === 'dashboard') {
      return json({
        colleges: COLLEGES.length, users: ADMIN_USERS.length,
        pendingApplications: APPLICATIONS.filter((a) => !['Approved', 'Rejected', 'Draft'].includes(a.status)).length,
        pendingDocs: 3,
      });
    }
    if (parts[1] === 'users') {
      if (parts.length === 2) return json({ items: ADMIN_USERS, total: ADMIN_USERS.length });
      const u = ADMIN_USERS.find((x) => x._id === parts[2]) || notFound('User');
      if (parts[3] === 'status') { u.isActive = body.isActive ?? !u.isActive; return json(u); }
      return json(u);
    }
    if (parts[1] === 'audit-logs') return json({ items: AUDIT_LOGS, total: AUDIT_LOGS.length });
  }

  // ── reference data ──
  if (parts[0] === 'document-families') return json(DOCUMENT_FAMILIES);
  if (parts[0] === 'eligibility-rules') return json(ELIGIBILITY);
  if (parts[0] === 'guarantee-rules') return json(BANK_GUARANTEES);
  if (parts[0] === 'equipment-requirements') return json(DEPARTMENT_REQUIREMENTS);
  if (parts[0] === 'fee-schedule') return json(FEE_SCHEDULE);
  if (parts[0] === 'regulations') return json([]);
  if (parts[0] === 'home') return json({ kpis: KPIS });

  // Unknown endpoint: succeed quietly for writes, 404 for reads.
  if (method !== 'GET') return json({ ok: true, demo: true });
  return notFound(`Demo route ${method} /${parts.join('/')}`);
}
