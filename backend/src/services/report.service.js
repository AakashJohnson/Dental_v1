import crypto from 'crypto';
import { saveBuffer } from './storage.service.js';

// Generates a self-contained HTML inspection report and stores it.
// PDF generation (pdf-lib/Puppeteer) can replace this later without
// changing callers — it returns { reportPdfUrl, reportHash }.
export async function generateInspectionReport(session, { college, application, evidence = [] } = {}) {
  const rows = (session.checklistResult || [])
    .map(
      (c) => `<tr>
        <td>${c.requirementKey}</td>
        <td>${c.requiredMin}</td>
        <td>${c.detectedCount}</td>
        <td>${c.critical ? 'Yes' : 'No'}</td>
        <td style="color:${c.satisfied ? '#0a7' : '#c33'}">${c.satisfied ? 'Satisfied' : 'Deficient'}</td>
      </tr>`
    )
    .join('');

  const thumbs = evidence
    .filter((e) => e.fileUrl)
    .map((e) => `<img src="${e.fileUrl}" alt="evidence" style="height:90px;margin:4px;border:1px solid #ccc"/>`)
    .join('');

  const html = `<!doctype html><html><head><meta charset="utf-8"/>
  <title>${session.inspectionNo} — Inspection Report</title>
  <style>
    body{font-family:Arial,Helvetica,sans-serif;color:#16302e;padding:32px;max-width:900px;margin:auto}
    h1{color:#0d9488} table{border-collapse:collapse;width:100%;margin:16px 0}
    th,td{border:1px solid #cbd5d1;padding:6px 10px;text-align:left;font-size:13px}
    th{background:#ecfdf5} .meta td{border:none;padding:2px 8px}
    .verdict{display:inline-block;padding:6px 14px;border-radius:8px;background:#ecfdf5;color:#0d9488;font-weight:bold}
  </style></head><body>
  <h1>DCI portal · DantaDrishti Inspection Report</h1>
  <table class="meta">
    <tr><td><b>Inspection No</b></td><td>${session.inspectionNo}</td></tr>
    <tr><td><b>Application</b></td><td>${application?.applicationNo || '—'}</td></tr>
    <tr><td><b>College</b></td><td>${college?.name || '—'}, ${college?.city || ''} ${college?.state || ''}</td></tr>
    <tr><td><b>Workflow</b></td><td>${session.workflowKey}</td></tr>
    <tr><td><b>Mode</b></td><td>${session.mode}</td></tr>
    <tr><td><b>Conducted</b></td><td>${session.startedAt || ''} → ${session.endedAt || ''}</td></tr>
    <tr><td><b>Location</b></td><td>${session.location?.address || '—'}</td></tr>
  </table>
  <h3>Compliance Checklist</h3>
  <table><thead><tr><th>Requirement</th><th>Min</th><th>Detected</th><th>Critical</th><th>Result</th></tr></thead>
  <tbody>${rows}</tbody></table>
  <p><b>Compliance Score:</b> ${session.score}% &nbsp; <span class="verdict">${session.verdict}</span></p>
  <p><b>Weighted:</b> ${session.weightedGot}/${session.weightedTotal}</p>
  ${thumbs ? `<h3>Evidence Snapshots</h3><div>${thumbs}</div>` : ''}
  <p style="margin-top:24px"><b>Assessor observations:</b> ${session.reviewRemarks || '—'}</p>
  <p style="margin-top:24px;font-size:11px;color:#777">Digital signature placeholder · Generated ${new Date().toISOString()}</p>
  </body></html>`;

  const buffer = Buffer.from(html, 'utf-8');
  const reportHash = crypto.createHash('sha256').update(buffer).digest('hex');
  const saved = saveBuffer(buffer, {
    folder: 'reports',
    mimeType: 'text/html',
    originalName: `${session.inspectionNo}.html`,
  });

  return { reportPdfUrl: saved.fileUrl, reportHash, storageKey: saved.storageKey };
}

export default generateInspectionReport;
