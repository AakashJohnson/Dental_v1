// ──────────────────────────────────────────────────────────────────
// Regulatory engine — dummy-data edition.
// Decision vocabulary, statutory fees/guarantees/timelines, per-department
// inspection minimums, geo-compliance rules, AI Show-List generation and
// full per-college history. Grounded in:
//  · DCI Establishment Regulations 2006 (with 1st–13th Amendments)
//  · IP-BDS Inspection Proformas (50 & 100 seats)
//  · DARB meeting minutes 21.05.2026 (decision patterns & edge cases)
// ──────────────────────────────────────────────────────────────────

// ── Decision vocabulary (every outcome seen in the DARB minutes) ────
export const DECISION_OUTCOMES = {
  APPROVED: { label: 'Approved', color: '#10B981', desc: 'All norms met — recommended without conditions.' },
  APPROVED_WITH_UNDERTAKING: { label: 'Approved · Principal’s Undertaking', color: '#22C55E', desc: 'One batch only; Principal undertakes to cure remaining deficiencies. Violation ⇒ admissions irregular (NDC Act 2023).' },
  APPROVED_WITH_BANK_GUARANTEE: { label: 'Approved · Bank Guarantee', color: '#0EA5E9', desc: 'Approval conditional on a performance bank guarantee from a scheduled commercial bank.' },
  COMPLIANCE_WINDOW_3D: { label: 'Compliance in 3 days', color: '#F59E0B', desc: 'MDS-track deficiency memo — compliance report due within 3 days.' },
  COMPLIANCE_WINDOW_10D: { label: 'Compliance in 10 days', color: '#F59E0B', desc: 'UG-establishment deficiency memo — compliance report due within 10 days.' },
  DEFERRED_TO_UGPGDEB: { label: 'Deferred → UG-PG DE Board', color: '#818CF8', desc: 'Referred to the UG & PG Dental Education Board for consultation before a final decision.' },
  NOT_CONSIDERED_THIS_STAGE: { label: 'Not considered · intake capped', color: '#F97316', desc: 'Request not considered at this stage; intake restricted to the existing sanctioned strength.' },
  REJECTED_NEGATIVE_RECOMMENDATION: { label: 'Rejected · negative recommendation', color: '#EF4444', desc: 'Gross deficiencies — forwarded with a recommendation NOT to approve.' },
  WITHDRAWAL_INITIATED: { label: 'Withdrawal of recognition initiated', color: '#B91C1C', desc: 'Process u/s 25(1)(f) NDC Act 2023 / §16A Dentists Act — stoppage of admissions; State Govt to relocate enrolled students.' },
  PENDING_POLICY_CLARIFICATION: { label: 'Pending policy clarification', color: '#64748B', desc: 'No statutory provision — forwarded to the Commission for guidance.' },
  UNDER_PROCESS: { label: 'Under process', color: '#4F46E5', desc: 'Application is inside the statutory pipeline.' },
};

// ── Statutory fees (MoHFW revision letters, 2008/2009; Govt colleges exempt)
export const FEE_SCHEDULE = [
  { purpose: 'Fresh application — new dental college (Form 1)', fee: '₹6,00,000', note: 'Registration + scrutiny + 3 inspections' },
  { purpose: 'Increase of BDS seats (Form 3)', fee: '₹3,00,000', note: 'Per application' },
  { purpose: 'Fresh MDS course (Form 2)', fee: '₹3,00,000', note: 'Per speciality' },
  { purpose: 'Increase of MDS seats', fee: '₹3,00,000', note: 'Per speciality' },
  { purpose: 'Renewal / verification inspection', fee: '₹1,00,000', note: 'In addition to yearly fee' },
  { purpose: 'Recognition inspection', fee: '₹2,00,000', note: 'UG / PG level' },
  { purpose: 'Yearly fee — recognised colleges', fee: '₹50,000', note: 'Annual' },
  { purpose: 'Government dental colleges', fee: 'Exempt', note: 'Fully exempted from all fees' },
];

// ── Performance bank guarantees (Reg 10/17/23; State Govt exempt) ───
export const BANK_GUARANTEES = [
  { caseType: 'Establishment — 50 seats', amount: '₹100 lakh' },
  { caseType: 'Establishment — 100 seats', amount: '₹200 lakh' },
  { caseType: 'BDS seat increase up to 50', amount: '₹50 lakh' },
  { caseType: 'BDS seat increase 50 → 100', amount: '₹1 crore' },
  { caseType: 'PG Degree — new course', amount: '₹60 lakh' },
  { caseType: 'PG Diploma — new course', amount: '₹40 lakh' },
  { caseType: 'PG Degree seat increase', amount: '₹5 lakh / seat' },
  { caseType: 'PG Diploma seat increase', amount: '₹3 lakh / seat' },
];

// Required performance bank guarantee (₹ Lakh) for a case — mirrors the backend
// rule (bankGuarantee.service.js · doc 03 §4) so the LoI step and the server
// agree. Handles both legacy ('establishment'/'seat-increase'/'pre-pg') and
// canonical (WORKFLOW_n_…) workflow keys. Returns 0 when none is required
// (renewal / recognition / periodic / compliance).
export function requiredBankGuaranteeLakh({ workflowKey = '', intakeRequested, proposedIntake, currentIntake } = {}) {
  const wf = String(workflowKey).toLowerCase();
  const intake = Number(intakeRequested ?? proposedIntake ?? 0);
  if (wf.includes('establish') || wf.includes('workflow_1')) return intake > 50 ? 200 : 100;
  if (wf.includes('increase') || wf.includes('seat') || wf.includes('workflow_2')) {
    const increase = Number(proposedIntake ?? 0) - Number(currentIntake ?? 0);
    const basis = increase > 0 ? increase : intake;
    return basis > 50 ? 100 : 50;
  }
  if (wf.includes('pre-pg') || wf.includes('pre_pg') || wf.includes('workflow_5')) return 60;
  return 0;
}

// ── Statutory time schedule (8th Amendment, 11.03.2016) ─────────────
export const TIME_SCHEDULE_BDS = [
  { stage: 'Receipt of applications by Central Govt', lastDate: '15 Jun – 7 Jul' },
  { stage: 'Forwarded to the Council', lastDate: '31 Jul' },
  { stage: 'Technical scrutiny, assessment & recommendation', lastDate: '31 Dec' },
  { stage: 'Applicant compliance + personal hearing', lastDate: '≤ 31 Jan' },
  { stage: 'Final recommendation by the Council', lastDate: '30 Apr' },
  { stage: 'Letter of Permission by Central Govt', lastDate: '31 May' },
  { stage: 'Commencement of academic session', lastDate: '1 Aug' },
  { stage: 'Last date for stray-vacancy admissions', lastDate: '15 Sep' },
];
export const TIME_SCHEDULE_MDS = [
  { stage: 'Receipt of applications by Central Govt', lastDate: '15 Mar – 7 Apr' },
  { stage: 'Forwarded to the Council', lastDate: '30 Apr' },
  { stage: 'Technical scrutiny, assessment & recommendation', lastDate: '15 Oct' },
  { stage: 'Applicant compliance + personal hearing', lastDate: '≤ 15 Nov' },
  { stage: 'Final recommendation by the Council', lastDate: '31 Jan' },
  { stage: 'Letter of Permission by Central Govt', lastDate: '28 Feb' },
  { stage: 'Commencement of academic session', lastDate: '1 May' },
  { stage: 'Last date for stray-vacancy admissions', lastDate: '31 May' },
];

// ── Geo-compliance rule — Reg 6(2)(h), 4th & 11th Amendments ────────
export const GEO_RULE = {
  baseKm: 10,
  relaxedKm: 30,
  text: 'Attached medical college must be ≤ 10 km by road (physically verified). Relaxable to 30 km only if the college owns & manages a 100-bed general hospital (Annexure I) in its own campus. Not more than one dental college per medical college.',
};

/** Evaluate the attachment of a college against Reg 6(2)(h). */
export function evaluateGeoCompliance(attachment) {
  if (!attachment) return { ok: false, rule: '10 km', reason: 'No medical-college attachment / hospital tie-up on record.' };
  const { distanceKm, ownCampus100BedHospital } = attachment;
  if (attachment.mode === 'own-hospital') {
    return { ok: true, rule: 'Campus hospital', reason: 'Owns & manages a 100-bed general hospital in the campus (Annexure I).' };
  }
  if (distanceKm <= GEO_RULE.baseKm) {
    return { ok: true, rule: '≤ 10 km', reason: `Medical college ${distanceKm} km by road — within the 10 km limit.` };
  }
  if (distanceKm <= GEO_RULE.relaxedKm && ownCampus100BedHospital) {
    return { ok: true, rule: '≤ 30 km + campus hospital', reason: `${distanceKm} km by road — relaxation applies (owns campus 100-bed hospital).` };
  }
  return {
    ok: false,
    rule: distanceKm > GEO_RULE.relaxedKm ? '> 30 km' : '> 10 km, no campus hospital',
    reason: `Medical college ${distanceKm} km by road — exceeds the ${ownCampus100BedHospital ? '30 km relaxed' : '10 km'} limit${ownCampus100BedHospital ? '' : ' and no owned campus 100-bed hospital'}.`,
  };
}

// ── Per-department minimums (IP-BDS proformas; chairs scale 100→50) ─
export const DEPARTMENT_REQUIREMENTS = [
  { key: 'pros', name: 'Prosthodontics & Crown · Bridge', chairs100: 34, chairs50: 17, equipment: 'Casting machine, porcelain furnace, acrylizers, 50/25 phantom heads' },
  { key: 'cons', name: 'Conservative Dentistry & Endodontics', chairs100: 34, chairs50: 17, equipment: 'RVG, apex locator, endo motor, intra-oral X-ray, 60/30 phantom tables' },
  { key: 'omfs', name: 'Oral & Maxillofacial Surgery', chairs100: 35, chairs50: 18, equipment: 'Extraction/impaction kits, emergency drug tray, O₂ cylinders, pulse oximeter' },
  { key: 'perio', name: 'Periodontology', chairs100: 34, chairs50: 17, equipment: 'Soft-tissue laser, electro-cautery, surgical motor with physiodispenser' },
  { key: 'ortho', name: 'Orthodontics & Dentofacial Orthopedics', chairs100: 18, chairs50: 9, equipment: 'OPG + cephalostat, typodonts, spot welder, pressure-moulding machine' },
  { key: 'pedo', name: 'Paediatric & Preventive Dentistry', chairs100: 20, chairs50: 10, equipment: 'Pedo RVG sensor, intra-oral camera, pedo extraction forceps' },
  { key: 'omr', name: 'Oral Medicine & Radiology', chairs100: 12, chairs50: 6, equipment: 'OPG, CBCT, AERB-certified IOPA units, lead aprons, automatic developers' },
  { key: 'phd', name: 'Public Health Dentistry', chairs100: 16, chairs50: 8, equipment: 'Mobile dental van (2 chairs), portable units, satellite clinics' },
  { key: 'opath', name: 'Oral Pathology & Microbiology', chairs100: 2, chairs50: 1, equipment: '40/20 microscopes, microtome, histopathology room, trinocular station' },
];

// ── Annexure I — 100-bed general hospital profile ───────────────────
export const HOSPITAL_PROFILE = {
  totalBeds: 100,
  areaPerBedSqM: 20,
  beds: [
    { ward: 'General Medical ward (incl. allied)', beds: 30 },
    { ward: 'General Surgical ward (≥5 reserved for OMFS)', beds: 30 },
    { ward: 'Private ward (A/C & non-A/C)', beds: 9 },
    { ward: 'Maternity ward', beds: 15 },
    { ward: 'Paediatric ward', beds: 6 },
    { ward: 'Intensive care (4% of strength)', beds: 4 },
    { ward: 'Critical care (6% of strength)', beds: 6 },
  ],
  patientTurnout: { 50: '75–100 new patients/day', 100: '100–150 new patients/day', start: '≥30 OPD patients/day to begin (Form 4)' },
};

// ── AI Show-List ────────────────────────────────────────────────────
// "What the faculty must show on camera" — generated per workflow+intake.
export const EVIDENCE_TYPES = {
  continuousPan: { label: 'Continuous pan', icon: 'Video', hint: 'Single uncut shot across the whole zone — no splicing.' },
  countSweep: { label: 'Count sweep', icon: 'ScanLine', hint: 'Slow sweep so AI can count every unit against the minimum.' },
  gpsTrack: { label: 'GPS-tracked walk/drive', icon: 'MapPin', hint: 'Route + distance auto-computed and compared to the declared figure.' },
  docCloseup: { label: 'Document close-up', icon: 'FileSearch', hint: 'Hold the certificate steady — OCR validates number, date & expiry.' },
  faceMatch: { label: 'Faculty face-match', icon: 'UserCheck', hint: 'Each faculty member matched against the DCI UID roster.' },
  interview: { label: 'Random interview', icon: 'MessageCircle', hint: 'Observer injects ad-hoc patient/staff interview prompts.' },
  demoRun: { label: 'Working demo', icon: 'PlayCircle', hint: 'Equipment switched on and operated — “present” is not “functional”.' },
};

/**
 * Generate the AI "to-show" list for a video inspection.
 * @param {string} workflowKey  one of the 7 workflow keys
 * @param {number} intake       50 | 100
 * @param {object} [context]    college-specific personalisation:
 *   { collegeName, attachment: {name, distanceKm, mode}, deficiencies: [...] }
 *   Open deficiencies become a dedicated "previously flagged" zone, and the
 *   geo item names the college's actual attached institution & distance.
 * @returns [{zone, icon, items: [{key,label,min,clause,evidence,critical,hint}]}]
 */
export function generateShowList(workflowKey = 'WORKFLOW_1_NEW_COLLEGE_FIRST_PG', intake = 100, context = {}) {
  const is100 = Number(intake) >= 100;
  const n = (a, b) => (is100 ? a : b);
  const { attachment, deficiencies = [] } = context;

  const zones = [
    {
      zone: 'Approach & Geo-verification', icon: 'MapPin',
      items: [
        { key: 'geo-gate', label: 'College gate board with name, GPS lock-on', min: 1, clause: 'Reg 6(2)', evidence: 'gpsTrack', critical: true },
        {
          key: 'geo-hospital',
          label: attachment?.name
            ? `GPS-tracked drive/walk to ${attachment.name} — declared ${attachment.distanceKm ?? '?'} km by road; route re-measured against the 10 km limit (30 km only with owned campus hospital)`
            : 'Drive/walk from college to attached medical college / hospital — road distance auto-measured (≤10 km, relaxable 30 km with campus hospital)',
          min: 1, clause: 'Reg 6(2)(h) · 4th/11th Amdt', evidence: 'gpsTrack', critical: true,
        },
        { key: 'land', label: 'Boundary walk of the 5-acre contiguous plot', min: 1, clause: 'Reg 6(2)(c)', evidence: 'continuousPan', critical: true },
      ],
    },
    {
      zone: 'Statutory documents', icon: 'FileCheck2',
      items: [
        { key: 'doc-ec', label: 'Essentiality Certificate (Form 4) — number, date, validity', min: 1, clause: 'Reg 6(2)(e)', evidence: 'docCloseup', critical: true },
        { key: 'doc-affil', label: 'University affiliation (Form 5) — must cover the CURRENT academic year', min: 1, clause: 'Reg 6(2)(f)', evidence: 'docCloseup', critical: true },
        { key: 'doc-fire', label: 'Fire & Safety certificate — within annual validity', min: 1, clause: 'Proforma §IV', evidence: 'docCloseup', critical: true },
        { key: 'doc-aerb', label: 'AERB certification for every radiology unit', min: 1, clause: 'Proforma §IX', evidence: 'docCloseup', critical: false },
        { key: 'doc-mou', label: 'Medical-college MOU (5-year prospective validity, 1:1 exclusivity)', min: 1, clause: 'Reg 6(2)(h)', evidence: 'docCloseup', critical: true },
      ],
    },
    {
      zone: 'UG Clinic — dental chairs', icon: 'Armchair',
      items: [
        { key: 'chairs-ug', label: `All ${n(200, 100)} electrical dental chairs in one continuous sweep (spittoon, light, 3-way syringe visible)`, min: n(200, 100), clause: 'Annexure II · Reg 6(2)(k)', evidence: 'countSweep', critical: true },
        { key: 'chairs-demo', label: 'Random chairs operated — up/down, light, suction working', min: 5, clause: 'Annexure II', evidence: 'demoRun', critical: true },
      ],
    },
    {
      zone: 'Departments (9 specialities)', icon: 'Stethoscope',
      items: DEPARTMENT_REQUIREMENTS.map((d) => ({
        key: `dept-${d.key}`,
        label: `${d.name} — ${n(d.chairs100, d.chairs50)} chairs + ${d.equipment}`,
        min: n(d.chairs100, d.chairs50),
        clause: 'IP-BDS Proforma §IX',
        evidence: 'countSweep',
        critical: ['pros', 'cons', 'omfs'].includes(d.key),
      })),
    },
    {
      zone: 'Attached hospital (100 beds)', icon: 'BedDouble',
      items: [
        { key: 'hosp-beds', label: 'Ward-by-ward bed count: Medical 30 · Surgical 30 (≥5 OMFS) · Private 9 · Maternity 15 · Paediatric 6', min: 90, clause: 'Annexure I', evidence: 'countSweep', critical: true },
        { key: 'hosp-icu', label: 'ICU (4 beds) + Critical care (6 beds) — functioning monitors', min: 10, clause: 'Annexure I', evidence: 'demoRun', critical: true },
        { key: 'hosp-opd', label: 'OPD registration desk + live register — census must match department logs', min: 1, clause: 'Proforma §III', evidence: 'interview', critical: true },
        { key: 'hosp-patients', label: `Patient turnout evidence — ${is100 ? '100–150' : '75–100'} new patients/day`, min: 1, clause: 'Proforma §III', evidence: 'interview', critical: true },
      ],
    },
    {
      zone: 'Faculty & staff muster', icon: 'Users',
      items: [
        { key: 'fac-roll', label: 'Faculty roll-call — each Professor/Reader/Lecturer face-matched to DCI UID', min: n(59, 47), clause: 'Annexure III', evidence: 'faceMatch', critical: true },
        { key: 'fac-biometric', label: 'DCI biometric attendance terminal — live punch demo', min: 1, clause: 'Proforma checklist', evidence: 'demoRun', critical: false },
        { key: 'staff-nonteaching', label: `Non-teaching staff sample (${n(170, 105)} on rolls)`, min: 10, clause: 'Proforma §VI(c)', evidence: 'faceMatch', critical: false },
      ],
    },
    {
      zone: 'Library & learning', icon: 'BookOpen',
      items: [
        { key: 'lib-area', label: `Central library walkthrough (${n('8,000', '4,500')} sq ft) — reading rooms, journal room, AV room`, min: 1, clause: 'Proforma §VII', evidence: 'continuousPan', critical: false },
        { key: 'lib-journals', label: '1 national + 1 international journal per speciality + 5-yr back volumes', min: 18, clause: 'Proforma §VII', evidence: 'docCloseup', critical: false },
        { key: 'lab-phantom', label: `Pre-clinical labs — ${n(60, 30)} phantom-head work tables`, min: n(60, 30), clause: 'Proforma §IX', evidence: 'countSweep', critical: false },
      ],
    },
    {
      zone: 'Safety, waste & utilities', icon: 'ShieldCheck',
      items: [
        { key: 'safe-sterile', label: 'Central sterilisation / autoclaves — live cycle started', min: 2, clause: 'Annexure II', evidence: 'demoRun', critical: true },
        { key: 'safe-biowaste', label: 'Bio-medical waste segregation + STP/incinerator', min: 1, clause: 'Proforma §IV', evidence: 'continuousPan', critical: false },
        { key: 'safe-cctv', label: 'CCTV control room — cameras live in clinical areas', min: 1, clause: 'Proforma checklist', evidence: 'demoRun', critical: false },
        { key: 'mobile-van', label: 'Mobile dental van (2 chairs, compressor, portable X-ray)', min: 1, clause: 'Proforma §IX — PHD', evidence: 'demoRun', critical: false },
      ],
    },
    {
      zone: 'Hostels & amenities', icon: 'Home',
      items: [
        { key: 'hostel', label: 'Boys & girls hostels (50% of intake) — NOT shared with any other institution', min: 1, clause: 'Reg 6(2)(d)', evidence: 'continuousPan', critical: false },
        { key: 'exam-hall', label: `Examination hall (capacity ${n(250, 125)})`, min: 1, clause: 'Proforma §IV', evidence: 'continuousPan', critical: false },
        { key: 'committees', label: 'Statutory boards on display: Anti-ragging · Ethics regn · POSH · Tobacco Cessation Centre', min: 4, clause: 'Proforma checklist', evidence: 'docCloseup', critical: false },
      ],
    },
  ];

  // College-specific personalisation: open deficiencies become a dedicated
  // re-verification zone right after the approach segment — the camera must
  // prove each previously-flagged item has been rectified.
  const openDeficiencies = deficiencies.filter((d) => !['Resolved', 'cured'].includes(d.status));
  if (openDeficiencies.length) {
    zones.splice(1, 0, {
      zone: 'Previously flagged — must demonstrate rectification', icon: 'AlertTriangle',
      items: openDeficiencies.map((d, i) => ({
        key: `flag-${d._id || d.code || i}`,
        label: `${d.description || `${d.section}: ${d.found}`} — show the rectified state on camera`,
        min: 1,
        clause: d.clause || 'Deficiency memo',
        evidence: 'demoRun',
        critical: d.severity === 'critical',
      })),
    });
  }

  // Workflow-specific shaping
  if (workflowKey === 'WORKFLOW_7_COMPLIANCE_VERIFICATION') {
    return zones
      .map((z) => (z.icon === 'AlertTriangle' ? z : { ...z, items: z.items.filter((i) => i.critical) }))
      .filter((z) => z.items.length);
  }
  if (workflowKey === 'WORKFLOW_5_PRE_PG_INSPECTION') {
    const pg = {
      zone: 'PG speciality readiness', icon: 'GraduationCap',
      items: [
        { key: 'pg-chairs', label: 'PG operatory — programmable chairs (≥200 kg, assistant console, 4-handed)', min: 3, clause: 'Annexure II — PG', evidence: 'countSweep', critical: true },
        { key: 'pg-workload', label: 'Speciality clinical workload — daily case register vs requirement', min: 1, clause: 'MDS Regs', evidence: 'interview', critical: true },
        { key: 'pg-guides', label: 'PG guides — publications ≥30 points in indexed journals', min: 2, clause: 'MDS Regs', evidence: 'docCloseup', critical: true },
      ],
    };
    const head = ['Approach & Geo-verification', 'Previously flagged — must demonstrate rectification', 'Statutory documents'];
    const tail = ['Departments (9 specialities)', 'Attached hospital (100 beds)', 'Faculty & staff muster', 'Library & learning'];
    return [...zones.filter((z) => head.includes(z.zone)), pg, ...zones.filter((z) => tail.includes(z.zone))];
  }
  if (workflowKey === 'WORKFLOW_3_RENEWAL_BDS_MDS') {
    return zones.filter((z) => !['Hostels & amenities'].includes(z.zone));
  }
  return zones;
}

// ── College 360° history (dummy) ────────────────────────────────────
// Each record mirrors a real DARB-minutes pattern so every edge case in
// the blueprint is demonstrable in the UI.
export const COLLEGE_HISTORY = {
  // Clean A-grade college — long, healthy lifecycle.
  'dc-001': {
    attachment: { mode: 'medical-college', name: 'Bharat Medical College & Hospital, Pune', distanceKm: 4.2, ownCampus100BedHospital: false, mouValidTill: '2030-06-30', verified: 'GPS drive 24 Apr 2026' },
    certificates: [
      { key: 'essentiality', label: 'Essentiality Certificate (Form 4)', ref: 'MH/DHS/EC/2008/114', validTill: 'Permanent', status: 'valid' },
      { key: 'affiliation', label: 'University affiliation (MUHS Nashik)', ref: 'MUHS/AFF/2026/0451', validTill: '2027-05-31', status: 'valid' },
      { key: 'fire', label: 'Fire & Safety certificate', ref: 'MFS/PN/2026/2210', validTill: '2027-01-14', status: 'valid' },
      { key: 'aerb', label: 'AERB radiology licence', ref: 'AERB/DR/2024/8861', validTill: '2029-03-31', status: 'valid' },
    ],
    guarantees: [
      { purpose: 'Establishment (100 seats)', amount: '₹200 lakh', bank: 'SBI, Pune Main', furnished: '2009-04-18', validTill: '2014-06-30', status: 'released' },
      { purpose: 'MDS seat increase (Prostho 3→5)', amount: '₹10 lakh', bank: 'SBI, Pune Main', furnished: '2026-02-12', validTill: '2029-05-31', status: 'active' },
    ],
    committees: { antiRagging: true, ethics: 'ECR/279/Inst/MH/2019', posh: true, tcc: true, raggingCases: 0 },
    applications: [
      {
        id: 'APP-2008-0114', year: '2008-09', workflowKey: 'WORKFLOW_1_NEW_COLLEGE_FIRST_PG', label: 'Establishment — 100 BDS seats', form: 'Form 1', proposedIntake: 100,
        fee: '₹3,00,000', status: 'Closed',
        decision: { outcome: 'APPROVED_WITH_BANK_GUARANTEE', date: '2009-05-21', body: 'DCI EC → Central Govt', notes: 'LOI 12 Feb 2009 · ₹200L PBG · LOP 21 May 2009 (valid 1 yr, renewable)' },
        timeline: [
          { date: '2008-08-22', event: 'Form 1 scheme submitted', actor: 'Applicant Trust' },
          { date: '2008-11-03', event: 'Forwarded to DCI for technical scrutiny', actor: 'Central Govt' },
          { date: '2009-01-19', event: 'Joint inspection — land, building, hospital tie-up verified', actor: 'Assessors' },
          { date: '2009-02-12', event: 'Letter of Intent issued', actor: 'Central Govt' },
          { date: '2009-04-18', event: '₹200 lakh performance bank guarantee furnished', actor: 'Applicant Trust' },
          { date: '2009-05-21', event: 'Letter of Permission — 100 seats', actor: 'Central Govt' },
        ],
        deficiencies: [],
      },
      {
        id: 'APP-2014-0892', year: '2013-14', workflowKey: 'WORKFLOW_4_RECOGNITION_BDS_MDS', label: 'Recognition of BDS (first batch at finals)', form: '—', proposedIntake: 100,
        fee: '₹2,00,000', status: 'Closed',
        decision: { outcome: 'APPROVED', date: '2014-03-11', body: 'DCI EC', notes: 'Recognition u/s 10(2) notified in the Gazette.' },
        timeline: [
          { date: '2013-11-02', event: 'Recognition inspection (IP-BDS 100-seat proforma)', actor: 'Inspectors ×2' },
          { date: '2014-03-11', event: 'Recognition granted', actor: 'Central Govt' },
        ],
        deficiencies: [],
      },
      {
        id: 'APP-2024-1130', year: '2024-25', workflowKey: 'WORKFLOW_6_PERIODIC_INSPECTION', label: 'Periodic inspection (5-yearly)', form: '—', proposedIntake: 100,
        fee: '₹1,00,000', status: 'Closed',
        decision: { outcome: 'APPROVED', date: '2024-09-02', body: 'DARB', notes: 'Standards maintained; Grade A retained.' },
        timeline: [
          { date: '2024-07-15', event: 'AI video walkthrough — score 94/100, 0 anomalies', actor: 'DantaDrishti + Observer' },
          { date: '2024-09-02', event: 'Recognition status maintained', actor: 'DARB' },
        ],
        deficiencies: [],
      },
      {
        id: 'APP-2026-0218', year: '2026-27', workflowKey: 'WORKFLOW_2_INCREASE_BDS_MDS_SEATS', label: 'MDS Prosthodontics seat increase 3 → 5', form: 'Form 3', currentIntake: 3, proposedIntake: 5,
        fee: '₹3,00,000', status: 'LOI issued',
        decision: { outcome: 'APPROVED_WITH_BANK_GUARANTEE', date: '2026-05-21', body: 'DARB → UGPGDEB', notes: '₹5 lakh/seat PBG; forwarded to UG-PG DE Board for final consultation.' },
        timeline: [
          { date: '2026-03-28', event: 'Form 3 filed (PG window 15 Mar – 7 Apr)', actor: 'College' },
          { date: '2026-04-22', event: 'AI video inspection — dept chairs & workload verified', actor: 'DantaDrishti' },
          { date: '2026-05-21', event: 'DARB: approved with bank guarantee', actor: 'DARB' },
        ],
        deficiencies: [],
      },
    ],
    inspections: [
      { id: 'INS-2009-011', date: '2009-01-19', type: 'Establishment', mode: 'Physical (legacy)', assessors: ['Dr. R. Menon (KL)', 'Dr. A. Bhatt (GJ)'], score: 88, verdict: 'Recommended', anomalies: 0 },
      { id: 'INS-2013-094', date: '2013-11-02', type: 'Recognition', mode: 'Physical (legacy)', assessors: ['Dr. S. Iyer (TN)', 'Dr. P. Kaur (PB)'], score: 91, verdict: 'Recommended', anomalies: 0 },
      { id: 'INS-2024-203', date: '2024-07-15', type: 'Periodic', mode: 'AI Self-Walkthrough', assessors: ['Virtual Observer: Dr. N. Rao (AP)'], score: 94, verdict: 'Recommended', anomalies: 0 },
      { id: 'INS-2026-117', date: '2026-04-22', type: 'Seat increase (MDS)', mode: 'AI Self-Walkthrough', assessors: ['Virtual Observer: Dr. K. Das (WB)'], score: 92, verdict: 'Recommended', anomalies: 0 },
    ],
  },

  // Seat increase approved WITH bank guarantee (AME's Raichur pattern).
  'dc-002': {
    attachment: { mode: 'medical-college', name: 'Deccan Medical College, Hyderabad', distanceKm: 7.8, ownCampus100BedHospital: false, mouValidTill: '2029-12-31', verified: 'GPS drive 22 Apr 2026' },
    certificates: [
      { key: 'essentiality', label: 'Essentiality Certificate (Form 4)', ref: 'TS/DME/EC/2006/077', validTill: 'Permanent', status: 'valid' },
      { key: 'affiliation', label: 'University affiliation (KNRUHS)', ref: 'KNRUHS/2026/118', validTill: '2027-04-30', status: 'valid' },
      { key: 'fire', label: 'Fire & Safety certificate', ref: 'TSFS/HYD/2025/981', validTill: '2026-08-19', status: 'expiring' },
      { key: 'aerb', label: 'AERB radiology licence', ref: 'AERB/DR/2023/5512', validTill: '2028-02-28', status: 'valid' },
    ],
    guarantees: [
      { purpose: 'BDS seat increase 40 → 50', amount: '₹50 lakh', bank: 'Canara Bank, Secunderabad', furnished: '2026-06-02', validTill: '2031-05-31', status: 'active' },
    ],
    committees: { antiRagging: true, ethics: 'ECR/410/Inst/TS/2021', posh: true, tcc: true, raggingCases: 0 },
    applications: [
      {
        id: 'APP-2026-0341', year: '2026-27', workflowKey: 'WORKFLOW_2_INCREASE_BDS_MDS_SEATS', label: 'Increase of BDS seats 40 → 50', form: 'Form 3', currentIntake: 40, proposedIntake: 50,
        fee: '₹3,00,000', status: 'Approved — guarantee furnished',
        decision: { outcome: 'APPROVED_WITH_BANK_GUARANTEE', date: '2026-05-21', body: 'DARB → UGPGDEB', notes: 'Compliance verification (vs memo of 29 Jan 2026) satisfactory. ₹50 lakh PBG for full course duration; UG-PG DE Board consulted before final approval.' },
        timeline: [
          { date: '2026-01-29', event: 'Compliance report against earlier deficiency memo', actor: 'College' },
          { date: '2026-04-23', event: 'Joint verification assessment (AI walkthrough + observer)', actor: 'Assessors ×2' },
          { date: '2026-05-21', event: 'DARB: approved subject to ₹50L bank guarantee', actor: 'DARB' },
          { date: '2026-06-02', event: 'Bank guarantee furnished', actor: 'College' },
        ],
        deficiencies: [
          { section: 'Non-teaching staff', found: '2 DSA short', required: 'Per §VI(c)', severity: 'minor', status: 'cured', clause: 'Proforma §VI(c)' },
        ],
      },
    ],
    inspections: [
      { id: 'INS-2026-088', date: '2026-04-23', type: 'Seat increase', mode: 'AI Self-Walkthrough', assessors: ['Dr. A. B. Urs (DL)', 'Dr. Leoney A (TN)'], score: 87, verdict: 'Recommended', anomalies: 0 },
    ],
  },

  // Renewal approved with Principal's undertaking (Govt Jodhpur pattern).
  'dc-003': {
    attachment: { mode: 'govt-tieup', name: 'District General Hospital, Indore (100 beds)', distanceKm: 6.1, ownCampus100BedHospital: false, mouValidTill: '2028-03-31', verified: 'GPS drive 24 Apr 2026' },
    certificates: [
      { key: 'essentiality', label: 'Essentiality Certificate (Form 4)', ref: 'MP/DME/EC/2014/201', validTill: 'Permanent', status: 'valid' },
      { key: 'affiliation', label: 'University affiliation (MPMSU)', ref: 'MPMSU/2026/2287', validTill: '2027-03-31', status: 'valid' },
      { key: 'fire', label: 'Fire & Safety certificate', ref: 'MPFS/IND/2026/441', validTill: '2027-02-09', status: 'valid' },
      { key: 'aerb', label: 'AERB radiology licence', ref: 'AERB/DR/2022/3340', validTill: '2027-06-30', status: 'valid' },
    ],
    guarantees: [
      { purpose: 'Establishment (50 seats)', amount: '₹100 lakh', bank: 'PNB, Indore', furnished: '2014-05-10', validTill: '2019-05-31', status: 'released' },
    ],
    committees: { antiRagging: true, ethics: 'ECR/512/Inst/MP/2022', posh: true, tcc: false, raggingCases: 0 },
    applications: [
      {
        id: 'APP-2026-0402', year: '2026-27', workflowKey: 'WORKFLOW_3_RENEWAL_BDS_MDS', label: 'Renewal — 2nd year BDS (50 seats)', form: '—', currentIntake: 50, proposedIntake: 50,
        fee: '₹1,00,000', status: 'Approved with undertaking',
        decision: { outcome: 'APPROVED_WITH_UNDERTAKING', date: '2026-05-21', body: 'DARB', notes: 'One batch (50 seats) for AY 2026-27 only. Principal’s undertaking that remaining staff/equipment deficiencies will be cured; rectification already initiated with State Govt. Violation ⇒ admissions irregular, action under NDC Act 2023.' },
        timeline: [
          { date: '2026-01-31', event: 'Compliance report on earlier memo', actor: 'College' },
          { date: '2026-04-24', event: 'Compliance verification assessment', actor: 'Assessors ×2' },
          { date: '2026-05-21', event: 'DARB: renewal for one batch with undertaking', actor: 'DARB' },
          { date: '2026-05-28', event: 'Principal’s undertaking uploaded', actor: 'College' },
        ],
        deficiencies: [
          { section: 'Dental teaching staff', found: 'Reader (Public Health Dentistry) vacant', required: '1 per Annexure III', severity: 'major', status: 'open', clause: 'Annexure III' },
          { section: 'Equipment', found: 'Mobile dental van not available', required: '1 van (2 chairs)', severity: 'major', status: 'open', clause: 'Proforma §IX — PHD' },
          { section: 'Non-teaching staff', found: '4 posts vacant', required: '105 total', severity: 'minor', status: 'open', clause: 'Proforma §VI(c)' },
        ],
      },
    ],
    inspections: [
      { id: 'INS-2026-091', date: '2026-04-24', type: 'Renewal (compliance verification)', mode: 'AI Self-Walkthrough', assessors: ['Dr. P. Rai (DL)', 'Dr. T. M. Mohan (AP)'], score: 76, verdict: 'Conditional', anomalies: 1 },
    ],
  },

  // Pre-PG with 3-day compliance window (RIMS Imphal pattern).
  'dc-004': {
    attachment: { mode: 'medical-college', name: 'JSS Medical College, Mysuru', distanceKm: 3.4, ownCampus100BedHospital: false, mouValidTill: '2030-01-31', verified: 'GPS drive 21 Apr 2026' },
    certificates: [
      { key: 'essentiality', label: 'Essentiality Certificate (Form 4)', ref: 'KA/DME/EC/2008/166', validTill: 'Permanent', status: 'valid' },
      { key: 'affiliation', label: 'University affiliation (RGUHS)', ref: 'RGUHS/2026/0099', validTill: '2027-05-31', status: 'valid' },
      { key: 'fire', label: 'Fire & Safety certificate', ref: 'KSFS/MYS/2026/612', validTill: '2027-04-02', status: 'valid' },
      { key: 'aerb', label: 'AERB radiology licence', ref: 'AERB/DR/2025/7710', validTill: '2030-12-31', status: 'valid' },
    ],
    guarantees: [
      { purpose: 'PG Degree — MDS Periodontology (new)', amount: '₹60 lakh', bank: 'Union Bank, Mysuru', furnished: null, validTill: null, status: 'pending' },
    ],
    committees: { antiRagging: true, ethics: 'ECR/233/Inst/KA/2018', posh: true, tcc: true, raggingCases: 0 },
    applications: [
      {
        id: 'APP-2026-0455', year: '2026-27', workflowKey: 'WORKFLOW_5_PRE_PG_INSPECTION', label: 'Starting MDS Periodontology (3 seats)', form: 'Form 2', proposedIntake: 3,
        fee: '₹3,00,000', status: 'Compliance window open',
        decision: { outcome: 'COMPLIANCE_WINDOW_3D', date: '2026-05-21', body: 'DARB', notes: 'Compliance report due within 3 days of the memo. Deficient: 1 lecturer, surgical motor, separate PG clinical area.' },
        timeline: [
          { date: '2026-04-02', event: 'Form 2 filed (PG window 15 Mar – 7 Apr)', actor: 'College' },
          { date: '2026-04-21', event: 'Pre-PG AI inspection — dept readiness assessed', actor: 'DantaDrishti + Observer' },
          { date: '2026-05-21', event: 'DARB: compliance within 3 days', actor: 'DARB' },
          { date: '2026-05-24', event: 'Compliance evidence uploaded — pending verification', actor: 'College' },
        ],
        deficiencies: [
          { section: 'PG faculty', found: '1 Lecturer (MDS Perio) short', required: 'Per MDS Regs', severity: 'major', status: 'compliance-submitted', clause: 'MDS Regs' },
          { section: 'Equipment', found: 'Surgical motor with physiodispenser missing', required: '1', severity: 'major', status: 'compliance-submitted', clause: 'Proforma §IX — Perio' },
          { section: 'Infrastructure', found: 'No separate PG clinical area', required: 'Dedicated PG bay', severity: 'critical', status: 'compliance-submitted', clause: 'MDS Regs' },
        ],
      },
    ],
    inspections: [
      { id: 'INS-2026-074', date: '2026-04-21', type: 'Pre-PG', mode: 'AI Self-Walkthrough', assessors: ['Dr. Sahana N. S (KA)', 'Dr. S. H. Latoo (JK)'], score: 71, verdict: 'Deficient', anomalies: 2 },
    ],
  },

  // Establishment renewal with 10-day window (LNCT Bhopal pattern).
  'dc-005': {
    attachment: { mode: 'medical-college', name: 'Kashi Medical College, Varanasi', distanceKm: 9.2, ownCampus100BedHospital: false, mouValidTill: '2028-08-31', verified: 'GPS drive 25 Apr 2026' },
    certificates: [
      { key: 'essentiality', label: 'Essentiality Certificate (Form 4)', ref: 'UP/DME/EC/2016/310', validTill: 'Permanent', status: 'valid' },
      { key: 'affiliation', label: 'University affiliation — validity NOT on record for 2026-27', ref: 'ABVMU/2025/118', validTill: '2026-05-31', status: 'expiring' },
      { key: 'fire', label: 'Fire & Safety certificate', ref: 'UPFS/VNS/2026/255', validTill: '2027-01-30', status: 'valid' },
      { key: 'aerb', label: 'AERB radiology licence', ref: 'AERB/DR/2024/4191', validTill: '2029-09-30', status: 'valid' },
    ],
    guarantees: [
      { purpose: 'Establishment (50 seats)', amount: '₹100 lakh', bank: 'BoB, Varanasi', furnished: '2016-05-20', validTill: '2021-05-31', status: 'released' },
    ],
    committees: { antiRagging: true, ethics: 'ECR/601/Inst/UP/2023', posh: true, tcc: true, raggingCases: 0 },
    applications: [
      {
        id: 'APP-2026-0518', year: '2026-27', workflowKey: 'WORKFLOW_3_RENEWAL_BDS_MDS', label: 'Renewal — 3rd year BDS (50 seats)', form: '—', currentIntake: 50, proposedIntake: 50,
        fee: '₹1,00,000', status: 'Compliance window open',
        decision: { outcome: 'COMPLIANCE_WINDOW_10D', date: '2026-05-21', body: 'DARB', notes: 'Compliance report within 10 days. Construction of 3rd floor incomplete; lecture-hall area 3,200 of 6,400 sq ft; hostel shared with sister institution; university affiliation for 2026-27 not produced.' },
        timeline: [
          { date: '2026-04-25', event: 'Joint assessment — AI walkthrough + area scan', actor: 'Assessors ×2' },
          { date: '2026-05-21', event: 'DARB: compliance within 10 days', actor: 'DARB' },
        ],
        deficiencies: [
          { section: 'Infrastructure', found: '3rd floor under construction — area 38,000 of 50,000 sq ft (Year-3 norm)', required: '50,000 sq ft by 3rd year', severity: 'critical', status: 'open', clause: 'Reg 6(2)(c)' },
          { section: 'Lecture halls', found: '3,200 sq ft available', required: '6,400 sq ft', severity: 'major', status: 'open', clause: 'Proforma §IV' },
          { section: 'Hostel', found: 'Shared with sister institution', required: 'Exclusive boys/girls blocks', severity: 'major', status: 'open', clause: 'Reg 6(2)(d)' },
          { section: 'Affiliation', found: 'University affiliation for 2026-27 not produced', required: 'Current-year affiliation', severity: 'critical', status: 'open', clause: 'Reg 6(2)(f)' },
        ],
      },
    ],
    inspections: [
      { id: 'INS-2026-095', date: '2026-04-25', type: 'Renewal', mode: 'AI Self-Walkthrough', assessors: ['Dr. Thangavelu A (TN)', 'Dr. Shweta Goel (HR)'], score: 64, verdict: 'Deficient', anomalies: 3 },
    ],
  },

  // Periodic — clean (recognised, NAAC, all green).
  'dc-006': {
    attachment: { mode: 'own-hospital', name: 'Coastal General Hospital (on campus, 140 beds)', distanceKm: 0, ownCampus100BedHospital: true, mouValidTill: null, verified: 'Campus walkthrough 18 Mar 2026' },
    certificates: [
      { key: 'essentiality', label: 'Essentiality Certificate (Form 4)', ref: 'KA/DME/EC/2005/044', validTill: 'Permanent', status: 'valid' },
      { key: 'affiliation', label: 'University affiliation (RGUHS)', ref: 'RGUHS/2026/0017', validTill: '2027-05-31', status: 'valid' },
      { key: 'fire', label: 'Fire & Safety certificate', ref: 'KSFS/MNG/2026/108', validTill: '2027-03-12', status: 'valid' },
      { key: 'aerb', label: 'AERB radiology licence', ref: 'AERB/DR/2025/9902', validTill: '2030-06-30', status: 'valid' },
    ],
    guarantees: [],
    committees: { antiRagging: true, ethics: 'ECR/101/Inst/KA/2015', posh: true, tcc: true, raggingCases: 0 },
    applications: [
      {
        id: 'APP-2026-0290', year: '2025-26', workflowKey: 'WORKFLOW_6_PERIODIC_INSPECTION', label: 'Periodic inspection (5-yearly)', form: '—', proposedIntake: 100,
        fee: '₹1,00,000', status: 'Closed',
        decision: { outcome: 'APPROVED', date: '2026-03-30', body: 'DARB', notes: 'Standards maintained. NAAC A+, NIRF participant. Grade A retained.' },
        timeline: [
          { date: '2026-03-18', event: 'AI walkthrough — campus hospital route 0 km (owned)', actor: 'DantaDrishti' },
          { date: '2026-03-30', event: 'Status maintained', actor: 'DARB' },
        ],
        deficiencies: [],
      },
    ],
    inspections: [
      { id: 'INS-2026-041', date: '2026-03-18', type: 'Periodic', mode: 'AI Self-Walkthrough', assessors: ['Virtual Observer: Dr. M. Joshi (MH)'], score: 96, verdict: 'Recommended', anomalies: 0 },
    ],
  },

  // Restoration rejected — intake capped (Maharana Pratap pattern).
  'dc-007': {
    attachment: { mode: 'medical-college', name: 'Rajputana Medical College, Jaipur', distanceKm: 8.6, ownCampus100BedHospital: false, mouValidTill: '2027-10-31', verified: 'GPS drive 24 Apr 2026' },
    certificates: [
      { key: 'essentiality', label: 'Essentiality Certificate (Form 4)', ref: 'RJ/DME/EC/2019/512', validTill: 'Permanent', status: 'valid' },
      { key: 'affiliation', label: 'University affiliation (RUHS)', ref: 'RUHS/2026/1873', validTill: '2027-03-31', status: 'valid' },
      { key: 'fire', label: 'Fire & Safety certificate — EXPIRED', ref: 'RJFS/JPR/2024/889', validTill: '2026-02-17', status: 'expired' },
      { key: 'aerb', label: 'AERB radiology licence', ref: 'AERB/DR/2021/2204', validTill: '2026-12-31', status: 'expiring' },
    ],
    guarantees: [
      { purpose: 'Establishment (50 seats)', amount: '₹100 lakh', bank: 'ICICI, Jaipur', furnished: '2019-06-01', validTill: '2024-05-31', status: 'released' },
    ],
    committees: { antiRagging: true, ethics: 'ECR/702/Inst/RJ/2024', posh: false, tcc: false, raggingCases: 0 },
    applications: [
      {
        id: 'APP-2026-0473', year: '2026-27', workflowKey: 'WORKFLOW_2_INCREASE_BDS_MDS_SEATS', label: 'Restoration of BDS seats 50 → 100', form: 'Form 3', currentIntake: 50, proposedIntake: 100,
        fee: '₹3,00,000', status: 'Not considered — intake capped at 50',
        decision: { outcome: 'NOT_CONSIDERED_THIS_STAGE', date: '2026-05-21', body: 'DARB → UGPGDEB', notes: 'Gross deficiencies: hospital manpower rosters absent, non-functional chairs, library/hostel inadequate, Forms 16 missing, Fire & Safety expired. Intake restricted to 50 for AY 2026-27; UG-PG DE Board consulted before final decision.' },
        timeline: [
          { date: '2026-02-01', event: 'Compliance report against memo of 01 Feb 2026', actor: 'College' },
          { date: '2026-04-24', event: 'Compliance verification — multiple shortfalls re-confirmed', actor: 'Assessors ×2' },
          { date: '2026-05-21', event: 'DARB: restoration not considered; cap 50', actor: 'DARB' },
        ],
        deficiencies: [
          { section: 'Hospital manpower', found: 'Nursing/health/engineering rosters not produced', required: 'Annexure I cadres', severity: 'critical', status: 'open', clause: 'Annexure I' },
          { section: 'Equipment', found: '14 dental chairs non-functional', required: 'All functional', severity: 'critical', status: 'open', clause: 'Annexure II' },
          { section: 'Fire & Safety', found: 'Certificate expired 17 Feb 2026', required: 'Annual validity', severity: 'critical', status: 'open', clause: 'Proforma §IV' },
          { section: 'Faculty records', found: 'Forms 16 missing for 9 faculty', required: 'Form 16 + salary proof', severity: 'major', status: 'open', clause: 'Proforma §V' },
          { section: 'Patient records', found: 'OPD census mismatch desk vs departments', required: 'Consistent registers', severity: 'major', status: 'open', clause: 'Proforma §III' },
        ],
      },
    ],
    inspections: [
      { id: 'INS-2026-090', date: '2026-04-24', type: 'Seat restoration (compliance verification)', mode: 'AI Self-Walkthrough', assessors: ['Dr. N. Verma (PB)', 'Dr. R. Nargotra (JK)'], score: 52, verdict: 'Deficient', anomalies: 5 },
    ],
  },

  // Name-change NOC — no statutory provision (Sharda pattern) + healthy ops.
  'dc-008': {
    attachment: { mode: 'medical-college', name: 'Madras Central Medical College', distanceKm: 5.5, ownCampus100BedHospital: false, mouValidTill: '2029-06-30', verified: 'GPS drive 19 Apr 2026' },
    certificates: [
      { key: 'essentiality', label: 'Essentiality Certificate (Form 4)', ref: 'TN/DME/EC/2003/021', validTill: 'Permanent', status: 'valid' },
      { key: 'affiliation', label: 'University affiliation (TN Dr. MGR Medical University)', ref: 'MGRMU/2026/0312', validTill: '2027-05-31', status: 'valid' },
      { key: 'fire', label: 'Fire & Safety certificate', ref: 'TNFS/CHN/2026/733', validTill: '2027-02-21', status: 'valid' },
      { key: 'aerb', label: 'AERB radiology licence', ref: 'AERB/DR/2025/6618', validTill: '2030-03-31', status: 'valid' },
    ],
    guarantees: [],
    committees: { antiRagging: true, ethics: 'ECR/095/Inst/TN/2014', posh: true, tcc: true, raggingCases: 0 },
    applications: [
      {
        id: 'APP-2026-0509', year: '2026-27', workflowKey: 'WORKFLOW_7_COMPLIANCE_VERIFICATION', label: 'NOC for change of college name', form: '—', proposedIntake: 100,
        fee: '—', status: 'Pending policy clarification',
        decision: { outcome: 'PENDING_POLICY_CLARIFICATION', date: '2026-05-21', body: 'DARB → NDC', notes: 'No provision under the Dentists Act / NDC Act 2023 for name-change NOC — forwarded to the Commission for guidance.' },
        timeline: [
          { date: '2026-04-13', event: 'Name-change NOC requested', actor: 'College' },
          { date: '2026-05-21', event: 'Forwarded to NDC — no statutory provision', actor: 'DARB' },
        ],
        deficiencies: [],
      },
    ],
    inspections: [
      { id: 'INS-2025-310', date: '2025-11-12', type: 'Periodic', mode: 'AI Self-Walkthrough', assessors: ['Virtual Observer: Dr. V. Pillai (KL)'], score: 93, verdict: 'Recommended', anomalies: 0 },
    ],
  },

  // Seat increase under process — geo-compliance failing (Tirumala pattern).
  'dc-009': {
    attachment: { mode: 'medical-college', name: 'Kamakhya Medical College, Guwahati', distanceKm: 12.4, ownCampus100BedHospital: false, mouValidTill: '2027-07-31', verified: 'GPS drive 02 May 2026' },
    certificates: [
      { key: 'essentiality', label: 'Essentiality Certificate (Form 4)', ref: 'AS/DME/EC/2017/144', validTill: 'Permanent', status: 'valid' },
      { key: 'affiliation', label: 'University affiliation (SSUHS)', ref: 'SSUHS/2026/0871', validTill: '2027-04-30', status: 'valid' },
      { key: 'fire', label: 'Fire & Safety certificate', ref: 'ASFS/GHY/2026/190', validTill: '2027-01-08', status: 'valid' },
      { key: 'aerb', label: 'AERB radiology licence', ref: 'AERB/DR/2023/3104', validTill: '2028-05-31', status: 'valid' },
    ],
    guarantees: [],
    committees: { antiRagging: true, ethics: 'ECR/655/Inst/AS/2023', posh: true, tcc: true, raggingCases: 1 },
    applications: [
      {
        id: 'APP-2026-0561', year: '2026-27', workflowKey: 'WORKFLOW_2_INCREASE_BDS_MDS_SEATS', label: 'Increase of BDS seats 50 → 100', form: 'Form 3', currentIntake: 50, proposedIntake: 100,
        fee: '₹3,00,000', status: 'Under DCI scrutiny',
        decision: { outcome: 'UNDER_PROCESS', date: null, body: null, notes: 'Geo-compliance gate failing: medical college 12.4 km by road (limit 10 km; 30 km relaxation needs an owned campus 100-bed hospital). One ragging case on record.' },
        timeline: [
          { date: '2026-06-20', event: 'Form 3 filed (window 15 Jun – 7 Jul)', actor: 'College' },
          { date: '2026-07-08', event: 'Technical scrutiny started — geo flag raised', actor: 'DCI Secretariat' },
        ],
        deficiencies: [
          { section: 'Medical-college attachment', found: '12.4 km by road (GPS-verified)', required: '≤10 km (or ≤30 km with campus hospital)', severity: 'critical', status: 'open', clause: 'Reg 6(2)(h)' },
          { section: 'Anti-ragging', found: '1 case reported in 2025-26', required: 'Zero tolerance', severity: 'major', status: 'open', clause: 'Proforma checklist' },
        ],
      },
    ],
    inspections: [
      { id: 'INS-2026-130', date: '2026-05-02', type: 'Seat increase (scrutiny visit)', mode: 'AI Self-Walkthrough', assessors: ['Virtual Observer: Dr. H. Borah (AS)'], score: 69, verdict: 'Conditional', anomalies: 2 },
    ],
  },

  // Withdrawal of recognition initiated (Rajas pattern).
  'dc-010': {
    attachment: { mode: 'govt-tieup', name: 'Taluk Hospital, Tirunelveli (shown as tie-up)', distanceKm: 16.0, ownCampus100BedHospital: false, mouValidTill: '2026-01-31', verified: 'GPS drive 07 May 2026 — 16.0 km (declared: on-campus)' },
    certificates: [
      { key: 'essentiality', label: 'Essentiality Certificate — court order produced in lieu', ref: 'W.P.(C) 9912/2025', validTill: '—', status: 'invalid' },
      { key: 'affiliation', label: 'University affiliation — 2024-25 only, none for 2025-26', ref: 'MGRMU/2024/0668', validTill: '2025-05-31', status: 'expired' },
      { key: 'fire', label: 'Fire & Safety certificate', ref: 'TNFS/TVL/2025/310', validTill: '2026-03-30', status: 'expired' },
      { key: 'aerb', label: 'AERB radiology licence', ref: 'AERB/DR/2020/1101', validTill: '2025-12-31', status: 'expired' },
    ],
    guarantees: [],
    committees: { antiRagging: false, ethics: null, posh: false, tcc: false, raggingCases: 2 },
    applications: [
      {
        id: 'APP-2026-0533', year: '2026-27', workflowKey: 'WORKFLOW_6_PERIODIC_INSPECTION', label: 'Periodic inspection — BDS (100) + MDS (multiple)', form: '—', proposedIntake: 100,
        fee: '₹1,00,000', status: 'Withdrawal of recognition initiated',
        decision: { outcome: 'WITHDRAWAL_INITIATED', date: '2026-05-21', body: 'DARB → UGPGDEB → Commission', notes: 'Initiation of withdrawal u/s 25(1)(f) NDC Act 2023 and stoppage of BDS & MDS admissions from AY 2026-27. State Govt to relocate enrolled students. Fraud indicators: hospital 16 km shown as on-campus, inpatient case sheets absent, patient interview contradicts records, court orders in lieu of certificates/vouchers.' },
        timeline: [
          { date: '2026-05-07', event: 'Periodic AI inspection — anomaly storm (8 flags)', actor: 'DantaDrishti + 3 assessors' },
          { date: '2026-05-08', event: 'Patient-census mismatch & GPS distance fraud confirmed', actor: 'Anomaly Sentinel' },
          { date: '2026-05-21', event: 'DARB: initiate withdrawal of recognition + stop admissions', actor: 'DARB' },
          { date: '2026-06-04', event: 'UG-PG DE Board consultation opened; hearing scheduled', actor: 'UGPGDEB' },
        ],
        deficiencies: [
          { section: 'Hospital', found: 'ICU (4) & critical care (6) beds absent; 20 sq m/bed not met; declared on-campus, GPS shows 16 km', required: 'Annexure I + truthful declaration', severity: 'critical', status: 'open', clause: 'Annexure I · Reg 6(2)(h)' },
          { section: 'Documents', found: 'Court orders produced instead of Essentiality Certificate & purchase vouchers', required: 'Statutory certificates', severity: 'critical', status: 'open', clause: 'Reg 6(2)(e)' },
          { section: 'Patient records', found: 'Inpatient case sheets absent; interviewed patient contradicts admission record', required: 'Genuine clinical material', severity: 'critical', status: 'open', clause: 'Proforma §III' },
          { section: 'Medical staff', found: 'Orthopaedics, Radiology, Community Medicine — none available', required: 'Annexure I roster', severity: 'critical', status: 'open', clause: 'Annexure I' },
          { section: 'Affiliation', found: 'No university affiliation for 2025-26', required: 'Current-year affiliation', severity: 'critical', status: 'open', clause: 'Reg 6(2)(f)' },
        ],
      },
    ],
    inspections: [
      { id: 'INS-2026-152', date: '2026-05-07', type: 'Periodic', mode: 'AI Self-Walkthrough + 3 assessors', assessors: ['Dr. SPK K. Babu (PY)', 'Dr. G. Prasad (HP)', 'Dr. B. Mishra (CG)'], score: 31, verdict: 'Deficient', anomalies: 8 },
    ],
  },
};

export function getCollegeHistory(collegeId) {
  return COLLEGE_HISTORY[collegeId] || null;
}

/** Merge applications + inspections into a single dated timeline (desc). */
export function buildCollegeTimeline(history) {
  if (!history) return [];
  const entries = [];
  history.applications.forEach((a) => {
    a.timeline.forEach((t) => entries.push({ ...t, kind: 'application', appId: a.id, label: a.label, workflowKey: a.workflowKey }));
    if (a.decision?.date) entries.push({ date: a.decision.date, event: DECISION_OUTCOMES[a.decision.outcome]?.label || a.decision.outcome, detail: a.decision.notes, actor: a.decision.body, kind: 'decision', appId: a.id, outcome: a.decision.outcome, label: a.label });
  });
  history.inspections.forEach((i) => entries.push({ date: i.date, event: `${i.type} inspection — score ${i.score}/100 (${i.verdict})`, actor: i.assessors.join(' · '), kind: 'inspection', insId: i.id, score: i.score, verdict: i.verdict, anomalies: i.anomalies, mode: i.mode }));
  return entries.sort((a, b) => (a.date < b.date ? 1 : -1));
}
