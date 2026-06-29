// ──────────────────────────────────────────────────────────────────
// DCI portal — static demo data
// Grounded in the DCI "Establishment of New Dental Colleges Regulations,
// 2006" (and amendments) supplied in /medical. Frontend-only demo data.
// ──────────────────────────────────────────────────────────────────

export const TAGLINES = [
  'AI-assisted dental college approval, made transparent.',
  'भारत में दंत चिकित्सा शिक्षा का एकीकृत डिजिटल द्वार',
  'பல் மருத்துவக் கல்லூரி அங்கீகாரம் — ஒரே இடத்தில்',
  'దంత వైద్య విద్యకు డిజిటల్ వేదిక',
  'ದಂತ ವೈದ್ಯ ಶಿಕ್ಷಣದ ಡಿಜಿಟಲ್ ಸೇತುವೆ',
];

export const TRUST_BAR = [
  'Ministry of Health & Family Welfare',
  'Dental Council of India',
  'Dentists Act, 1948',
  'DPDP Act 2023',
];

// ── Eligibility / qualifying criteria (Reg. 6) ──────────────────────
export const ELIGIBILITY = [
  { clause: '6(1)(a)', text: 'A State Government or Union Territory administration' },
  { clause: '6(1)(b)', text: 'A University' },
  { clause: '6(1)(c)', text: 'An autonomous body promoted by the Central or a State Government' },
  { clause: '6(1)(d)', text: 'A society registered under the Societies Registration Act, 1860' },
  { clause: '6(1)(e)', text: 'A public religious or charitable trust (Trust Act 1882 / Wakf Act 1954)' },
];

// ── Land & build-up requirements (Reg. 6(2)(c)) ─────────────────────
export const LAND_REQUIREMENTS = [
  { intake: '50 admissions', land: '5 acres', y1: '30,000 sq.ft.', y3: '50,000 sq.ft.' },
  { intake: '100 admissions', land: '5 acres', y1: '60,000 sq.ft.', y3: '100,000 sq.ft.' },
];

// ── Phased dental-chair requirement (Reg. 6(2)(k)) ──────────────────
export const DENTAL_CHAIR_PLAN = [
  { year: '1st year', i50: 20, i100: 25 },
  { year: '2nd year', i50: 50, i100: 100 },
  { year: '3rd year', i50: 100, i100: 200 },
  { year: '4th year + Internship', i50: 125, i100: 250 },
];

// ── 4-phase approval journey ────────────────────────────────────────
export const PROCESS_PHASES = [
  {
    n: 1,
    key: 'scheme',
    title: 'Scheme Submission (Form I)',
    clause: 'Reg. 5 & 7',
    window: '1 Aug – 30 Sep',
    desc: 'Eligible applicant submits the scheme in Form I to the Secretary (Health), MoHFW, with a non-refundable fee of ₹3.00 lakh (DD in favour of DCI).',
    items: ['Form I scheme', 'Essentiality Certificate (Form 4)', 'University Affiliation (Form 5)', '₹3.00 lakh application fee'],
  },
  {
    n: 2,
    key: 'scrutiny',
    title: 'Technical Scrutiny by DCI',
    clause: 'Reg. 8',
    window: '+30 days',
    desc: 'Central Government forwards complete applications to the Dental Council of India, which evaluates desirability, prima-facie feasibility and applicant capability.',
    items: ['Document completeness', 'Land & lease title', 'Medical-college attachment (≤10 km, relaxable to 30 km)', 'Bank guarantee verification'],
  },
  {
    n: 3,
    key: 'inspection',
    title: 'AI Video Inspection · DantaDrishti',
    clause: 'Reg. 8(2) & 9',
    window: 'Scheduled visit',
    desc: 'A live, recorded video walkthrough is conducted. The DantaDrishti AI agent detects dental chairs, X-ray units, sterilisation equipment, hospital beds and faculty presence against Annexure-II, producing an auto-authenticated inspection report.',
    items: ['Live webcam / drone walkthrough', 'Auto equipment detection', 'Dental-chair count (min. 10)', '100-bed hospital verification'],
  },
  {
    n: 4,
    key: 'permission',
    title: 'Recommendation & Letter of Permission',
    clause: 'Reg. 9 & 10',
    window: 'By statutory cap',
    desc: 'DCI sends its recommendation (Annexure V) to the Central Government, which issues a Letter of Intent, then formal Permission on furnishing the performance bank guarantee (₹100–200 lakh).',
    items: ['Annexure V report', 'Letter of Intent', 'Performance Bank Guarantee', 'Letter of Permission (1 yr, renewable)'],
  },
];

// ── Statutory document families (Form I annexures etc.) ─────────────
export const DOCUMENT_FAMILIES = [
  { family: 'Constitution & Eligibility', count: 6, clause: 'Reg. 6(1)', items: ['Trust/Society deed', 'Registration certificate', 'Memorandum of Association', 'Objectives clause (dental education)', 'PAN / 12A / 80G', 'Governing body resolution'] },
  { family: 'Land & Building', count: 7, clause: 'Reg. 6(2)(c)', items: ['Title deed / 30-yr lease', 'Land-use certificate', '5-acre site plan', 'Built-up area certificate', 'Architect plan', 'Occupancy certificate', 'Hostel block plan'] },
  { family: 'Essentiality & Affiliation', count: 4, clause: 'Reg. 6(2)(e)–(f)', items: ['Essentiality Certificate (Form 4)', 'University Affiliation (Form 5)', 'State Govt. NoC', 'Clinical-material availability'] },
  { family: 'Medical College Attachment', count: 3, clause: 'Reg. 6(2)(h)', items: ['Attachment MoU (≤10/30 km)', 'Pre/para-clinical undertaking', '100-bed general hospital proof'] },
  { family: 'Dental Clinic & Equipment', count: 5, clause: 'Annexure II', items: ['≥10 dental chairs proof', 'Equipment inventory', 'Sterilisation units', 'Radiology (IOPA/OPG)', 'Dental laboratory'] },
  { family: 'Faculty & Staff', count: 6, clause: 'Annexure III', items: ['Faculty list & qualifications', 'DCI registration', 'Appointment letters', 'Non-teaching staff', 'Anti-ragging affidavit', 'Bond declarations'] },
  { family: 'Financial Capability', count: 5, clause: 'Reg. 7 & 10', items: ['₹3 lakh application DD', 'Performance Bank Guarantee', 'Audited statements', 'Fixed deposit proof', 'Phased-funding plan'] },
  { family: 'Hospital & Patient Care', count: 3, clause: 'Annexure I', items: ['100-bed hospital profile', 'OPD/IPD registers', 'Bed-occupancy data'] },
];

// ── Personas (portals) ─────────────────────────────────────────────
export const PERSONAS = [
  { key: 'applicant', name: 'Applicant / Trust', icon: 'Building2', desc: 'File Form I, upload documents, pay fees, track the scheme.', color: '#4F46E5' },
  { key: 'college', name: 'Dental College', icon: 'GraduationCap', desc: 'Manage profile, chairs, faculty, hospital beds & annual returns.', color: '#3B82F6' },
  { key: 'inspector', name: 'AI Inspector', icon: 'ScanEye', desc: 'Run DantaDrishti live video inspections & auto-detect equipment.', color: '#FB7185' },
  { key: 'assessor', name: 'Field Assessor', icon: 'ClipboardCheck', desc: 'On-site verification, observation notes & proforma sign-off.', color: '#FCD34D' },
  { key: 'observer', name: 'Virtual Observer', icon: 'Eye', desc: 'Independent live observation of the recorded walkthrough.', color: '#818CF8' },
  { key: 'dci', name: 'DCI Secretariat', icon: 'Landmark', desc: 'Technical scrutiny, defect memos & Executive Committee notes.', color: '#4338CA' },
  { key: 'committee', name: 'Executive Committee', icon: 'Users', desc: 'Evaluate schemes, deliberate and recommend (Annexure V).', color: '#2563EB' },
  { key: 'govt', name: 'Central Government', icon: 'ShieldCheck', desc: 'Issue Letter of Intent & formal Letter of Permission.', color: '#312E81' },
  { key: 'university', name: 'University', icon: 'BookOpen', desc: 'Grant & validate affiliation (Form 5) for the course duration.', color: '#3730A3' },
  { key: 'admin', name: 'Super Admin', icon: 'Cog', desc: 'Command centre — audit trail, AI ops, SLA & analytics.', color: '#1E1B4B' },
];

// ── AI agents ───────────────────────────────────────────────────────
export const AI_AGENTS = [
  { key: 'drishti', name: 'DantaDrishti', tag: 'Vision', icon: 'ScanEye', desc: 'Live video inspector — detects dental chairs, X-ray units, autoclaves, hospital beds & faculty against Annexure-II.', accent: '#FB7185' },
  { key: 'mitra', name: 'Danta-Mitra', tag: 'Assistant', icon: 'MessageCircle', desc: 'Conversational guide citing the DCI 2006 regulations & amendments clause-by-clause.', accent: '#4F46E5' },
  { key: 'detective', name: 'Document Detective', tag: 'Docs', icon: 'FileSearch', desc: 'OCR + validation of title deeds, Form 4/5, bank guarantees & faculty registrations.', accent: '#3B82F6' },
  { key: 'drafter', name: 'Defect Drafter', tag: 'Drafting', icon: 'PenLine', desc: 'Auto-drafts defect memos with the exact regulation clause that is unmet.', accent: '#FCD34D' },
  { key: 'sentinel', name: 'Anomaly Sentinel', tag: 'Integrity', icon: 'Radar', desc: 'Cross-checks faculty duplicity, ghost chairs and shared-hospital claims across colleges.', accent: '#818CF8' },
  { key: 'counsel', name: 'Reg-Counsel', tag: 'Legal', icon: 'Scale', desc: 'Maps every decision to the Dentists Act 1948 §10A and the 2006 Regulations.', accent: '#3730A3' },
];

// ── Demo colleges ───────────────────────────────────────────────────
export const COLLEGES = [
  { id: 'dc-001', name: 'Bharat Institute of Dental Sciences', city: 'Pune', state: 'Maharashtra', grade: 'A', intake: 100, chairs: 210, beds: 120, established: 2009, status: 'Recognised', programs: ['BDS', 'MDS'] },
  { id: 'dc-002', name: 'Sri Sai College of Dental Surgery', city: 'Hyderabad', state: 'Telangana', grade: 'A', intake: 100, chairs: 198, beds: 110, established: 2006, status: 'Recognised', programs: ['BDS', 'MDS'] },
  { id: 'dc-003', name: 'Maitri Dental College & Hospital', city: 'Indore', state: 'Madhya Pradesh', grade: 'B', intake: 50, chairs: 120, beds: 100, established: 2014, status: 'Permitted', programs: ['BDS'] },
  { id: 'dc-004', name: 'Kaveri Institute of Dental Sciences', city: 'Mysuru', state: 'Karnataka', grade: 'A', intake: 100, chairs: 205, beds: 130, established: 2008, status: 'Recognised', programs: ['BDS', 'MDS'] },
  { id: 'dc-005', name: 'Ganga Dental College', city: 'Varanasi', state: 'Uttar Pradesh', grade: 'B', intake: 50, chairs: 115, beds: 100, established: 2016, status: 'Permitted', programs: ['BDS'] },
  { id: 'dc-006', name: 'Coastal Dental Academy', city: 'Mangaluru', state: 'Karnataka', grade: 'A', intake: 100, chairs: 220, beds: 140, established: 2005, status: 'Recognised', programs: ['BDS', 'MDS'] },
  { id: 'dc-007', name: 'Rajputana Dental Institute', city: 'Jaipur', state: 'Rajasthan', grade: 'C', intake: 50, chairs: 60, beds: 90, established: 2019, status: 'Under Inspection', programs: ['BDS'] },
  { id: 'dc-008', name: 'Tamil Nadu Dental College', city: 'Chennai', state: 'Tamil Nadu', grade: 'A', intake: 100, chairs: 230, beds: 150, established: 2003, status: 'Recognised', programs: ['BDS', 'MDS'] },
  { id: 'dc-009', name: 'Brahmaputra Dental College', city: 'Guwahati', state: 'Assam', grade: 'B', intake: 50, chairs: 110, beds: 100, established: 2017, status: 'Permitted', programs: ['BDS'] },
  { id: 'dc-010', name: 'Nellai Dental College & Hospital', city: 'Tirunelveli', state: 'Tamil Nadu', grade: 'D', intake: 100, chairs: 96, beds: 70, established: 2004, status: 'Under Inspection', programs: ['BDS', 'MDS'] },
];

export const STATE_DISTRIBUTION = [
  { state: 'Karnataka', total: 48, rated: 41, gradeA: 19 },
  { state: 'Maharashtra', total: 44, rated: 36, gradeA: 14 },
  { state: 'Tamil Nadu', total: 39, rated: 33, gradeA: 16 },
  { state: 'Uttar Pradesh', total: 34, rated: 22, gradeA: 7 },
  { state: 'Kerala', total: 31, rated: 28, gradeA: 13 },
  { state: 'Telangana', total: 28, rated: 21, gradeA: 9 },
  { state: 'Gujarat', total: 25, rated: 18, gradeA: 6 },
  { state: 'Madhya Pradesh', total: 22, rated: 14, gradeA: 5 },
  { state: 'Rajasthan', total: 19, rated: 11, gradeA: 4 },
  { state: 'Andhra Pradesh', total: 18, rated: 12, gradeA: 5 },
  { state: 'Punjab', total: 14, rated: 9, gradeA: 3 },
  { state: 'West Bengal', total: 12, rated: 7, gradeA: 2 },
];

export const KPIS = {
  colleges: 313,
  states: 28,
  rated: 232,
  applicationsThisCycle: 47,
  chairsInspected: 18420,
  inspectionsAi: 96,
};

// ──────────────────────────────────────────────────────────────────
// The 7 inspection / approval workflows
// Grounded in "Types of Inspections" (DCI) + the BDS Inspection Proforma
// (one proforma shared across purposes: Starting / Increase / Renewal /
// Recognition / Periodic; Compliance is the follow-up). Every type is an
// inspection — all are wired to DantaDrishti.
// ──────────────────────────────────────────────────────────────────
export const WORKFLOWS = [
  {
    key: 'WORKFLOW_1_NEW_COLLEGE_FIRST_PG',
    n: 1,
    name: 'Establishment of a New Dental College / Starting of PG Course',
    short: 'New College / New PG',
    icon: 'Building2',
    accent: '#4F46E5',
    purpose: 'Starting',
    summary: 'The first inspection in the process — for a brand-new dental college, or when a college starts a PG (MDS) course for the first time.',
    checks: ['Land (≥5 acres) & title', 'Building & built-up area', '100-bed hospital support', 'Teaching faculty & staff', 'Dental & allied equipment', 'Basic clinical facilities'],
    clause: 'Reg. 5–10 · Dentists Act §10A',
    fee: '₹3.00 lakh (non-refundable)',
    sla: 'Window 1 Aug – 30 Sep · 3 inspections incl.',
    chairs: '20 → 125 (50-seat) · 25 → 250 (100-seat), phased',
    stages: [
      { label: 'Scheme submission (Form I)', desc: 'Eligible Trust/Society/University files Form I with Essentiality (Form 4) & Affiliation (Form 5) and ₹3 lakh DD.' },
      { label: 'Technical scrutiny (DCI)', desc: 'Central Govt forwards complete applications; DCI checks completeness, land title & attachments.' },
      { label: 'AI video inspection · DantaDrishti', desc: 'Live walkthrough detects land/building, hospital beds, faculty presence & equipment against Annexure-II.' },
      { label: 'Executive Committee recommendation', desc: 'EC deliberates and records its recommendation in Annexure V.' },
      { label: 'Letter of Intent', desc: 'Central Govt issues LoI subject to conditions/modifications.' },
      { label: 'Performance Bank Guarantee', desc: '₹100 lakh (50) / ₹200 lakh (100) furnished by the applicant.' },
      { label: 'Letter of Permission', desc: 'Formal permission for 1 year, renewable on annual-target verification.' },
    ],
  },
  {
    key: 'WORKFLOW_2_INCREASE_BDS_MDS_SEATS',
    n: 2,
    name: 'Increase of BDS / MDS Seats',
    short: 'Seat Increase',
    icon: 'TrendingUp',
    accent: '#3B82F6',
    purpose: 'Increase',
    summary: 'Conducted when an existing college applies for more seats — to confirm it can support the proposed increase.',
    checks: ['Adequate teaching faculty for higher intake', 'Sufficient clinical material (patients)', 'Space & infrastructure headroom', 'Equipment scaled to new intake', 'Hospital bed adequacy'],
    clause: 'Reg. 6 & 8 · Revised BDS Regs 2007',
    fee: 'Per DCI inspection fee schedule',
    sla: 'Within the application cycle',
    chairs: 'Scales with intake — e.g. 100 → 200 chairs for 50 → 100 seats',
    stages: [
      { label: 'Application for increase', desc: 'College applies for an enhanced intake (BDS or MDS).' },
      { label: 'Scrutiny of existing approvals', desc: 'DCI verifies the current permission/recognition status & past compliance.' },
      { label: 'AI video inspection · DantaDrishti', desc: 'Detects whether chairs, space, faculty & patient load support the higher intake.' },
      { label: 'Executive Committee recommendation', desc: 'EC assesses capacity and recommends the permissible intake.' },
      { label: 'Permission for increased intake', desc: 'Central Govt grants the higher seat capacity if norms are met.' },
    ],
  },
  {
    key: 'WORKFLOW_3_RENEWAL_BDS_MDS',
    n: 3,
    name: 'Renewal of BDS / MDS Courses',
    short: 'Renewal',
    icon: 'RefreshCw',
    accent: '#818CF8',
    purpose: '2nd–5th Renewal',
    summary: 'A regular check before each yearly renewal — to continue an already-approved course/seats without a break.',
    checks: ['College still meets required norms', 'Faculty & staff retained', 'Continued clinical material', 'Equipment maintained & functional'],
    clause: 'Reg. 11',
    fee: 'Per DCI inspection fee schedule',
    sla: 'Apply 6 months before session · EC by 15 Jun · Orders by 15 Jul',
    chairs: 'As per the sanctioned intake',
    stages: [
      { label: 'Renewal application', desc: 'College applies six months prior to expiry of the current academic session (copy to Central Govt).' },
      { label: 'AI video inspection · DantaDrishti', desc: 'Verifies continued compliance with staff, building, equipment & facility norms.' },
      { label: 'Executive Committee recommendation', desc: 'Council records its recommendation by 15 June.' },
      { label: 'Central Government order', desc: 'Final renewal orders issued by 15 July of each year.' },
      { label: 'Renewal granted', desc: 'Next batch admissions permitted for the renewed year.' },
    ],
  },
  {
    key: 'WORKFLOW_4_RECOGNITION_BDS_MDS',
    n: 4,
    name: 'Recognition of BDS / MDS Course',
    short: 'Recognition',
    icon: 'Award',
    accent: '#FCD34D',
    purpose: 'Recognition',
    summary: 'Conducted before granting recognition — to see whether the course (and its first batch) is ready.',
    checks: ['First batch & academic progress', 'Clinical work & case load', 'Teaching standards', 'Full required facilities & equipment'],
    clause: 'Reg. 9 · §16A Dentists Act',
    fee: 'Per DCI inspection fee schedule',
    sla: 'After first batch reaches final year',
    chairs: 'Full requirement — 100 chairs (50-seat) · 200 chairs (100-seat)',
    stages: [
      { label: 'Recognition application', desc: 'College applies once the first batch is ready for final examinations.' },
      { label: 'AI video inspection · DantaDrishti', desc: 'Detects clinical departments, chairs, labs & teaching infrastructure at full strength.' },
      { label: 'Executive Committee recommendation', desc: 'EC reviews readiness and recommends recognition (Annexure V).' },
      { label: 'Recognition granted', desc: 'Final recognition issued once all requirements are fulfilled.' },
    ],
  },
  {
    key: 'WORKFLOW_5_PRE_PG_INSPECTION',
    n: 5,
    name: 'Pre-PG Inspection',
    short: 'Pre-PG',
    icon: 'GraduationCap',
    accent: '#A78BFA',
    purpose: 'Pre-PG',
    summary: 'Done only when a PG (MDS) course is started for the first time — confirms the college is ready for postgraduate teaching.',
    checks: ['Specialty department readiness', 'PG teaching staff (per MDS regs)', 'Clinical & research work', 'PG-specific facilities & equipment'],
    clause: 'Reg. 6(2)(hh) · MDS Regulations',
    fee: 'Per DCI inspection fee schedule',
    sla: 'Before first-time PG opening',
    chairs: 'Departmental PG chairs + ≥5 beds earmarked for OMFS',
    stages: [
      { label: 'PG-start application', desc: 'College applies to open a PG (MDS) specialty for the first time.' },
      { label: 'AI video inspection · DantaDrishti', desc: 'Detects the specialty department, PG operatory chairs, staff & clinical setup.' },
      { label: 'PG-readiness confirmation', desc: 'Inspectors confirm postgraduate teaching capability.' },
      { label: 'Permission to start PG', desc: 'Central Govt permits commencement of the PG course.' },
    ],
  },
  {
    key: 'WORKFLOW_6_PERIODIC_INSPECTION',
    n: 6,
    name: 'Periodic Inspection',
    short: 'Periodic',
    icon: 'CalendarClock',
    accent: '#22C55E',
    purpose: 'Periodic',
    summary: 'A review done every 5 years for recognized dental colleges — keeps recognition status updated.',
    checks: ['College still follows required standards', 'Continued faculty & infrastructure', 'Functional equipment', 'Patient care & clinical material'],
    clause: 'Reg. 11A · §16A',
    fee: 'Per DCI inspection fee schedule',
    sla: 'Every 5 years',
    chairs: 'As per recognized intake',
    stages: [
      { label: 'Scheduled review (5-yearly)', desc: 'DCI schedules the periodic inspection of a recognized college.' },
      { label: 'AI video inspection · DantaDrishti', desc: 'Detects continued presence & function of chairs, beds, labs and staff.' },
      { label: 'Review report', desc: 'Inspectors record the continued-status review.' },
      { label: 'Status maintained / flagged', desc: 'Recognition maintained, or deficiencies referred for compliance.' },
    ],
  },
  {
    key: 'WORKFLOW_7_COMPLIANCE_VERIFICATION',
    n: 7,
    name: 'Compliance Verification Inspection',
    short: 'Compliance',
    icon: 'ClipboardCheck',
    accent: '#FB7185',
    purpose: 'Compliance',
    summary: 'A follow-up inspection after deficiencies were pointed out earlier — verifies they have been removed. May follow any other inspection type.',
    checks: ['Each flagged deficiency rectified', 'Evidence of corrective action', 're-verification of affected areas only'],
    clause: 'Reg. 8(2) · follow-up',
    fee: 'Per additional-inspection fee',
    sla: 'After the deficiency-rectification window',
    chairs: 'Re-check of previously deficient items',
    stages: [
      { label: 'Deficiency memo issued', desc: 'An earlier inspection (establishment / PG / recognition / periodic) records deficiencies.' },
      { label: 'College submits compliance', desc: 'College rectifies and uploads evidence of corrective action.' },
      { label: 'AI video inspection · DantaDrishti', desc: 'Re-detects only the previously deficient equipment / facilities to confirm rectification.' },
      { label: 'Compliance report', desc: 'Inspectors confirm whether each deficiency is cleared.' },
      { label: 'Cleared / further action', desc: 'Compliance accepted, or escalated per Reg. 11A.' },
    ],
  },
];

// ──────────────────────────────────────────────────────────────────
// DantaDrishti — equipment checklist (DCI Annexure-II + Annexure-I)
// `coco` = COCO-SSD class names that map to this requirement so the live
// in-browser detector can tick it. `min` = statutory minimum count.
// ──────────────────────────────────────────────────────────────────
export const EQUIPMENT_CHECKLIST = [
  {
    key: 'dental_chair',
    label: 'Dental Chair / Operating Unit',
    clause: 'Annexure II · Reg. 6(2)(i)',
    min: 10,
    note: 'Minimum 10 dental chairs & units of prescribed specification.',
    coco: ['chair'],
    icon: 'Armchair',
    critical: true,
  },
  {
    key: 'hospital_bed',
    label: 'Hospital Bed (General Hospital)',
    clause: 'Annexure I · Reg. 6(2)(h)',
    min: 100,
    note: '100-bed general hospital with pre/para-clinical facilities.',
    coco: ['bed'],
    icon: 'BedDouble',
    critical: true,
  },
  {
    key: 'faculty',
    label: 'Faculty / Clinical Staff present',
    clause: 'Annexure III',
    min: 1,
    note: 'Teaching faculty & clinical staff present during inspection.',
    coco: ['person'],
    icon: 'Users',
    critical: false,
  },
  {
    key: 'radiology',
    label: 'Radiology / X-ray Viewer & Display',
    clause: 'Annexure II',
    min: 1,
    note: 'IOPA / OPG units with viewing displays.',
    coco: ['tv', 'laptop', 'monitor'],
    icon: 'MonitorPlay',
    critical: false,
  },
  {
    key: 'scrub',
    label: 'Scrub / Wash Station',
    clause: 'Annexure II',
    min: 1,
    note: 'Hand-wash & scrub stations for asepsis.',
    coco: ['sink'],
    icon: 'Droplets',
    critical: false,
  },
  {
    key: 'sterilisation',
    label: 'Sterilisation Supplies / Autoclave area',
    clause: 'Annexure II',
    min: 1,
    note: 'Sterilisation solutions, autoclave & CSSD supplies.',
    coco: ['bottle', 'cup', 'vase'],
    icon: 'FlaskConical',
    critical: false,
  },
  {
    key: 'pharmacy',
    label: 'Pharmacy / Cold Storage',
    clause: 'Annexure I',
    min: 1,
    note: 'Drug storage & refrigeration for the hospital pharmacy.',
    coco: ['refrigerator'],
    icon: 'Refrigerator',
    critical: false,
  },
];

// Build a fast lookup: COCO class -> checklist key
export const COCO_TO_REQUIREMENT = EQUIPMENT_CHECKLIST.reduce((acc, item) => {
  item.coco.forEach((c) => {
    acc[c] = item.key;
  });
  return acc;
}, {});
