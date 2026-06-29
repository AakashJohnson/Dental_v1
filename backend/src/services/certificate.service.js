import crypto from 'crypto';
import { saveBuffer } from './storage.service.js';

// Generates a print-ready HTML "Letter of Permission" certificate for an
// approved application and stores it under /files/certificates. Opening the
// returned URL renders the certificate and auto-opens the browser's print
// dialog, so the user can "Save as PDF". A real PDF engine (pdf-lib/Puppeteer)
// can replace this later without changing callers.

import { WORKFLOW_TYPES, canonicalWorkflowKey } from '../constants/workflow.js';
const WORKFLOW_TITLES = {
  [WORKFLOW_TYPES.WORKFLOW_1_NEW_COLLEGE_FIRST_PG]: 'Establishment of a New Dental College / Starting of BDS Course',
  [WORKFLOW_TYPES.WORKFLOW_2_INCREASE_BDS_MDS_SEATS]: 'Increase of BDS / MDS Seats',
  [WORKFLOW_TYPES.WORKFLOW_3_RENEWAL_BDS_MDS]: 'Renewal of BDS / MDS Course',
  [WORKFLOW_TYPES.WORKFLOW_4_RECOGNITION_BDS_MDS]: 'Recognition of BDS / MDS Course',
  [WORKFLOW_TYPES.WORKFLOW_5_PRE_PG_INSPECTION]: 'Pre-PG (MDS) Inspection',
  [WORKFLOW_TYPES.WORKFLOW_6_PERIODIC_INSPECTION]: 'Periodic Inspection',
  [WORKFLOW_TYPES.WORKFLOW_7_COMPLIANCE_VERIFICATION]: 'Compliance Verification',
};

const fmtDate = (d) =>
  d ? new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'long', year: 'numeric' }) : '—';

const esc = (s) =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

export function generateApprovalCertificate(application, college) {
  const intake = application.proposedIntake || application.intakeRequested || '—';
  const collegeName = college?.name || 'the applicant institution';
  const place = [college?.city, college?.state].filter(Boolean).join(', ');
  const workflowTitle = WORKFLOW_TITLES[canonicalWorkflowKey(application.workflowKey)] || application.workflowKey || 'Dental College Approval';
  const certNo = `DCI/LOP/${application.applicationNo || 'APP'}`;
  const approvedOn = fmtDate(application.permission?.issuedAt || application.updatedAt || Date.now());
  const validTill = fmtDate(application.permission?.validTill);

  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"/>
<title>Letter of Permission — ${esc(application.applicationNo)}</title>
<style>
  @page { size: A4; margin: 0; }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: Georgia, 'Times New Roman', serif; color: #16302e; background: #eef2f1; }
  .sheet { width: 210mm; min-height: 297mm; margin: 0 auto; background: #fff; padding: 22mm 20mm; position: relative; }
  .frame { border: 3px double #0d9488; border-radius: 10px; min-height: 253mm; padding: 16mm 14mm; position: relative; }
  .frame::after { content: ''; position: absolute; inset: 6px; border: 1px solid #b8d8d2; border-radius: 7px; pointer-events: none; }
  .crest { width: 64px; height: 64px; border-radius: 50%; background: linear-gradient(135deg,#0d9488,#0891b2); margin: 0 auto 10px; display: grid; place-items: center; color: #fff; font-size: 30px; }
  .org { text-align: center; }
  .org h1 { margin: 0; font-size: 22px; letter-spacing: 1px; color: #0d9488; }
  .org p { margin: 2px 0 0; font-size: 12px; color: #5b716e; letter-spacing: 2px; text-transform: uppercase; }
  .ribbon { text-align: center; margin: 22px 0 6px; }
  .ribbon span { display: inline-block; background: #ecfdf5; color: #0d9488; border: 1px solid #99e6da; border-radius: 999px; padding: 6px 22px; font-size: 13px; font-weight: bold; letter-spacing: 3px; text-transform: uppercase; }
  .title { text-align: center; font-size: 30px; margin: 10px 0 2px; color: #16302e; }
  .meta { text-align: center; font-size: 12px; color: #5b716e; margin-bottom: 18px; }
  .body { font-size: 15px; line-height: 1.9; text-align: justify; }
  .body b { color: #0d4f48; }
  .facts { width: 100%; border-collapse: collapse; margin: 18px 0; }
  .facts td { padding: 7px 10px; font-size: 13px; border-bottom: 1px solid #e2ecea; }
  .facts td:first-child { color: #5b716e; width: 45%; }
  .facts td:last-child { font-weight: bold; color: #16302e; }
  .sign { display: flex; justify-content: space-between; align-items: flex-end; margin-top: 40px; }
  .sign .seal { width: 90px; height: 90px; border: 2px dashed #0d9488; border-radius: 50%; display: grid; place-items: center; color: #0d9488; font-size: 10px; text-align: center; transform: rotate(-12deg); }
  .sign .who { text-align: center; }
  .sign .who .line { width: 200px; border-top: 1px solid #16302e; margin-bottom: 4px; }
  .sign .who small { color: #5b716e; }
  .foot { margin-top: 26px; text-align: center; font-size: 10px; color: #93a5a2; }
  .print-hint { position: fixed; top: 10px; right: 10px; background: #0d9488; color: #fff; padding: 8px 14px; border-radius: 8px; font-family: Arial, sans-serif; font-size: 12px; cursor: pointer; border: none; }
  @media print { body { background: #fff; } .sheet { margin: 0; } .print-hint { display: none; } }
</style></head><body>
  <button class="print-hint" onclick="window.print()">⤓ Save as PDF</button>
  <div class="sheet"><div class="frame">
    <div class="crest">🦷</div>
    <div class="org">
      <h1>Dental Council of India</h1>
      <p>DCI Digital Approval Portal</p>
    </div>
    <div class="ribbon"><span>Letter of Permission</span></div>
    <div class="title">Certificate of Approval</div>
    <div class="meta">Certificate No. ${esc(certNo)} &nbsp;·&nbsp; Issued ${esc(approvedOn)}</div>

    <p class="body">
      This is to certify that <b>${esc(collegeName)}</b>${place ? `, <b>${esc(place)}</b>` : ''}
      has been granted approval under the workflow <b>${esc(workflowTitle)}</b>, in accordance with the
      Dentists Act, 1948 (§10A) and the DCI Establishment of New Dental Colleges Regulations, 2006.
      The Executive Committee recorded a recommendation of
      <b>${esc(application.decision?.recommendation || 'Recommended')}</b>, and the competent authority has
      issued the Letter of Permission for a sanctioned intake of <b>${esc(intake)} BDS seats</b>
      for the academic year <b>${esc(application.academicYear || '—')}</b>.
    </p>

    <table class="facts">
      <tr><td>Application Number</td><td>${esc(application.applicationNo || '—')}</td></tr>
      <tr><td>Institution</td><td>${esc(collegeName)}</td></tr>
      <tr><td>Workflow</td><td>${esc(workflowTitle)}</td></tr>
      <tr><td>Sanctioned Intake</td><td>${esc(intake)} BDS seats</td></tr>
      <tr><td>Academic Year</td><td>${esc(application.academicYear || '—')}</td></tr>
      <tr><td>Letter of Intent Issued</td><td>${esc(fmtDate(application.loi?.issuedAt))}</td></tr>
      <tr><td>Permission Issued</td><td>${esc(approvedOn)}</td></tr>
      <tr><td>Valid Till</td><td>${esc(validTill)} (renewable)</td></tr>
    </table>

    <div class="sign">
      <div class="seal">DCI<br/>OFFICIAL<br/>SEAL</div>
      <div class="who">
        <div class="line"></div>
        <b>Secretary</b><br/><small>Dental Council of India</small>
      </div>
    </div>

    <div class="foot">
      Digitally generated certificate · ${esc(certNo)} · Generated ${new Date().toISOString()}<br/>
      This document is computer-generated from the DCI Digital Approval Portal.
    </div>
  </div></div>
  <script>window.addEventListener('load', function () { setTimeout(function () { window.print(); }, 500); });</script>
</body></html>`;

  const buffer = Buffer.from(html, 'utf-8');
  const certificateHash = crypto.createHash('sha256').update(buffer).digest('hex');
  const saved = saveBuffer(buffer, {
    folder: 'certificates',
    mimeType: 'text/html',
    originalName: `${application.applicationNo || 'certificate'}-letter-of-permission.html`,
  });
  return { certificateUrl: saved.fileUrl, certificateHash, storageKey: saved.storageKey };
}

export default generateApprovalCertificate;

// ── Letter of Intent (LoI) ─────────────────────────────────────────────────
export function generateLoiLetter(application, college) {
  const collegeName = college?.name || 'the applicant institution';
  const place = [college?.city, college?.state].filter(Boolean).join(', ');
  const workflowTitle = WORKFLOW_TITLES[canonicalWorkflowKey(application.workflowKey)] || application.workflowKey || 'Dental College Approval';
  const certNo = `DCI/LOI/${application.applicationNo || 'APP'}`;
  const issuedOn = fmtDate(application.loi?.issuedAt || Date.now());
  const bankGuaranteeLakh = application.loi?.bankGuaranteeLakh || '—';
  const bankGuaranteeRef = application.loi?.bankGuaranteeRef || '—';
  const intake = application.proposedIntake || application.intakeRequested || '—';

  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"/>
<title>Letter of Intent — ${esc(application.applicationNo)}</title>
<style>
  @page { size: A4; margin: 0; }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: Georgia, 'Times New Roman', serif; color: #16302e; background: #eef2f1; }
  .sheet { width: 210mm; min-height: 297mm; margin: 0 auto; background: #fff; padding: 22mm 20mm; position: relative; }
  .frame { border: 3px double #4F46E5; border-radius: 10px; min-height: 253mm; padding: 16mm 14mm; position: relative; }
  .frame::after { content: ''; position: absolute; inset: 6px; border: 1px solid #c7d2fe; border-radius: 7px; pointer-events: none; }
  .crest { width: 64px; height: 64px; border-radius: 50%; background: linear-gradient(135deg,#4F46E5,#7C3AED); margin: 0 auto 10px; display: grid; place-items: center; color: #fff; font-size: 30px; }
  .org { text-align: center; }
  .org h1 { margin: 0; font-size: 22px; letter-spacing: 1px; color: #4F46E5; }
  .org p { margin: 2px 0 0; font-size: 12px; color: #5b716e; letter-spacing: 2px; text-transform: uppercase; }
  .ribbon { text-align: center; margin: 22px 0 6px; }
  .ribbon span { display: inline-block; background: #EEF2FF; color: #4F46E5; border: 1px solid #a5b4fc; border-radius: 999px; padding: 6px 22px; font-size: 13px; font-weight: bold; letter-spacing: 3px; text-transform: uppercase; }
  .title { text-align: center; font-size: 28px; margin: 10px 0 2px; color: #16302e; }
  .meta { text-align: center; font-size: 12px; color: #5b716e; margin-bottom: 18px; }
  .body { font-size: 14px; line-height: 1.9; text-align: justify; }
  .body b { color: #312e81; }
  .facts { width: 100%; border-collapse: collapse; margin: 18px 0; }
  .facts td { padding: 7px 10px; font-size: 13px; border-bottom: 1px solid #e2ecea; }
  .facts td:first-child { color: #5b716e; width: 45%; }
  .facts td:last-child { font-weight: bold; color: #16302e; }
  .conditions { margin: 14px 0; padding: 0 0 0 18px; font-size: 13px; line-height: 1.8; }
  .conditions li { margin-bottom: 4px; }
  .highlight { background: #FEF3C7; border: 1px solid #F59E0B; border-radius: 6px; padding: 10px 14px; margin: 14px 0; font-size: 13px; color: #92400E; }
  .sign { display: flex; justify-content: space-between; align-items: flex-end; margin-top: 36px; }
  .sign .seal { width: 90px; height: 90px; border: 2px dashed #4F46E5; border-radius: 50%; display: grid; place-items: center; color: #4F46E5; font-size: 10px; text-align: center; transform: rotate(-12deg); }
  .sign .who { text-align: center; }
  .sign .who .line { width: 200px; border-top: 1px solid #16302e; margin-bottom: 4px; }
  .sign .who small { color: #5b716e; }
  .foot { margin-top: 22px; text-align: center; font-size: 10px; color: #93a5a2; }
  .print-hint { position: fixed; top: 10px; right: 10px; background: #4F46E5; color: #fff; padding: 8px 14px; border-radius: 8px; font-family: Arial, sans-serif; font-size: 12px; cursor: pointer; border: none; }
  @media print { body { background: #fff; } .sheet { margin: 0; } .print-hint { display: none; } }
</style></head><body>
  <button class="print-hint" onclick="window.print()">⤓ Save as PDF</button>
  <div class="sheet"><div class="frame">
    <div class="crest">🦷</div>
    <div class="org">
      <h1>Dental Council of India</h1>
      <p>DCI Digital Approval Portal</p>
    </div>
    <div class="ribbon"><span>Letter of Intent</span></div>
    <div class="title">Letter of Intent</div>
    <div class="meta">Reference No. ${esc(certNo)} &nbsp;·&nbsp; Issued ${esc(issuedOn)}</div>

    <p class="body">
      The Executive Committee of the Dental Council of India, having considered the application
      submitted by <b>${esc(collegeName)}</b>${place ? `, <b>${esc(place)}</b>` : ''} for
      <b>${esc(workflowTitle)}</b>, and having examined the inspection reports and
      all relevant documentation, hereby issues this <b>Letter of Intent</b> for a
      proposed intake of <b>${esc(intake)} BDS seats</b> for the academic year
      <b>${esc(application.academicYear || '—')}</b>.
    </p>

    <table class="facts">
      <tr><td>Application Number</td><td>${esc(application.applicationNo || '—')}</td></tr>
      <tr><td>Institution</td><td>${esc(collegeName)}</td></tr>
      <tr><td>Workflow</td><td>${esc(workflowTitle)}</td></tr>
      <tr><td>Proposed Intake</td><td>${esc(intake)} BDS seats</td></tr>
      <tr><td>Academic Year</td><td>${esc(application.academicYear || '—')}</td></tr>
      <tr><td>EC Recommendation</td><td>${esc(application.decision?.recommendation || '—')}</td></tr>
      <tr><td>Bank Guarantee</td><td>₹${esc(bankGuaranteeLakh)} Lakh</td></tr>
      <tr><td>BG Reference</td><td>${esc(bankGuaranteeRef)}</td></tr>
      <tr><td>LoI Issued On</td><td>${esc(issuedOn)}</td></tr>
    </table>

    <div class="highlight">
      ⚠ This Letter of Intent is subject to the submission of a Performance Bank Guarantee of
      <b>₹${esc(bankGuaranteeLakh)} Lakh</b> (Ref: ${esc(bankGuaranteeRef)}) to be furnished before
      the issuance of the Letter of Permission.
    </div>

    <p class="body" style="margin-top:10px"><b>Conditions:</b></p>
    <ol class="conditions">
      <li>The institution shall comply with all requirements under the Dentists Act, 1948 and DCI Regulations.</li>
      <li>The Performance Bank Guarantee must remain valid for the entire duration of the permission period.</li>
      <li>Any deficiency noted must be rectified within the stipulated time frame failing which the permission shall stand revoked.</li>
      <li>The institution shall not admit students beyond the sanctioned intake under any circumstances.</li>
      <li>This LoI does not constitute final approval. A Letter of Permission (LoP) will follow upon satisfactory verification.</li>
    </ol>

    <div class="sign">
      <div class="seal">DCI<br/>OFFICIAL<br/>SEAL</div>
      <div class="who">
        <div class="line"></div>
        <b>Secretary</b><br/><small>Dental Council of India</small>
      </div>
    </div>

    <div class="foot">
      Digitally generated document · ${esc(certNo)} · Generated ${new Date().toISOString()}<br/>
      This document is computer-generated from the DCI Digital Approval Portal.
    </div>
  </div></div>
  <script>window.addEventListener('load', function () { setTimeout(function () { window.print(); }, 500); });</script>
</body></html>`;

  const buffer = Buffer.from(html, 'utf-8');
  const hash = crypto.createHash('sha256').update(buffer).digest('hex');
  const saved = saveBuffer(buffer, {
    folder: 'certificates',
    mimeType: 'text/html',
    originalName: `${application.applicationNo || 'certificate'}-letter-of-intent.html`,
  });
  return { loiUrl: saved.fileUrl, loiHash: hash, storageKey: saved.storageKey };
}
