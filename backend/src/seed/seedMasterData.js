// Seed master data + a set of demo users. Idempotent: clears the
// master-data collections then re-inserts. Run with: npm run seed
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';

import User from '../models/User.js';
import College from '../models/College.js';
import Workflow from '../models/Workflow.js';
import DocumentFamily from '../models/DocumentFamily.js';
import DocumentType from '../models/DocumentType.js';
import EquipmentRequirement from '../models/EquipmentRequirement.js';
import Regulation from '../models/Regulation.js';
import SiteContent from '../models/SiteContent.js';
import NormSet from '../models/NormSet.js';
import FeeSchedule from '../models/FeeSchedule.js';
import { DCI_MINIMUMS } from '../config/proforma-spec.js';

import {
  TAGLINES, TRUST_BAR, ELIGIBILITY, GUARANTEE, LAND_REQUIREMENTS, DENTAL_CHAIR_PLAN,
  PROCESS_PHASES, DOCUMENT_FAMILIES, PERSONAS, AI_AGENTS, COLLEGES, WORKFLOWS,
  EQUIPMENT_CHECKLIST, REGULATIONS,
} from './data.js';

async function seedSiteContent() {
  const entries = [
    { key: 'taglines', label: 'Hero taglines', value: TAGLINES },
    { key: 'trust_bar', label: 'Trust bar', value: TRUST_BAR },
    { key: 'eligibility', label: 'Eligibility rules (Reg. 6(1))', value: ELIGIBILITY },
    { key: 'guarantee', label: 'Bank guarantee rules', value: GUARANTEE },
    { key: 'land_requirements', label: 'Land & built-up requirements', value: LAND_REQUIREMENTS },
    { key: 'chair_plan', label: 'Phased dental chair plan', value: DENTAL_CHAIR_PLAN },
    { key: 'process_phases', label: '4-phase approval journey', value: PROCESS_PHASES },
    { key: 'personas', label: 'Portal personas', value: PERSONAS },
    { key: 'ai_agents', label: 'AI agents', value: AI_AGENTS },
    {
      key: 'about_detection',
      label: 'DantaDrishti detection method',
      value: {
        steps: [
          'Capture live video walkthrough.',
          'Detect objects using COCO-SSD in browser.',
          'Map detected objects to DCI Annexure-II categories.',
          'Score and generate report.',
        ],
      },
    },
  ];
  for (const e of entries) {
    await SiteContent.updateOne({ key: e.key }, { $set: e }, { upsert: true });
  }
  console.log(`[seed] site content: ${entries.length} entries`);
}

async function seedWorkflows() {
  await Workflow.deleteMany({});
  const docs = WORKFLOWS.map((w) => ({
    ...w,
    stages: (w.stages || []).map((s, i) => ({ ...s, order: i + 1 })),
  }));
  await Workflow.insertMany(docs);
  console.log(`[seed] workflows: ${docs.length}`);
}

async function seedEquipment() {
  await EquipmentRequirement.deleteMany({});
  const docs = EQUIPMENT_CHECKLIST.map((e, i) => ({
    key: e.key,
    label: e.label,
    clause: e.clause,
    min: e.min,
    note: e.note,
    cocoClasses: e.coco,
    icon: e.icon,
    critical: e.critical,
    order: i + 1,
  }));
  await EquipmentRequirement.insertMany(docs);
  console.log(`[seed] equipment requirements: ${docs.length}`);
}

async function seedDocumentFamilies() {
  await DocumentFamily.deleteMany({});
  await DocumentType.deleteMany({});
  let typeCount = 0;
  for (let i = 0; i < DOCUMENT_FAMILIES.length; i++) {
    const f = DOCUMENT_FAMILIES[i];
    const family = await DocumentFamily.create({
      family: f.family,
      clause: f.clause,
      count: f.count,
      order: i + 1,
    });
    const types = f.items.map((name, j) => ({
      familyId: family._id,
      name,
      clause: f.clause,
      isMandatory: true,
      order: j + 1,
    }));
    await DocumentType.insertMany(types);
    typeCount += types.length;
  }
  console.log(`[seed] document families: ${DOCUMENT_FAMILIES.length}, document types: ${typeCount}`);
}

async function seedRegulations() {
  await Regulation.deleteMany({});
  await Regulation.insertMany(REGULATIONS.map((r) => ({ ...r, regulationNo: 'DCI-2006', sourceDocument: 'DCI Establishment of New Dental Colleges Regulations, 2006' })));
  console.log(`[seed] regulations: ${REGULATIONS.length}`);
}

// City → [lat, lng] for plotting colleges on the 3D India map.
const CITY_GEO = {
  Pune: [18.52, 73.86], Hyderabad: [17.39, 78.49], Indore: [22.72, 75.86], Mysuru: [12.30, 76.64],
  Varanasi: [25.32, 82.97], Mangaluru: [12.91, 74.86], Jaipur: [26.91, 75.79], Chennai: [13.08, 80.27],
  Guwahati: [26.14, 91.74], 'New Delhi': [28.61, 77.21], Mumbai: [19.07, 72.88], Kolkata: [22.57, 88.36],
  Bengaluru: [12.97, 77.59], Ahmedabad: [23.02, 72.57], Lucknow: [26.85, 80.95], Bhopal: [23.26, 77.41],
  Patna: [25.59, 85.14], Bhubaneswar: [20.30, 85.82], Kochi: [9.93, 76.27], Chandigarh: [30.73, 76.78],
  Nagpur: [21.15, 79.09], Visakhapatnam: [17.69, 83.22], Dehradun: [30.32, 78.03], Raipur: [21.25, 81.63],
};

// Additional colleges so the national map reads as a real network.
const EXTRA_COLLEGES = [
  { collegeCode: 'dc-010', name: 'Capital Dental Institute', city: 'New Delhi', state: 'Delhi', grade: 'A', intake: 100, chairs: 215, beds: 130, establishedYear: 2005, status: 'Recognised', programs: ['BDS', 'MDS'] },
  { collegeCode: 'dc-011', name: 'Gateway Dental College', city: 'Mumbai', state: 'Maharashtra', grade: 'A', intake: 100, chairs: 205, beds: 120, establishedYear: 2008, status: 'Recognised', programs: ['BDS', 'MDS'] },
  { collegeCode: 'dc-012', name: 'Bengal Dental Academy', city: 'Kolkata', state: 'West Bengal', grade: 'B', intake: 100, chairs: 160, beds: 105, establishedYear: 2012, status: 'Permitted', programs: ['BDS'] },
  { collegeCode: 'dc-013', name: 'Garden City Dental College', city: 'Bengaluru', state: 'Karnataka', grade: 'A', intake: 100, chairs: 220, beds: 125, establishedYear: 2007, status: 'Recognised', programs: ['BDS', 'MDS'] },
  { collegeCode: 'dc-014', name: 'Sabarmati Dental Institute', city: 'Ahmedabad', state: 'Gujarat', grade: 'B', intake: 50, chairs: 110, beds: 100, establishedYear: 2015, status: 'Under Inspection', programs: ['BDS'] },
  { collegeCode: 'dc-015', name: 'Awadh Dental College', city: 'Lucknow', state: 'Uttar Pradesh', grade: 'C', intake: 50, chairs: 95, beds: 100, establishedYear: 2016, status: 'Deficient', programs: ['BDS'] },
  { collegeCode: 'dc-016', name: 'Kalinga Dental College', city: 'Bhubaneswar', state: 'Odisha', grade: 'B', intake: 50, chairs: 115, beds: 100, establishedYear: 2013, status: 'Permitted', programs: ['BDS'] },
  { collegeCode: 'dc-017', name: 'Backwaters Dental Institute', city: 'Kochi', state: 'Kerala', grade: 'A', intake: 100, chairs: 190, beds: 110, establishedYear: 2010, status: 'Recognised', programs: ['BDS', 'MDS'] },
  { collegeCode: 'dc-018', name: 'Magadh Dental College', city: 'Patna', state: 'Bihar', grade: 'C', intake: 50, chairs: 88, beds: 100, establishedYear: 2017, status: 'Under Inspection', programs: ['BDS'] },
];

async function seedColleges() {
  await College.deleteMany({});
  const all = [...COLLEGES, ...EXTRA_COLLEGES].map((c) => {
    const g = CITY_GEO[c.city];
    return g ? { ...c, geoLocation: { lat: g[0], lng: g[1] } } : c;
  });
  await College.insertMany(all);
  console.log(`[seed] colleges: ${all.length} (with geo: ${all.filter((c) => c.geoLocation).length})`);
}

// ── NormSets (B2) — versioned, intake/purpose-keyed statutory minimums ──────
async function seedNormSets() {
  await NormSet.deleteMany({});
  const purposes = ['Starting', 'Increase', 'Renewal', 'Recognition', 'Periodic'];
  const docs = [];
  for (const intake of [50, 100]) {
    for (const purpose of purposes) {
      // Chairs: "Starting" needs only the Reg 6(2)(i) minimum (10); every other
      // purpose needs the full department-wise complement (100 / 200).
      const chairs = purpose === 'Starting' ? DCI_MINIMUMS.dentalChairsEstablishment : DCI_MINIMUMS.dentalChairs[intake];
      docs.push({
        key: `BDS-${intake}-${purpose}`,
        regulationVersion: 'DCI-2006',
        course: 'BDS',
        intake,
        purpose,
        effectiveFrom: new Date('2006-01-01'),
        rules: [
          { key: 'dental_chair', label: 'Dental Chairs & Units', clause: 'Annexure II · Reg. 6(2)(i)', type: 'count', requiredValue: chairs, severity: 'gross', detectKey: 'dental_chair' },
          { key: 'hospital_bed', label: '100-Bed General Hospital', clause: 'Annexure I · Reg. 6(2)(h)', type: 'count', requiredValue: DCI_MINIMUMS.hospitalBeds, severity: 'gross', detectKey: 'hospital_bed' },
          { key: 'faculty', label: 'Teaching Faculty present', clause: 'Annexure III', type: 'count', requiredValue: 1, severity: 'major', detectKey: 'faculty' },
          { key: 'new_patients_day', label: 'New Patients / Day (OPD)', clause: 'Proforma III', type: 'count', requiredValue: DCI_MINIMUMS.clinicalMaterialPerDay[intake], severity: 'gross', detectKey: 'opd_census' },
          { key: 'builtUp1stYear', label: 'Built-up area, 1st year (sq.ft.)', clause: 'Reg. 6(2)(c)', type: 'numeric', requiredValue: DCI_MINIMUMS.builtUp1stYear[intake], severity: 'major' },
          { key: 'affiliation_valid', label: 'University Affiliation valid for session', clause: 'Reg. 6(2)(f)', type: 'validity_date', requiredValue: true, severity: 'gross', gating: true },
          { key: 'hostel_capacity_pct', label: 'Hostel capacity ≥ 50% of intake', clause: 'Reg. 6(2)(d)', type: 'ratio', requiredValue: { pct: 50 }, severity: 'minor' },
          { key: 'faculty_unique', label: 'No ghost/shared faculty across colleges', clause: 'Integrity', type: 'cross_entity', requiredValue: true, severity: 'integrity' },
        ],
      });
    }
  }
  await NormSet.insertMany(docs);
  console.log(`[seed] norm sets: ${docs.length} (intake × purpose, versioned)`);
}

// ── Fee schedule (C6) — POC figures derived from the spec (Reg 10/17/23) ────
async function seedFees() {
  await FeeSchedule.deleteMany({});
  const docs = [
    { workflowKey: 'WORKFLOW_1_NEW_COLLEGE_FIRST_PG', intake: 50, applicationFeeINR: 300000, bankGuaranteeLakh: 100, note: 'New college, 50 seats' },
    { workflowKey: 'WORKFLOW_1_NEW_COLLEGE_FIRST_PG', intake: 100, applicationFeeINR: 500000, bankGuaranteeLakh: 200, note: 'New college, 100 seats' },
    { workflowKey: 'WORKFLOW_2_INCREASE_BDS_MDS_SEATS', intake: null, applicationFeeINR: 200000, bankGuaranteeLakh: 50, note: 'Seat increase' },
    { workflowKey: 'WORKFLOW_3_RENEWAL_BDS_MDS', intake: null, applicationFeeINR: 100000, bankGuaranteeLakh: 0, note: 'Annual renewal' },
    { workflowKey: 'WORKFLOW_4_RECOGNITION_BDS_MDS', intake: null, applicationFeeINR: 150000, bankGuaranteeLakh: 0, note: 'Recognition' },
    { workflowKey: 'WORKFLOW_5_PRE_PG_INSPECTION', intake: null, applicationFeeINR: 250000, bankGuaranteeLakh: 60, note: 'Pre-PG (MDS degree)' },
    { workflowKey: 'WORKFLOW_6_PERIODIC_INSPECTION', intake: null, applicationFeeINR: 0, bankGuaranteeLakh: 0, note: 'Periodic (system-initiated)' },
    { workflowKey: 'WORKFLOW_7_COMPLIANCE_VERIFICATION', intake: null, applicationFeeINR: 50000, bankGuaranteeLakh: 0, note: 'Compliance verification' },
  ];
  await FeeSchedule.insertMany(docs);
  console.log(`[seed] fee schedule: ${docs.length}`);
}

async function seedUsers() {
  const demoUsers = [
    { name: 'Demo Applicant', email: 'applicant@example.com', role: 'applicant', password: 'apply123' },
    { name: 'Demo Dental College', email: 'college@dciportal.gov.in', legacyEmail: 'college@dantasetu.gov.in', role: 'college', password: 'college123' },
    { name: 'AI Inspector', email: 'inspector@dciportal.gov.in', legacyEmail: 'inspector@dantasetu.gov.in', role: 'inspector', password: 'inspect123' },
    { name: 'Field Assessor', email: 'assessor@dciportal.gov.in', legacyEmail: 'assessor@dantasetu.gov.in', role: 'assessor', password: 'assess123' },
    { name: 'Virtual Observer', email: 'observer@dciportal.gov.in', legacyEmail: 'observer@dantasetu.gov.in', role: 'observer', password: 'observe123' },
    { name: 'DCI Secretariat', email: 'dci@dciportal.gov.in', legacyEmail: 'dci@dantasetu.gov.in', role: 'dci', password: 'dci12345' },
    { name: 'Executive Committee', email: 'committee@dciportal.gov.in', legacyEmail: 'committee@dantasetu.gov.in', role: 'committee', password: 'commit123' },
    { name: 'Central Govt', email: 'govt@dciportal.gov.in', legacyEmail: 'govt@dantasetu.gov.in', role: 'govt', password: 'govt1234' },
    { name: 'University', email: 'university@dciportal.gov.in', legacyEmail: 'university@dantasetu.gov.in', role: 'university', password: 'univ1234' },
    { name: 'Super Admin', email: 'admin@dciportal.gov.in', legacyEmail: 'admin@dantasetu.gov.in', role: 'admin', password: 'admin123' },
    // Spec roles added in B5 (doc 04).
    { name: 'Application Consultant', email: 'consultant@dciportal.gov.in', role: 'consultant', password: 'consult1' },
    { name: 'Case Officer', email: 'caseofficer@dciportal.gov.in', role: 'case_officer', password: 'caseoff1' },
    { name: 'Scrutiny Officer', email: 'scrutiny@dciportal.gov.in', role: 'scrutiny_officer', password: 'scrutiny1' },
    { name: 'Compliance Officer', email: 'compliance@dciportal.gov.in', role: 'compliance_officer', password: 'comply1' },
  ];
  for (const u of demoUsers) {
    const existing = await User.findOne({
      $or: [{ email: u.email }, ...(u.legacyEmail ? [{ email: u.legacyEmail }] : [])],
    });
    const user = existing || new User();
    user.name = u.name;
    user.email = u.email;
    user.role = u.role;
    await user.setPassword(u.password);
    await user.save();
  }
  console.log(`[seed] demo users ensured: ${demoUsers.length} (password printed in README)`);
}

async function run() {
  await connectDB();
  await Promise.all([seedSiteContent(), seedWorkflows(), seedEquipment(), seedRegulations(), seedColleges(), seedNormSets(), seedFees()]);
  await seedDocumentFamilies();
  await seedUsers();
  console.log('[seed] done.');
  await mongoose.connection.close();
  process.exit(0);
}

run().catch(async (err) => {
  console.error('[seed] failed:', err);
  await mongoose.connection.close().catch(() => {});
  process.exit(1);
});
