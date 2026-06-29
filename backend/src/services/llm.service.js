import env from '../config/env.js';

// Local LLM (Ollama) report generator — no external API key, no cost.
// Falls back to a deterministic template if Ollama is unreachable.

function buildPrompt({ workflowKey, intake, score, verdict, equip }) {
  // One block per equipment department (VIII–IX of the DCI proforma), listing
  // every declared-vs-required item with the AI-detected count where available.
  const deptBlocks = (equip?.departments || [])
    .map((d) => {
      const rows = (d.items || [])
        .map((i) => {
          const detected = i.detected != null ? `, AI-detected ${i.detected}` : '';
          return `  - ${i.label}: required ${i.required}, declared ${i.available}${detected}${i.met ? '' : ' [SHORTFALL]'}${i.critical ? ' [CRITICAL]' : ''}`;
        })
        .join('\n');
      return `${d.title} (${d.clause}):\n${rows}`;
    })
    .join('\n');
  const defLines = (equip?.deficiencies || []).slice(0, 25)
    .map((d) => `- ${d.label}: required ${d.required}, declared ${d.available} (${d.clause})${d.critical ? ' [CRITICAL]' : ''}`)
    .join('\n');
  const anomLines = (equip?.anomalies || [])
    .map((a) => `- ${a.requirementKey}: institute declared ${a.claimed}, AI detected ${a.detected} (${a.severity})`)
    .join('\n');

  return `You are a Dental Council of India (DCI) inspection analyst. Based ONLY on the data below, write the inspection recommendation for a ${intake}-seat BDS ${workflowKey} inspection. This inspection scores the Major Equipment & Dental Departments section (VIII–IX, Annexure II) of the DCI proforma. Cite the DCI clause shown against each item.

EQUIPMENT & DENTAL DEPARTMENTS — declared vs DCI minimums (with AI video verification where applicable):
${deptBlocks || '(no equipment data submitted)'}

SHORTFALLS vs DCI MINIMUMS (Annexure II):
${defLines || '(none)'}

ANOMALIES (institute declared vs AI-detected on camera):
${anomLines || '(none)'}

Computed equipment-compliance score: ${score}% · provisional verdict: ${verdict}.

Respond with STRICT JSON only, no prose outside JSON, in this exact shape:
{
  "recommendation": "Recommended | Conditional | Deficient",
  "summary": "2-3 sentence plain-English summary for the Executive Committee",
  "narrative": "one paragraph Annexure-V style recommendation referencing the equipment shortfalls",
  "defects": [ { "clause": "Reg./Annexure ref", "text": "the deficiency", "severity": "critical|major|minor" } ]
}`;
}

async function callOllama(prompt) {
  const res = await fetch(`${env.ollamaUrl}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: env.ollamaModel,
      stream: false,
      format: 'json',
      options: { temperature: 0.2 },
      messages: [
        { role: 'system', content: 'You are a precise regulatory inspection analyst. Output strict JSON only.' },
        { role: 'user', content: prompt },
      ],
    }),
  });
  if (!res.ok) throw new Error(`Ollama ${res.status}`);
  const data = await res.json();
  return data?.message?.content || '';
}

function templateReport({ score, verdict, equip }) {
  const defects = (equip?.deficiencies || []).map((d) => ({
    clause: d.clause || 'Annexure II',
    text: `${d.label}: required ${d.required}, declared ${d.available}.`,
    severity: d.critical ? 'critical' : 'major',
  }));
  (equip?.anomalies || []).forEach((a) => defects.push({
    clause: 'Proforma reconciliation',
    text: `Declared ${a.claimed} but AI detected only ${a.detected} for ${a.requirementKey}.`,
    severity: a.severity,
  }));
  const summary = verdict === 'Recommended'
    ? `The institution meets the prescribed DCI minimums on AI verification (score ${score}%). Recommended for the Executive Committee's consideration.`
    : verdict === 'Conditional'
    ? `The institution partially meets DCI norms (score ${score}%). Recommended conditionally, subject to rectification of the noted deficiencies.`
    : `The institution does not meet several mandatory DCI minimums (score ${score}%). Deficient — rectification and re-inspection advised.`;
  return {
    recommendation: verdict,
    summary,
    narrative: `${summary} ${defects.length ? `Key shortfalls: ${defects.slice(0, 4).map((d) => d.text).join(' ')}` : 'No material shortfalls were detected against Annexure-II minimums.'}`,
    defects,
    model: 'template-fallback',
  };
}

export async function generateInspectionReport(ctx) {
  try {
    const raw = await callOllama(buildPrompt(ctx));
    const parsed = JSON.parse(raw);
    const VALID = ['Recommended', 'Conditional', 'Deficient'];
    // Small local models sometimes echo the enum — clamp to the computed verdict.
    let rec = String(parsed.recommendation || '').trim();
    if (!VALID.includes(rec)) rec = ctx.verdict;
    // Backfill defect clauses from the requirements when the model omits them.
    const fallback = templateReport(ctx);
    let defects = Array.isArray(parsed.defects) ? parsed.defects.filter((d) => d && d.text) : [];
    defects = defects.map((d) => ({
      clause: d.clause && !/^reg\.?\/?annexure ref$/i.test(String(d.clause).trim()) ? d.clause : (fallback.defects[0]?.clause || 'Annexure II'),
      text: d.text,
      severity: ['critical', 'major', 'minor'].includes(d.severity) ? d.severity : 'major',
    }));
    if (!defects.length) defects = fallback.defects;
    return {
      recommendation: rec,
      summary: parsed.summary || fallback.summary,
      narrative: parsed.narrative || fallback.narrative,
      defects,
      model: env.ollamaModel,
    };
  } catch (err) {
    // Graceful fallback — the portal must work without a running LLM.
    const t = templateReport(ctx);
    t.model = `template-fallback (${err.message})`;
    return t;
  }
}

export default { generateInspectionReport };
