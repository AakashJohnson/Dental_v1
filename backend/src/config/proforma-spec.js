// ── DCI Inspection Proforma — declarative spec ──────────────────────────────
// Faithful (structurally) to the BDS Recognition Inspection Proforma and the
// DCI Establishment of New Dental Colleges Regulations 2006 (see /medical-docs).
// This single spec drives BOTH the institute-facing wizard (served via the API)
// AND server-side compliance scoring (computeProformaCompliance below).
//
// Field types: text | textarea | email | tel | number | area | enum | boolean
//   - `min` on number/area marks a statutory minimum (used for compliance).
//   - `intakeMin: { 50, 100 }` provides per-intake minimums (overrides `min`).
// Tables: rows each carry a `required` (or `req50`/`req100`); the institute fills
//   an `available` count; compliance compares available >= required.

export const INTAKES = [50, 100];

// Top-level statutory minimums keyed by intake (Reg. 6 + proforma).
export const DCI_MINIMUMS = {
  landAcres: 5,
  leaseYears: 30,
  builtUp1stYear: { 50: 30000, 100: 60000 },
  builtUp3rdYear: { 50: 50000, 100: 100000 },
  hospitalBeds: 100,
  dentalChairs: { 50: 100, 100: 200 }, // full requirement (recognition)
  dentalChairsEstablishment: 10, // Reg. 6(2)(i) minimum to start
  clinicalMaterialPerDay: { 50: 100, 100: 150 },
  bankGuaranteeLakh: { 50: 100, 100: 200 },
  libraryAreaSqft: 8000,
};

const reqByIntake = (req50, req100) => ({ req50, req100 });

export const PROFORMA_SPEC = {
  version: 1,
  title: 'DCI Inspection Proforma — BDS (as per DCI Regulations 2006 & Revised BDS Regs 2007)',
  sections: [
    // ── I. Permissions ──────────────────────────────────────────────────────
    {
      key: 'permissions',
      title: 'I. Scrutiny of Requisite Permissions',
      icon: 'ShieldCheck',
      clause: 'Reg. 5 & 6',
      intro: 'Statutory permissions, registration and affiliation of the proposed dental college.',
      fields: [
        { key: 'collegeName', label: 'Name & Postal Address of Proposed Dental College', type: 'textarea', required: true },
        { key: 'email', label: 'Email for Correspondence', type: 'email', required: true },
        { key: 'phone', label: 'Telephone & Fax No.', type: 'tel' },
        { key: 'status', label: 'Status', type: 'enum', options: ['Government', 'Private'], required: true },
        { key: 'societyTrustReg', label: 'Registration details of the Society/Trust', type: 'text', required: true, clause: 'Reg. 6(1)(d)/(e)' },
        { key: 'dentalEducationObjective', label: 'Is dental education an objective of the applicant body?', type: 'boolean', required: true, critical: true, clause: 'Reg. 6(2)(a)' },
        { key: 'essentialityCertNo', label: 'Essentiality Certificate (Form 4) — No. & Date', type: 'text', required: true, critical: true, clause: 'Reg. 6(2)(e)' },
        { key: 'essentialityIssuedBy', label: 'Essentiality Certificate — Issued By', type: 'text' },
        { key: 'essentialityValidUpto', label: 'Essentiality Certificate — Valid Upto', type: 'text' },
        { key: 'affiliationUniversity', label: 'University Affiliation (Form 5) — Name of University', type: 'text', required: true, critical: true, clause: 'Reg. 6(2)(f)' },
        { key: 'affiliationType', label: 'Affiliation Status', type: 'enum', options: ['Consent', 'Provisional', 'Permanent'] },
        { key: 'affiliationValidUpto', label: 'Affiliation Valid Upto (must cover current session)', type: 'text' },
        { key: 'studentsNotAdmitted', label: 'Confirm: students NOT already admitted to the proposed college', type: 'boolean', required: true, clause: 'Reg. 6(2)(g)' },
      ],
    },

    // ── II(a). Medical College Attachment ───────────────────────────────────
    {
      key: 'attachment',
      title: 'II(a). Medical College Attachment',
      icon: 'Hospital',
      clause: 'Reg. 6(2)(h)',
      intro: 'Attachment with a NMC-approved medical college within 10 km (relaxable to 30 km if own 100-bed hospital).',
      fields: [
        { key: 'medicalCollegeType', label: 'Type', type: 'enum', options: ['Private Medical College', 'Govt. Medical College', 'Own Hospital (no attachment)'] },
        { key: 'medicalCollegeName', label: 'Name & Address of Medical College', type: 'textarea' },
        { key: 'nmcApproved', label: 'Medical College approved/recognized by NMC?', type: 'boolean', clause: 'Reg. 6(2)(h)' },
        { key: 'distanceKm', label: 'Distance from Dental College by road (km)', type: 'number', max: 30 },
        { key: 'mouSigned', label: 'MOU signed by competent authorities (copy attached)?', type: 'boolean' },
        { key: 'mouValidityYears', label: 'MOU validity (years, ≥5)', type: 'number', min: 5 },
      ],
    },

    // ── II(b). 100-Bed General Hospital ─────────────────────────────────────
    {
      key: 'hospital',
      title: 'II(b). 100-Bed General Hospital',
      icon: 'BedDouble',
      clause: 'Annexure I · NABH',
      intro: 'Requirement of the 100-bedded General Hospital for clinical teaching of BDS students (NABH parameters).',
      fields: [
        { key: 'hospitalType', label: 'Hospital Type', type: 'enum', options: ['Own Hospital', 'Private Hospital', 'Govt. General Hospital'] },
        { key: 'hospitalName', label: 'Name & full address of Hospital', type: 'textarea' },
        { key: 'hospitalPermission', label: 'Permission of the attached 100-bed hospital issued by Competent Authority?', type: 'boolean' },
        { key: 'cmoName', label: 'Name of the CMO with Tel/Mobile No.', type: 'text' },
        { key: 'hospitalDistanceKm', label: 'Distance of Hospital from Dental College (km)', type: 'number' },
        { key: 'totalBeds', label: 'Total Number of Beds in Hospital', type: 'number', min: 100, critical: true, clause: 'Reg. 6(2)(h)' },
      ],
      tables: [
        {
          key: 'beds',
          title: 'Bed Distribution (Department-wise)',
          clause: 'Annexure I',
          rows: [
            { key: 'genMedical', label: 'General Ward – Medical (incl. allied)', required: 30 },
            { key: 'genSurgical', label: 'General Ward – Surgical (incl. allied, 25+5 OMFS)', required: 30, critical: true },
            { key: 'privateWard', label: 'Private Ward (A/C & Non-A/C)', required: 9 },
            { key: 'maternity', label: 'Maternity Ward', required: 15 },
            { key: 'paediatric', label: 'Paediatric Ward', required: 6 },
            { key: 'icu', label: 'Intensive Care Services (4%)', required: 4 },
            { key: 'ccu', label: 'Critical Care Services (6%)', required: 6 },
          ],
        },
        {
          key: 'manpower',
          title: 'Medical Manpower (NABH/NMC)',
          clause: 'Annexure I',
          rows: [
            { key: 'genSurgery', label: 'General Surgery', required: 2 },
            { key: 'genMedicine', label: 'General Medicine', required: 2 },
            { key: 'obg', label: 'Obstetrics & Gynaecology', required: 2 },
            { key: 'ent', label: 'ENT', required: 2 },
            { key: 'paediatrics', label: 'Paediatrics', required: 2 },
            { key: 'anaesthesia', label: 'Anaesthesia', required: 2 },
            { key: 'orthopaedics', label: 'Orthopaedics', required: 2 },
            { key: 'pharmacologist', label: 'Pharmacologist', required: 1 },
            { key: 'radiologist', label: 'Radiologist', required: 1 },
          ],
        },
      ],
    },

    // ── III. Land & Built-up ────────────────────────────────────────────────
    {
      key: 'land',
      title: 'III. Land & Built-up Area',
      icon: 'LandPlot',
      clause: 'Reg. 6(2)(c)',
      intro: '≥5 acres owned or on ≥30-yr lease; phased built-up area; hostels (50%) + staff quarters on same plot.',
      fields: [
        { key: 'landAcres', label: 'Plot of land (acres)', type: 'number', min: 5, critical: true, clause: 'Reg. 6(2)(c)' },
        { key: 'ownership', label: 'Ownership', type: 'enum', options: ['Owned', 'Long-term lease (≥30 yrs)'], required: true },
        { key: 'leaseYears', label: 'Lease tenure (years, if leased)', type: 'number', min: 30 },
        { key: 'singlePlot', label: 'College, hostels & staff quarters on the SAME plot?', type: 'boolean', clause: 'Reg. 6(2)(d)' },
        { key: 'builtUp1st', label: 'Built-up area — 1st year (sq.ft.)', type: 'area', intakeMin: { 50: 30000, 100: 60000 }, critical: true },
        { key: 'builtUp3rd', label: 'Built-up area — 3rd year (sq.ft.)', type: 'area', intakeMin: { 50: 50000, 100: 100000 } },
        { key: 'hostelBoys', label: 'Separate hostel block for boys?', type: 'boolean', clause: 'Reg. 6(2)(d)' },
        { key: 'hostelGirls', label: 'Separate hostel block for girls?', type: 'boolean', clause: 'Reg. 6(2)(d)' },
        { key: 'hostelCapacityPct', label: 'Hostel capacity (% of total intake, ≥50)', type: 'number', min: 50 },
        { key: 'staffQuarters', label: 'Staff quarters available on plot?', type: 'boolean' },
      ],
    },

    // ── V. Infrastructure & Functional Requirements ─────────────────────────
    {
      key: 'infrastructure',
      title: 'V. Infrastructure & Functional Requirements',
      icon: 'Building2',
      clause: 'Reg. · BDS Regs 2007',
      intro: '60% of total construction completed before college start; full construction before 3rd year. Areas in sq.ft.',
      tables: [
        {
          key: 'areas',
          title: 'Area Requirements (sq.ft.)',
          unit: 'sq.ft.',
          rows: [
            { key: 'adminBlock', label: 'Administrative Block (Dean, AO, meeting, office, stores, pantry)', required: 3000 },
            { key: 'hodRoom', label: 'HODs Room', required: 180 },
            { key: 'readersRoom', label: 'Readers’ Room', required: 150 },
            { key: 'lecturersRoom', label: 'Lecturers’ Room', required: 300 },
            { key: 'lectureHalls', label: 'Lecture Halls (4)', required: 6400, critical: true },
            { key: 'seminarRoom', label: 'Seminar Room', required: 400 },
            { key: 'centralStores', label: 'Central Stores', required: 800 },
            { key: 'maintenanceRoom', label: 'Maintenance Room', required: 1000 },
            { key: 'medicalStores', label: 'Medical Stores', required: 300 },
            { key: 'amenities', label: 'Amenities Area (locker/common/change rooms)', required: 3200 },
            { key: 'cafeteria', label: 'Cafeteria (100 people)', required: 1500 },
            { key: 'examHall', label: 'Examination Hall (250 students)', required: 3600 },
            { key: 'auditorium', label: 'Auditorium (≥500 people)', required: 4000 },
          ],
        },
        {
          key: 'dentalLabs',
          title: 'I. Dental Subject Laboratories (sq.ft.)',
          unit: 'sq.ft.',
          rows: [
            { key: 'preProstho', label: 'Pre-Clinical Prosthodontics & Dental Material Lab', required: 3000 },
            { key: 'preConservative', label: 'Pre-clinical Conservative Lab', required: 2500 },
            { key: 'oralBiology', label: 'Oral Biology & Oral Pathology Lab (50 students)', required: 2300 },
            { key: 'orthoPedoLab', label: 'Orthodontics & Pedodontics Lab', required: 1500 },
          ],
        },
        {
          key: 'medicalLabs',
          title: 'II. Medical Subject Laboratories (sq.ft.) — if no medical-college attachment',
          unit: 'sq.ft.',
          rows: [
            { key: 'anatomy', label: 'Anatomy (Dissection Hall, Museum, Histology, Staff)', required: 2500 },
            { key: 'physiology', label: 'Physiology (Haematology, Clinical Lab, Staff)', required: 2500 },
            { key: 'pathMicro', label: 'General Pathology & Microbiology', required: 2500 },
            { key: 'biochemistry', label: 'Biochemistry', required: 2500 },
            { key: 'pharmacology', label: 'Pharmacology', required: 2500 },
          ],
        },
      ],
    },

    // ── VI(a). Dental Teaching Staff ────────────────────────────────────────
    {
      key: 'dentalFaculty',
      title: 'VI(a). Dental Teaching Staff',
      icon: 'Users',
      clause: 'BDS Regs 2007 · Annexure III',
      intro: 'Department-wise teaching faculty (Professor / Reader / Lecturer) for 100 admissions. Enter sanctioned/available count per department.',
      tables: [
        {
          key: 'departments',
          title: 'Faculty by Department (count available vs required)',
          rows: [
            { key: 'prostho', label: 'Prosthodontics & Crown & Bridge', required: 5, critical: true },
            { key: 'oralPath', label: 'Oral & Maxillofacial Pathology & Oral Microbiology', required: 3 },
            { key: 'conservative', label: 'Conservative Dentistry & Endodontics', required: 5, critical: true },
            { key: 'omfs', label: 'Oral & Maxillofacial Surgery', required: 5, critical: true },
            { key: 'perio', label: 'Periodontology', required: 4 },
            { key: 'ortho', label: 'Orthodontics & Dentofacial Orthopedics', required: 4 },
            { key: 'pedo', label: 'Paediatric & Preventive Dentistry', required: 3 },
            { key: 'omr', label: 'Oral Medicine & Radiology', required: 3 },
            { key: 'phd', label: 'Public Health Dentistry', required: 3 },
            { key: 'lecturersMds', label: 'Lecturers — MDS (25%)', required: 10 },
            { key: 'tutorsBds', label: 'Tutors — BDS (75%)', required: 30 },
          ],
        },
      ],
    },

    // ── VI(b). Medical Teaching Staff ───────────────────────────────────────
    {
      key: 'medicalFaculty',
      title: 'VI(b). Medical Teaching Staff (Basic Sciences)',
      icon: 'Stethoscope',
      clause: 'BDS Regs 2007',
      intro: 'Basic medical science faculty (applicable when no medical-college attachment).',
      tables: [
        {
          key: 'basicSciences',
          title: 'Basic Science Faculty (count available vs required)',
          rows: [
            { key: 'anatomy', label: 'Anatomy', required: 2 },
            { key: 'physiology', label: 'Physiology', required: 2 },
            { key: 'biochemistry', label: 'Biochemistry', required: 1 },
            { key: 'pharmacology', label: 'Pharmacology', required: 2 },
            { key: 'pathology', label: 'General Pathology', required: 2 },
            { key: 'microbiology', label: 'Microbiology', required: 1 },
            { key: 'genMedicine', label: 'General Medicine', required: 1 },
            { key: 'genSurgery', label: 'General Surgery', required: 1 },
            { key: 'anaesthesia', label: 'Anaesthesia', required: 1 },
          ],
        },
      ],
    },

    // ── VII. Central Library ────────────────────────────────────────────────
    {
      key: 'library',
      title: 'VII. Central Library',
      icon: 'Library',
      clause: 'Reg. · NML E-Consortium',
      intro: 'Total area ≥8000 sq.ft; seating ≥50% of strength; books & journals per the proforma.',
      fields: [
        { key: 'libraryArea', label: 'Total Library Area (sq.ft.)', type: 'area', min: 8000, critical: true },
        { key: 'seatingCapacity', label: 'Seating Capacity (≥50% of student strength)', type: 'number' },
        { key: 'totalBooks', label: 'Total Number of Books (≥5 titles & 10 volumes per subject)', type: 'number', min: 100 },
        { key: 'totalJournals', label: 'Total Journals (national + international per specialty)', type: 'number', min: 26 },
        { key: 'eConsortium', label: 'E-Consortium connected to National Medical Library?', type: 'boolean' },
        { key: 'eJournals', label: 'E-Journals provision (≥50% print)?', type: 'boolean' },
      ],
    },

    // ── VIII + IX. Equipment & Dental Departments ───────────────────────────
    {
      key: 'equipment',
      title: 'VIII–IX. Major Equipment & Dental Departments',
      icon: 'Wrench',
      clause: 'Annexure II',
      intro: 'Electrically-operated dental chairs (full requirement 200 for 100 seats) + department-wise major equipment. Enter available counts.',
      fields: [
        { key: 'totalChairs', label: 'Total functional electrical dental chairs (as per spec)', type: 'number', intakeMin: { 50: 100, 100: 200 }, critical: true, clause: 'Annexure II' },
        { key: 'chairsFunctional', label: 'All chairs functioning & electrically operated?', type: 'boolean' },
      ],
      tables: [
        {
          key: 'prosthoDept',
          title: 'IX. Prosthodontics & Crown & Bridge',
          rows: [
            { key: 'chairs', label: 'Dental Chairs & Units', required: 34, critical: true },
            { key: 'articulator', label: 'Semi Adjustable Articulator (with Face Bow)', required: 2 },
            { key: 'tracer', label: 'Extra/Intra Oral Tracer', required: 2 },
            { key: 'dewaxing', label: 'Dewaxing Unit', required: 3 },
            { key: 'lightCure', label: 'Light Cure Unit', required: 2 },
            { key: 'castingMachine', label: 'Dental Casting Machine (Centrifugal)', required: 1 },
            { key: 'autoclave', label: 'Autoclave (135°C, ≥20L)', required: 2 },
            { key: 'porcelainFurnace', label: 'Porcelain Furnace', required: 2 },
            { key: 'phantomHeads', label: 'Phantom Heads', required: 50 },
          ],
        },
        {
          key: 'conservativeDept',
          title: 'IX. Conservative Dentistry & Endodontics',
          rows: [
            { key: 'chairs', label: 'Dental Chairs & Units', required: 30, critical: true },
            { key: 'lightCure', label: 'Light Cure Unit', required: 4 },
            { key: 'apexLocator', label: 'Apex Locator', required: 2 },
            { key: 'rvg', label: 'RVG / Intra-oral Sensor', required: 1 },
            { key: 'ultrasonic', label: 'Ultrasonic Endo Unit', required: 2 },
            { key: 'autoclave', label: 'Autoclave', required: 2 },
          ],
        },
        {
          key: 'omfsDept',
          title: 'IX. Oral & Maxillofacial Surgery',
          rows: [
            { key: 'chairs', label: 'Dental Chairs & Units', required: 25, critical: true },
            { key: 'otTables', label: 'OT Tables (major/minor)', required: 2, critical: true },
            { key: 'boylesApparatus', label: "Boyle's Apparatus", required: 1 },
            { key: 'monitors', label: 'Patient Monitors', required: 2 },
            { key: 'omfsBeds', label: 'Earmarked OMFS Beds', required: 5, critical: true },
          ],
        },
        {
          key: 'perioDept',
          title: 'IX. Periodontology',
          rows: [
            { key: 'chairs', label: 'Dental Chairs & Units', required: 15 },
            { key: 'ultrasonicScaler', label: 'Ultrasonic Scalers', required: 4 },
            { key: 'electrocautery', label: 'Electrocautery Unit', required: 1 },
            { key: 'autoclave', label: 'Autoclave', required: 1 },
          ],
        },
        {
          key: 'orthoDept',
          title: 'IX. Orthodontics & Dentofacial Orthopedics',
          rows: [
            { key: 'chairs', label: 'Dental Chairs & Units', required: 15 },
            { key: 'cephalostat', label: 'Cephalostat / Tracing Setup', required: 1 },
            { key: 'spotWelder', label: 'Spot Welder', required: 2 },
            { key: 'lathe', label: 'Lathe / Lab Setup', required: 2 },
          ],
        },
        {
          key: 'pedoDept',
          title: 'IX. Paediatric & Preventive Dentistry',
          rows: [
            { key: 'chairs', label: 'Dental Chairs & Units', required: 15 },
            { key: 'paedChairs', label: 'Paediatric Operatory Chairs', required: 2 },
            { key: 'xray', label: 'Intra-oral X-ray', required: 1 },
          ],
        },
        {
          key: 'omrDept',
          title: 'IX. Oral Medicine & Radiology',
          rows: [
            { key: 'chairs', label: 'Dental Chairs & Units', required: 15 },
            { key: 'iopa', label: 'IOPA X-ray Units', required: 2, critical: true },
            { key: 'opg', label: 'OPG / Panoramic X-ray', required: 1, critical: true },
            { key: 'rvg', label: 'RVG / Digital Sensor', required: 1 },
            { key: 'leadAprons', label: 'Lead Aprons (AERB)', required: 4 },
          ],
        },
        {
          key: 'phdDept',
          title: 'IX. Public Health Dentistry',
          rows: [
            { key: 'chairs', label: 'Dental Chairs & Units', required: 10 },
            { key: 'mobileClinic', label: 'Mobile Dental Clinic (Van)', required: 1, critical: true },
            { key: 'portableChairs', label: 'Portable Dental Chairs (field)', required: 2 },
          ],
        },
        {
          key: 'oralPathDept',
          title: 'IX. Oral Pathology & Microbiology',
          rows: [
            { key: 'microscopes', label: 'Binocular Microscopes', required: 10 },
            { key: 'microtome', label: 'Microtome', required: 1 },
            { key: 'tissueProcessor', label: 'Tissue Processor', required: 1 },
            { key: 'centrifuge', label: 'Centrifuge', required: 1 },
          ],
        },
      ],
    },

    // ── Clinical Material ───────────────────────────────────────────────────
    {
      key: 'clinicalMaterial',
      title: 'Clinical Material (New Patients / Day)',
      icon: 'Activity',
      clause: 'Proforma',
      intro: 'Minimum new patients per day: 100 (50 seats) / 150 (100 seats).',
      fields: [
        { key: 'newPatientsPerDay', label: 'New patients per day (OPD)', type: 'number', intakeMin: { 50: 100, 100: 150 }, critical: true },
        { key: 'opdRegisterMaintained', label: 'OPD/IPD registers maintained & verifiable?', type: 'boolean' },
      ],
    },

    // ── Statutory Compliance Checklist (proforma points 12–29) ──────────────
    {
      key: 'statutory',
      title: 'Statutory Compliance Checklist',
      icon: 'ClipboardCheck',
      clause: 'Proforma 12–29',
      intro: 'Mandatory institutional compliances verified during inspection.',
      fields: [
        { key: 'antiRagging', label: 'Anti-Ragging Committee constituted (no incidents last year)?', type: 'boolean', required: true },
        { key: 'biomedicalWaste', label: 'Bio-Medical Waste disposal & management in place?', type: 'boolean', required: true, critical: true },
        { key: 'fireSafety', label: 'Fire & Safety Certificate obtained & renewed annually?', type: 'boolean', required: true, critical: true },
        { key: 'cctv', label: 'CCTV cameras installed & functional?', type: 'boolean', required: true },
        { key: 'biometric', label: 'DCI Biometric Attendance System installed & functional?', type: 'boolean', required: true, critical: true },
        { key: 'aerb', label: 'AERB Certification (radiology) obtained?', type: 'boolean', critical: true },
        { key: 'tobaccoCessation', label: 'Tobacco Cessation Centre established (2018 guidelines)?', type: 'boolean' },
        { key: 'ethicalCommittee', label: 'Ethical Committee registered (NECRBHR / DHR-CDSCO)?', type: 'boolean' },
        { key: 'posh', label: 'Prevention of Sexual Harassment (POSH) Committee constituted?', type: 'boolean', required: true },
        { key: 'naac', label: 'NAAC Accreditation (Rule 9, DCI Misc. Regs 2007)?', type: 'boolean' },
        { key: 'nirf', label: 'Participated in NIRF Ranking?', type: 'boolean' },
      ],
    },
  ],
};

// ── Compliance engine ───────────────────────────────────────────────────────
// Evaluates filled `data` (keyed by section.key) against the spec for an intake.
// Returns per-section scores, an overall weighted score, verdict, and a flat
// list of deficiencies (with clause) — reused by the AI report + scoring.

function minFor(field, intake) {
  if (field.intakeMin) return field.intakeMin[intake] ?? field.intakeMin[100];
  return field.min;
}
function rowReq(row, intake) {
  if (row.req50 != null || row.req100 != null) return intake <= 50 ? row.req50 : row.req100;
  return row.required;
}

export function computeProformaCompliance(data = {}, intake = 100) {
  const sections = [];
  const deficiencies = [];
  let weightTotal = 0;
  let weightMet = 0;
  let criticalMissing = false;

  for (const section of PROFORMA_SPEC.sections) {
    const sdata = data[section.key] || {};
    const items = [];

    const evalItem = ({ label, met, required, available, critical, clause }) => {
      const weight = critical ? 2 : 1;
      weightTotal += weight;
      if (met) weightMet += weight;
      else {
        if (critical) criticalMissing = true;
        deficiencies.push({ section: section.title, label, required, available, clause: clause || section.clause, critical: !!critical });
      }
      items.push({ label, met, required, available, critical: !!critical, clause: clause || section.clause });
    };

    for (const field of section.fields || []) {
      const val = sdata[field.key];
      const min = minFor(field, intake);
      if (field.type === 'boolean' && (field.required || field.critical)) {
        evalItem({ label: field.label, met: val === true, required: 'Yes', available: val ? 'Yes' : 'No', critical: field.critical, clause: field.clause });
      } else if ((field.type === 'number' || field.type === 'area') && min != null) {
        const num = Number(val) || 0;
        evalItem({ label: field.label, met: num >= min, required: min, available: num, critical: field.critical, clause: field.clause });
      } else if (field.required) {
        const filled = val != null && String(val).trim() !== '';
        evalItem({ label: field.label, met: filled, required: 'provided', available: filled ? 'provided' : '—', critical: field.critical, clause: field.clause });
      }
    }

    for (const table of section.tables || []) {
      const tdata = sdata[table.key] || {};
      for (const row of table.rows || []) {
        const required = rowReq(row, intake);
        const available = Number(tdata[row.key]) || 0;
        evalItem({ label: `${table.title} · ${row.label}`, met: available >= required, required, available, critical: row.critical, clause: table.clause || section.clause });
      }
    }

    const total = items.length;
    const met = items.filter((i) => i.met).length;
    sections.push({ key: section.key, title: section.title, total, met, score: total ? Math.round((met / total) * 100) : 100, items });
  }

  const score = weightTotal ? Math.round((weightMet / weightTotal) * 100) : 0;
  let verdict = 'Deficient';
  if (score >= 80 && !criticalMissing) verdict = 'Recommended';
  else if (score >= 50) verdict = 'Conditional';

  return { score, verdict, criticalMissing, weightMet, weightTotal, sections, deficiencies, intake, computedAt: new Date() };
}

// ── Equipment-section (VIII–IX) compliance — drives the AI inspection report ──
// Scores ONLY the department-wise "Major Equipment & Dental Departments" section
// (Annexure II) of the proforma, reconciling each item the institute declared
// against the AI video-detected counts where the item is camera-verifiable.
// Returns a department-wise breakdown so the observer reviews exactly the same
// structure the AI report is generated from.
//
// Maps a proforma equipment field/row key → the detection requirementKey it can
// be cross-checked against. Only items a walkthrough camera can actually count
// are mapped; the rest are scored on the declared-vs-required basis (the proforma).
const EQUIPMENT_DETECT_MAP = {
  totalChairs: 'dental_chair',
};

export function computeEquipmentCompliance(data = {}, intake = 100, aiCounts = {}) {
  const section = PROFORMA_SPEC.sections.find((s) => s.key === 'equipment');
  const sdata = (data && data[section.key]) || {};
  const departments = [];
  const deficiencies = [];
  const anomalies = [];
  let weightTotal = 0;
  let weightMet = 0;
  let criticalMissing = false;

  // Evaluate one item: tally its weight, record deficiency/anomaly, return the row.
  const evalItem = (bucket, { key, label, required, available, met, critical, clause }) => {
    const detectKey = EQUIPMENT_DETECT_MAP[key];
    const detected = detectKey != null ? Number(aiCounts[detectKey] || 0) : null;
    const weight = critical ? 2 : 1;
    weightTotal += weight;
    if (met) weightMet += weight;
    else {
      if (critical) criticalMissing = true;
      deficiencies.push({ section: section.title, label, required, available, clause: clause || section.clause, critical: !!critical });
    }
    // Anomaly Sentinel: institute declared more than the AI could verify on camera.
    const claimedNum = Number(available);
    if (detected != null && claimedNum > 0 && detected < claimedNum * 0.6) {
      anomalies.push({
        requirementKey: detectKey,
        claimed: claimedNum,
        detected,
        severity: detected < claimedNum * 0.3 ? 'critical' : 'major',
        note: `Declared ${claimedNum} ${label}, AI detected ${detected}.`,
      });
    }
    bucket.push({ key, label, required, available, detected, met, critical: !!critical, clause: clause || section.clause });
  };

  // Section-level fields (total functional dental chairs + functional flag).
  const overview = [];
  for (const field of section.fields || []) {
    const val = sdata[field.key];
    const min = minFor(field, intake);
    if (field.type === 'boolean' && (field.required || field.critical)) {
      evalItem(overview, { key: field.key, label: field.label, required: 'Yes', available: val === true ? 'Yes' : 'No', met: val === true, critical: field.critical, clause: field.clause });
    } else if ((field.type === 'number' || field.type === 'area') && min != null) {
      const num = Number(val) || 0;
      evalItem(overview, { key: field.key, label: field.label, required: min, available: num, met: num >= min, critical: field.critical, clause: field.clause });
    }
  }
  if (overview.length) departments.push({ key: 'overview', title: 'Dental Chairs — Overall', clause: section.clause, items: overview });

  // Department-wise equipment tables (Prostho, Conservative, OMFS, … Oral Path).
  for (const table of section.tables || []) {
    const tdata = sdata[table.key] || {};
    const items = [];
    for (const row of table.rows || []) {
      const required = rowReq(row, intake);
      const num = Number(tdata[row.key]) || 0;
      evalItem(items, { key: row.key, label: row.label, required, available: num, met: num >= required, critical: row.critical, clause: table.clause || section.clause });
    }
    const met = items.filter((i) => i.met).length;
    departments.push({ key: table.key, title: table.title, clause: table.clause || section.clause, total: items.length, met, items });
  }

  const score = weightTotal ? Math.round((weightMet / weightTotal) * 100) : 0;
  let verdict = 'Deficient';
  if (score >= 80 && !criticalMissing) verdict = 'Recommended';
  else if (score >= 50) verdict = 'Conditional';

  return { score, verdict, criticalMissing, weightMet, weightTotal, departments, deficiencies, anomalies, intake, computedAt: new Date() };
}

export default PROFORMA_SPEC;
