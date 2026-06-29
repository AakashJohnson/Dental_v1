// ──────────────────────────────────────────────────────────────────
// Organisational data + derivations for the role-specific command
// centres (calendar, virtual-observer allocation register, geographic
// origin map, activity stream). Pure helpers — feed them the already
// role-scoped applications/inspections the dashboards already load.
//
// Demo/reference data, but shaped so the same helpers work on the real
// backend payloads (collegeId object-or-string, missing sla/window, etc.).
// ──────────────────────────────────────────────────────────────────
import { DECISION_OUTCOMES } from './regulatory.js';

// ── Virtual observer + assessor roster ──────────────────────────────
// Each observer/assessor carries a home STATE so the allocation register
// can enforce the statutory "different state" objectivity rule.
export const VIRTUAL_OBSERVERS = [
  { id: 'obs-rao', name: 'Dr. Nandita Rao', state: 'Andhra Pradesh', status: 'on-review', specialities: ['Prosthodontics', 'Oral Medicine'], signedThisMonth: 4 },
  { id: 'obs-das', name: 'Dr. Kaushik Das', state: 'West Bengal', status: 'available', specialities: ['Periodontology'], signedThisMonth: 3 },
  { id: 'obs-iyer', name: 'Dr. Shoba Iyer', state: 'Tamil Nadu', status: 'on-review', specialities: ['Conservative & Endo'], signedThisMonth: 5 },
  { id: 'obs-kaur', name: 'Dr. Pavneet Kaur', state: 'Punjab', status: 'travelling', specialities: ['Orthodontics'], signedThisMonth: 2 },
  { id: 'obs-menon', name: 'Dr. Rajan Menon', state: 'Kerala', status: 'available', specialities: ['Oral & Maxillofacial Surgery'], signedThisMonth: 3 },
  { id: 'obs-borah', name: 'Dr. Hiren Borah', state: 'Assam', status: 'available', specialities: ['Public Health Dentistry'], signedThisMonth: 1 },
  { id: 'obs-joshi', name: 'Dr. Meera Joshi', state: 'Maharashtra', status: 'on-review', specialities: ['Paediatric Dentistry'], signedThisMonth: 4 },
  { id: 'obs-verma', name: 'Dr. Nitin Verma', state: 'Punjab', status: 'available', specialities: ['Oral Pathology'], signedThisMonth: 2 },
];

// ── Assessor panel ──────────────────────────────────────────────────
// A joint assessment team needs ≥2 assessors. Each carries a home STATE
// (region), specialities (specialty coverage for MDS), an availability
// flag, and any colleges they are conflicted with (COI auto-detection).
export const ASSESSOR_PANEL = [
  { id: 'asr-khanna', name: 'Dr. Arvind Khanna', state: 'Delhi', specialities: ['Prosthodontics', 'Implantology'], available: true, conflictColleges: [] },
  { id: 'asr-pillai', name: 'Dr. Lakshmi Pillai', state: 'Kerala', specialities: ['Conservative & Endodontics'], available: true, conflictColleges: [] },
  { id: 'asr-grewal', name: 'Dr. Harpreet Grewal', state: 'Punjab', specialities: ['Oral & Maxillofacial Surgery'], available: true, conflictColleges: [] },
  { id: 'asr-reddy', name: 'Dr. Suresh Reddy', state: 'Telangana', specialities: ['Periodontology'], available: true, conflictColleges: ['dc-005'] },
  { id: 'asr-bose', name: 'Dr. Ananya Bose', state: 'West Bengal', specialities: ['Orthodontics'], available: false, conflictColleges: [] },
  { id: 'asr-nair', name: 'Dr. Gopal Nair', state: 'Karnataka', specialities: ['Oral Pathology', 'Oral Medicine'], available: true, conflictColleges: [] },
  { id: 'asr-sethi', name: 'Dr. Vikram Sethi', state: 'Rajasthan', specialities: ['Paediatric Dentistry'], available: true, conflictColleges: [] },
];

export const OBSERVER_STATUS_TONE = {
  available: { label: 'Available', dot: '#10B981', chip: 'bg-emerald-50 text-emerald-700' },
  'on-review': { label: 'On review', dot: '#4F46E5', chip: 'bg-clinic-50 text-clinic-700' },
  travelling: { label: 'Travelling', dot: '#FCD34D', chip: 'bg-gold/15 text-amber-700' },
};

// ── Stylised India map coordinates (normalised 0–100 over the SVG box) ─
export const STATE_COORDS = {
  'Jammu & Kashmir': { x: 33, y: 9 }, 'Himachal Pradesh': { x: 39, y: 16 },
  Punjab: { x: 33, y: 19 }, Uttarakhand: { x: 45, y: 20 }, Haryana: { x: 38, y: 24 },
  Delhi: { x: 40, y: 26 }, Rajasthan: { x: 26, y: 31 }, 'Uttar Pradesh': { x: 50, y: 31 },
  Bihar: { x: 63, y: 34 }, Sikkim: { x: 70, y: 30 }, 'Arunachal Pradesh': { x: 86, y: 28 },
  Assam: { x: 79, y: 33 }, Meghalaya: { x: 74, y: 36 }, Manipur: { x: 84, y: 39 },
  Gujarat: { x: 18, y: 43 }, 'Madhya Pradesh': { x: 42, y: 41 }, Jharkhand: { x: 61, y: 41 },
  'West Bengal': { x: 68, y: 43 }, Chhattisgarh: { x: 51, y: 46 }, Odisha: { x: 61, y: 49 },
  Maharashtra: { x: 32, y: 53 }, Telangana: { x: 45, y: 56 }, Goa: { x: 28, y: 63 },
  'Andhra Pradesh': { x: 47, y: 63 }, Karnataka: { x: 36, y: 66 }, Puducherry: { x: 46, y: 77 },
  'Tamil Nadu': { x: 43, y: 79 }, Kerala: { x: 35, y: 81 },
};

const STATE_ABBR = {
  'Andhra Pradesh': 'AP', 'Arunachal Pradesh': 'AR', Assam: 'AS', Bihar: 'BR', Chhattisgarh: 'CG',
  Delhi: 'DL', Goa: 'GA', Gujarat: 'GJ', Haryana: 'HR', 'Himachal Pradesh': 'HP', 'Jammu & Kashmir': 'JK',
  Jharkhand: 'JH', Karnataka: 'KA', Kerala: 'KL', 'Madhya Pradesh': 'MP', Maharashtra: 'MH', Manipur: 'MN',
  Meghalaya: 'ML', Odisha: 'OD', Puducherry: 'PY', Punjab: 'PB', Rajasthan: 'RJ', Sikkim: 'SK',
  'Tamil Nadu': 'TN', Telangana: 'TS', Uttarakhand: 'UK', 'Uttar Pradesh': 'UP', 'West Bengal': 'WB',
};
export const stateAbbr = (s) => STATE_ABBR[s] || (s ? s.slice(0, 2).toUpperCase() : '—');

// ── Field accessors that tolerate both data shapes ──────────────────
export function collegeOf(item) {
  const c = item?.collegeId;
  if (c && typeof c === 'object') return c;
  return null;
}
export function collegeNameOf(item) {
  const name = collegeOf(item)?.name;
  if (name) return name;
  // For blind observer reviews, collegeId is stripped — use the case/inspection code.
  if (item?.blind && item?.caseCode) return item.caseCode;
  if (item?.inspectionNo) return item.inspectionNo;
  return item?.purpose || '—';
}
export function stateOf(item) {
  return collegeOf(item)?.state || item?.state || null;
}

const toDate = (v) => {
  if (!v) return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
};
const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

// ── Calendar events ─────────────────────────────────────────────────
// Fixed statutory milestones (8th Amendment schedule, demo year 2026).
export const STATUTORY_EVENTS = [
  { date: '2026-06-15', kind: 'window', tone: 'clinic', title: 'BDS application window opens', detail: 'Form 1 / Form 3 · establishment, seat increase, renewal' },
  { date: '2026-07-07', kind: 'deadline', tone: 'amber', title: 'BDS application window closes', detail: 'Last day to file BDS-track schemes' },
  { date: '2026-07-31', kind: 'deadline', tone: 'amber', title: 'Renewal applications due to Council', detail: 'Reg 11 — six months pre-session' },
  { date: '2026-06-18', kind: 'board', tone: 'iris', title: 'DARB board sitting', detail: 'Dental Assessment & Rating Board — case deliberations' },
  { date: '2026-06-25', kind: 'hearing', tone: 'coral', title: 'UG-PG DE Board consultation', detail: 'Withdrawal hearing — Nellai Dental College' },
];

const TONE_HEX = { clinic: '#4F46E5', azure: '#3B82F6', iris: '#7C6FF0', amber: '#F59E0B', coral: '#FB7185', emerald: '#10B981', slate: '#64748B' };
export const eventHex = (tone) => TONE_HEX[tone] || TONE_HEX.slate;

/**
 * Build a flat, dated event list from applications + inspections + the
 * fixed statutory milestones. Each event: {date:'YYYY-MM-DD', kind, tone,
 * title, detail, ref}. `opts.statutory` (default true) toggles the fixed set.
 */
export function buildCalendarEvents(applications = [], inspections = [], opts = {}) {
  const events = [];
  if (opts.statutory !== false) {
    STATUTORY_EVENTS.forEach((e) => events.push({ ...e, ref: 'Statutory' }));
  }
  applications.forEach((a) => {
    const due = toDate(a.sla?.dueAt);
    if (due) {
      const kind = a.sla.kind === 'compliance-window' ? 'WORKFLOW_7_COMPLIANCE_VERIFICATION' : 'deadline';
      const tone = a.sla.kind === 'compliance-window' ? 'coral' : 'amber';
      events.push({ date: ymd(due), kind, tone, title: a.sla.label || 'Application deadline', detail: `${collegeNameOf(a)} · ${a.applicationNo || ''}`, ref: a.applicationNo, appId: a._id });
    }
  });
  inspections.forEach((s) => {
    const start = toDate(s.window?.start) || toDate(s.scheduledAt);
    if (start) {
      events.push({ date: ymd(start), kind: 'inspection', tone: s.status === 'AwaitingWalkthrough' ? 'azure' : 'clinic', title: `${s.inspectionNo || 'Inspection'} walkthrough`, detail: `${collegeNameOf(s)} · ${s.status || ''}`, ref: s.inspectionNo, sessionId: s._id });
    }
  });
  return events.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

/** Group events by 'YYYY-MM-DD' for a month grid. */
export function eventsByDay(events) {
  const map = {};
  events.forEach((e) => { (map[e.date] ||= []).push(e); });
  return map;
}

// ── Virtual-observer allocation register ────────────────────────────
/**
 * Assign each observer-relevant inspection a virtual observer from the
 * roster, deterministically and honouring the different-state rule.
 * Returns { allocations:[...], load: {observerId: count} }.
 */
export function buildObserverAllocations(inspections = [], observers = VIRTUAL_OBSERVERS) {
  const relevant = inspections.filter((s) =>
    ['Scheduled', 'AwaitingWalkthrough', 'Started', 'WalkthroughDone', 'AIAnalysed', 'Reviewed', 'Accepted', 'Rejected', 'Submitted', 'Completed'].includes(s.status),
  );
  const load = Object.fromEntries(observers.map((o) => [o.id, 0]));
  const allocations = relevant.map((s, i) => {
    const collegeState = stateOf(s);
    // Prefer an observer from a different state; fall back to round-robin.
    const ordered = observers
      .map((o, idx) => ({ o, idx }))
      .sort((a, b) => {
        const aDiff = a.o.state !== collegeState ? 0 : 1;
        const bDiff = b.o.state !== collegeState ? 0 : 1;
        if (aDiff !== bDiff) return aDiff - bDiff;
        return load[a.o.id] - load[b.o.id];
      });
    const pick = ordered[(i) % ordered.length]?.o || observers[i % observers.length];
    load[pick.id] += 1;
    return {
      observerId: pick.id, observerName: pick.name, observerState: pick.state,
      sessionId: s._id, sessionNo: s.inspectionNo, workflowKey: s.workflowKey,
      collegeName: collegeNameOf(s), collegeState, status: s.status,
      window: s.window || (s.scheduledAt ? { start: s.scheduledAt } : null),
      score: s.score, verdict: s.verdict,
      sameState: !!collegeState && pick.state === collegeState,
      anomalies: s.aiAnalysis?.anomalies?.length || 0,
    };
  });
  return { allocations, load };
}

// ── Geographic origin distribution ──────────────────────────────────
/**
 * Group applications by origin state and attach map coordinates.
 * Returns { points:[{state,x,y,count,abbr,apps,decisions}], total, maxCount, unplaced }.
 */
export function buildGeoDistribution(applications = []) {
  const byState = {};
  let unplaced = 0;
  applications.forEach((a) => {
    const st = stateOf(a);
    if (!st) { unplaced += 1; return; }
    (byState[st] ||= []).push(a);
  });
  const points = Object.entries(byState).map(([state, apps]) => {
    const coord = STATE_COORDS[state] || { x: 50, y: 50 };
    const decisions = {};
    apps.forEach((a) => { if (a.decisionOutcome) decisions[a.decisionOutcome] = (decisions[a.decisionOutcome] || 0) + 1; });
    return {
      state, abbr: stateAbbr(state), x: coord.x, y: coord.y, count: apps.length,
      apps: apps.map((a) => ({ no: a.applicationNo, college: collegeNameOf(a), workflow: a.workflowKey, status: a.status, outcome: a.decisionOutcome })),
      decisions,
    };
  }).sort((a, b) => b.count - a.count);
  const maxCount = points.reduce((m, p) => Math.max(m, p.count), 0);
  const total = applications.length;
  return { points, total, maxCount, unplaced };
}

// ── Decision-mix breakdown (DARB vocabulary) ────────────────────────
export function buildDecisionMix(applications = []) {
  const mix = {};
  applications.forEach((a) => { if (a.decisionOutcome) mix[a.decisionOutcome] = (mix[a.decisionOutcome] || 0) + 1; });
  return Object.entries(mix)
    .map(([key, count]) => ({ key, count, label: DECISION_OUTCOMES[key]?.label || key, color: DECISION_OUTCOMES[key]?.color || '#64748B' }))
    .sort((a, b) => b.count - a.count);
}

// ── Pipeline funnel (stage occupancy) ───────────────────────────────
export const PIPELINE_STAGES = [
  { key: 'Draft', label: 'Draft', tone: 'slate' },
  { key: 'Submitted', label: 'Submitted', tone: 'clinic' },
  { key: 'Under Scrutiny', label: 'Technical scrutiny', tone: 'azure' },
  { key: 'Deficiency', label: 'Deficiency raised', tone: 'amber' },
  { key: 'Inspection', label: 'Inspection / walkthrough', tone: 'iris' },
  { key: 'EC Review', label: 'EC / DARB review', tone: 'gold' },
  { key: 'Letter of Intent', label: 'Letter of Intent', tone: 'clinic' },
  { key: 'Letter of Permission', label: 'Permission issued', tone: 'emerald' },
  { key: 'Approved', label: 'Approved / Recognised', tone: 'emerald' },
  { key: 'Rejected', label: 'Rejected / withdrawal', tone: 'coral' },
];

export function buildPipelineFunnel(applications = []) {
  const bucket = (status) => {
    if (!status) return 'Draft';
    if (/^Inspection/.test(status)) return 'Inspection';
    if (status === 'Deficiency') return 'Under Scrutiny';
    return status;
  };
  const counts = {};
  applications.forEach((a) => { const b = bucket(a.status); counts[b] = (counts[b] || 0) + 1; });
  return PIPELINE_STAGES.map((s) => ({ ...s, count: counts[s.key] || 0, hex: eventHex(s.tone) }));
}

// ── SLA / deficiency watch ──────────────────────────────────────────
/** Applications with an SLA due date, annotated with days-left + breach flag. */
export function buildSlaWatch(applications = [], now = new Date()) {
  return applications
    .filter((a) => a.sla?.dueAt)
    .map((a) => {
      const due = toDate(a.sla.dueAt);
      const daysLeft = due ? Math.ceil((due - now) / 86400000) : null;
      return {
        no: a.applicationNo, college: collegeNameOf(a), label: a.sla.label,
        kind: a.sla.kind, windowDays: a.sla.windowDays, dueAt: a.sla.dueAt,
        daysLeft, breached: daysLeft != null && daysLeft < 0, appId: a._id,
        openDeficiencies: (a.deficiencies || []).filter((d) => ['Open', 'open'].includes(d.status)).length,
      };
    })
    .sort((a, b) => (a.daysLeft ?? 1e9) - (b.daysLeft ?? 1e9));
}
