// ──────────────────────────────────────────────────────────────────
// New Application wizard — a premium 4-step statutory filing flow.
// Pathway → Institution → Scheme → Review, with a live requirements
// rail (fee · bank guarantee · statutory window · built-up area ·
// dental-chair ramp · Reg 6(2)(h)) that reacts to every selection.
// ──────────────────────────────────────────────────────────────────
import { Fragment, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import * as Icons from '../../lib/icons.js';
import {
  FileText, Check, CheckCircle2, ChevronLeft, ChevronRight, Loader2,
  AlertTriangle, Building2, MapPin, Lock, Landmark, CalendarClock,
  IndianRupee, ShieldCheck, Ruler, Armchair, Clock, Sparkles,
  CreditCard, Upload, Send, FileSearch, Video, PlusCircle, BadgeCheck,
  ScrollText, XCircle,
} from 'lucide-react';
import {
  WORKFLOWS, LAND_REQUIREMENTS, DENTAL_CHAIR_PLAN, DOCUMENT_FAMILIES, COLLEGES,
} from '../../lib/data.js';
import { COLLEGE_HISTORY, evaluateGeoCompliance } from '../../lib/regulatory.js';
import { createApplication, listApplications } from '../../api/applicationApi.js';
import { useAuth } from '../../context/AuthContext.jsx';

// ── Statutory constants ─────────────────────────────────────────────
const STEPS = ['Pathway', 'Institution', 'Scheme', 'Review'];
const FEES = { WORKFLOW_1_NEW_COLLEGE_FIRST_PG: 600000, WORKFLOW_2_INCREASE_BDS_MDS_SEATS: 300000, WORKFLOW_5_PRE_PG_INSPECTION: 300000, WORKFLOW_3_RENEWAL_BDS_MDS: 100000, WORKFLOW_4_RECOGNITION_BDS_MDS: 200000, WORKFLOW_6_PERIODIC_INSPECTION: 100000, WORKFLOW_7_COMPLIANCE_VERIFICATION: 0 };
const FORM_NO = { WORKFLOW_1_NEW_COLLEGE_FIRST_PG: 'Form 1', WORKFLOW_5_PRE_PG_INSPECTION: 'Form 2', WORKFLOW_2_INCREASE_BDS_MDS_SEATS: 'Form 3' };
// Workflows that can only be filed against an institution already on record.
const REQUIRES_EXISTING = ['WORKFLOW_3_RENEWAL_BDS_MDS', 'WORKFLOW_2_INCREASE_BDS_MDS_SEATS', 'WORKFLOW_4_RECOGNITION_BDS_MDS', 'WORKFLOW_6_PERIODIC_INSPECTION', 'WORKFLOW_7_COMPLIANCE_VERIFICATION'];
const ACADEMIC_YEARS = ['2026-2027', '2027-2028'];
const GEO_NOTE = 'Reg 6(2)(h): medical college ≤10 km by road · relaxable to 30 km with owned campus 100-bed hospital';

const STATUS_STYLES = {
  Recognised: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  Permitted: 'border-azure/30 bg-azure/10 text-azure-dark',
  'Under Inspection': 'border-amber-200 bg-amber-50 text-amber-700',
  Proposed: 'border-slate-200 bg-slate-100 text-slate-500',
};
const CERT_SHORT = { essentiality: 'EC (Form 4)', affiliation: 'Affiliation', fire: 'Fire & Safety', aerb: 'AERB' };
const CERT_STYLES = {
  valid: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  expiring: 'border-amber-200 bg-amber-50 text-amber-700',
  expired: 'border-red-200 bg-red-50 text-red-600',
  invalid: 'border-red-200 bg-red-50 text-red-600',
};

// Which Form-1 annexure families must be assembled per pathway.
const DOC_RELEVANCE = {
  WORKFLOW_1_NEW_COLLEGE_FIRST_PG: null, // all families
  WORKFLOW_2_INCREASE_BDS_MDS_SEATS: ['Land & Building', 'Dental Clinic & Equipment', 'Faculty & Staff', 'Financial Capability', 'Hospital & Patient Care'],
  WORKFLOW_3_RENEWAL_BDS_MDS: ['Essentiality & Affiliation', 'Dental Clinic & Equipment', 'Faculty & Staff', 'Hospital & Patient Care'],
  WORKFLOW_4_RECOGNITION_BDS_MDS: ['Essentiality & Affiliation', 'Dental Clinic & Equipment', 'Faculty & Staff', 'Hospital & Patient Care'],
  WORKFLOW_5_PRE_PG_INSPECTION: ['Constitution & Eligibility', 'Dental Clinic & Equipment', 'Faculty & Staff', 'Financial Capability', 'Hospital & Patient Care'],
  WORKFLOW_6_PERIODIC_INSPECTION: ['Essentiality & Affiliation', 'Dental Clinic & Equipment', 'Faculty & Staff', 'Hospital & Patient Care'],
  WORKFLOW_7_COMPLIANCE_VERIFICATION: ['Dental Clinic & Equipment', 'Faculty & Staff'],
};

// ── Helpers ─────────────────────────────────────────────────────────
const asList = (d) => (Array.isArray(d) ? d : d?.items || d?.applications || []);
const fmtINR = (n) => (Number.isFinite(Number(n)) ? `₹${Number(n).toLocaleString('en-IN')}` : '—');
const fmtDay = (date, withYear = false) =>
  date ? new Date(date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', ...(withYear ? { year: 'numeric' } : {}) }) : '—';

/** Statutory application window vs the live clock (8th Amendment schedule). */
function windowFor(key, now = new Date()) {
  // BDS track: 15 Jun – 7 Jul · MDS (pre-pg) track: 15 Mar – 7 Apr
  const cfg = key === 'WORKFLOW_5_PRE_PG_INSPECTION' ? { om: 2, od: 15, cm: 3, cd: 7 } : { om: 5, od: 15, cm: 6, cd: 7 };
  const y = now.getFullYear();
  let open = new Date(y, cfg.om, cfg.od);
  let close = new Date(y, cfg.cm, cfg.cd, 23, 59, 59);
  let state = 'open';
  if (now > close) {
    state = 'closed'; // open/close roll over to next year's window
    open = new Date(y + 1, cfg.om, cfg.od);
    close = new Date(y + 1, cfg.cm, cfg.cd, 23, 59, 59);
  } else if (now < open) state = 'upcoming';
  const daysToOpen = Math.max(0, Math.ceil((open - now) / 86400000));
  return { state, open, close, daysToOpen };
}

/** Performance bank-guarantee tier (Reg 10/17/23). */
function guaranteeFor(key, intake) {
  if (key === 'WORKFLOW_1_NEW_COLLEGE_FIRST_PG') return intake ? (Number(intake) >= 100 ? '₹200 lakh' : '₹100 lakh') : '₹100–200 lakh';
  if (key === 'WORKFLOW_2_INCREASE_BDS_MDS_SEATS') return intake ? (Number(intake) >= 100 ? '₹1 crore' : '₹50 lakh') : '₹50 lakh – ₹1 crore';
  if (key === 'WORKFLOW_5_PRE_PG_INSPECTION') return '₹60 lakh (PG degree)';
  return 'Not applicable';
}

function suggestPurpose({ workflowKey, intake, currentIntake, academicYear, institutionName }) {
  const name = institutionName ? ` — ${institutionName}` : '';
  switch (workflowKey) {
    case 'WORKFLOW_1_NEW_COLLEGE_FIRST_PG': return `New dental college permission (BDS, Form 1)${name}`;
    case 'WORKFLOW_2_INCREASE_BDS_MDS_SEATS': return intake
      ? `Increase of BDS seats ${currentIntake || 0} → ${intake} (Form 3)`
      : 'Increase of BDS seats (Form 3)';
    case 'WORKFLOW_3_RENEWAL_BDS_MDS': return `Renewal of permission — BDS${intake ? ` (${intake} seats)` : ''}, AY ${academicYear}`;
    case 'WORKFLOW_4_RECOGNITION_BDS_MDS': return 'Recognition of BDS course u/s 10(2) — first batch at finals';
    case 'WORKFLOW_5_PRE_PG_INSPECTION': return 'Starting MDS course — first-time PG (Form 2)';
    case 'WORKFLOW_6_PERIODIC_INSPECTION': return 'Periodic inspection (5-yearly) — recognition status review';
    case 'WORKFLOW_7_COMPLIANCE_VERIFICATION': return 'Compliance verification against deficiency memo';
    default: return '';
  }
}

// ── Small shared pieces ─────────────────────────────────────────────
function StatusPill({ status }) {
  if (!status) return null;
  return <span className={`pill border ${STATUS_STYLES[status] || 'border-slate-200 bg-slate-100 text-slate-500'}`}>{status}</span>;
}

function WindowChip({ workflowKey, compact = false }) {
  if (!workflowKey) return null;
  const win = windowFor(workflowKey);
  if (win.state === 'open') {
    return (
      <span className="pill border border-emerald-200 bg-emerald-50 text-emerald-700">
        <CheckCircle2 className="h-3 w-3" /> OPEN — closes {fmtDay(win.close)}
      </span>
    );
  }
  if (win.state === 'upcoming') {
    return (
      <span className="pill border border-amber-200 bg-amber-50 text-amber-700">
        <Clock className="h-3 w-3" /> Opens in {win.daysToOpen} day{win.daysToOpen === 1 ? '' : 's'}
      </span>
    );
  }
  return (
    <span className="pill border border-slate-200 bg-slate-100 text-slate-500">
      <Lock className="h-3 w-3" /> Closed{compact ? '' : ` — opens ${fmtDay(win.open, true)}`}
    </span>
  );
}

/** Numbered progress header with connecting line + emerald ticks. */
function ProgressHeader({ step, onJump }) {
  return (
    <div className="glass-card mb-6 px-5 py-4">
      <div className="flex items-center">
        {STEPS.map((label, i) => {
          const done = i < step;
          const current = i === step;
          return (
            <Fragment key={label}>
              {i > 0 && <span className={`mx-2 h-px flex-1 sm:mx-3 ${i <= step ? 'bg-emerald-300' : 'bg-slate-200'}`} />}
              <button
                type="button"
                onClick={() => done && onJump(i)}
                disabled={!done}
                className={`flex items-center gap-2 ${done ? 'cursor-pointer' : 'cursor-default'}`}
              >
                <span className={`grid h-7 w-7 flex-shrink-0 place-items-center rounded-full text-xs font-bold transition-colors ${
                  done ? 'bg-emerald-500 text-white'
                    : current ? 'bg-clinic-600 text-white shadow-[0_0_0_4px_rgba(79,70,229,0.15)]'
                      : 'border border-slate-200 bg-white text-slate-400'}`}
                >
                  {done ? <Check className="h-3.5 w-3.5" /> : i + 1}
                </span>
                <span className={`hidden text-xs font-semibold sm:block ${current ? 'text-navy' : done ? 'text-emerald-600' : 'text-slate-400'}`}>
                  {label}
                </span>
              </button>
            </Fragment>
          );
        })}
      </div>
    </div>
  );
}

// ── Live requirements rail ──────────────────────────────────────────
function RailRow({ icon: Icon, label, children }) {
  return (
    <div className="flex items-start gap-2.5 border-b border-slate-100 py-2.5 last:border-0">
      <span className="mt-0.5 grid h-7 w-7 flex-shrink-0 place-items-center rounded-lg bg-clinic-50 text-clinic-600">
        <Icon className="h-3.5 w-3.5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{label}</p>
        <div className="mt-0.5 text-sm text-navy">{children}</div>
      </div>
    </div>
  );
}

function LiveRail({ workflowKey, intake, feeExempt }) {
  if (!workflowKey) {
    return (
      <div className="glass-card p-5" aria-hidden="true">
        <p className="mb-1 text-sm font-semibold text-navy">Live requirements preview</p>
        <p className="mb-4 text-xs text-slate-400">Pick a pathway — the statutory math appears here.</p>
        <div className="space-y-3">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="flex items-center gap-2.5">
              <div className="h-7 w-7 animate-pulse rounded-lg bg-clinic-100/70" style={{ animationDelay: `${i * 140}ms` }} />
              <div className="flex-1 space-y-1.5">
                <div className="h-2 w-20 animate-pulse rounded-full bg-slate-200" style={{ animationDelay: `${i * 140}ms` }} />
                <div className="h-2.5 animate-pulse rounded-full bg-slate-100" style={{ animationDelay: `${i * 140 + 70}ms`, width: `${70 - i * 8}%` }} />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }
  const fee = FEES[workflowKey] ?? 0;
  const land = intake ? LAND_REQUIREMENTS[Number(intake) >= 100 ? 1 : 0] : null;
  return (
    <div className="glass-card p-5">
      <div className="mb-1 flex items-center gap-2">
        <Sparkles className="h-4 w-4 text-clinic-600" />
        <p className="text-sm font-semibold text-navy">Live requirements preview</p>
      </div>
      <p className="mb-2 text-xs text-slate-400">Updates with every selection.</p>

      <RailRow icon={IndianRupee} label="Statutory fee">
        {feeExempt ? (
          <span><s className="text-slate-400">{fee ? fmtINR(fee) : '—'}</s> <span className="font-semibold text-emerald-600">Exempt (Govt college)</span></span>
        ) : (
          <span className="font-semibold">{fee ? fmtINR(fee) : 'No fee'}</span>
        )}
      </RailRow>

      <RailRow icon={Landmark} label="Performance bank guarantee">
        <span className="font-semibold">{guaranteeFor(workflowKey, intake)}</span>
      </RailRow>

      <RailRow icon={CalendarClock} label="Statutory window">
        <WindowChip workflowKey={workflowKey} />
      </RailRow>

      <RailRow icon={Ruler} label="Built-up area · Reg 6(2)(c)">
        {land ? (
          <span className="font-semibold">{land.y1} <span className="font-normal text-slate-400">Y1</span> → {land.y3} <span className="font-normal text-slate-400">Y3</span></span>
        ) : (
          <div className="space-y-0.5 text-xs text-slate-500">
            {LAND_REQUIREMENTS.map((r) => (
              <p key={r.intake}><span className="font-semibold text-navy">{r.intake.split(' ')[0]} seats:</span> {r.y1} → {r.y3}</p>
            ))}
          </div>
        )}
      </RailRow>

      <RailRow icon={Armchair} label="Dental-chair ramp · Reg 6(2)(k)">
        <table className="mt-1 w-full text-xs">
          <thead>
            <tr className="text-left text-[10px] uppercase tracking-wider text-slate-400">
              <th className="pb-1 font-semibold">Year</th>
              <th className={`pb-1 text-right font-semibold ${Number(intake) === 50 ? 'text-clinic-600' : ''}`}>50</th>
              <th className={`pb-1 text-right font-semibold ${Number(intake) >= 100 ? 'text-clinic-600' : ''}`}>100</th>
            </tr>
          </thead>
          <tbody>
            {DENTAL_CHAIR_PLAN.map((row) => (
              <tr key={row.year} className="border-t border-slate-100">
                <td className="py-1 text-slate-500">{row.year}</td>
                <td className={`py-1 text-right font-mono ${Number(intake) === 50 ? 'font-bold text-clinic-700' : 'text-slate-500'}`}>{row.i50}</td>
                <td className={`py-1 text-right font-mono ${Number(intake) >= 100 ? 'font-bold text-clinic-700' : 'text-slate-500'}`}>{row.i100}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </RailRow>

      <div className="mt-3 flex items-start gap-2 rounded-xl border border-clinic-100 bg-clinic-50/60 px-3 py-2.5">
        <MapPin className="mt-0.5 h-3.5 w-3.5 flex-shrink-0 text-clinic-600" />
        <p className="text-[11px] leading-relaxed text-clinic-700">{GEO_NOTE}</p>
      </div>
    </div>
  );
}

// ── Step 1 — Pathway ────────────────────────────────────────────────
function StepPathway({ workflowKey, onSelect }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {WORKFLOWS.map((w) => {
        const Icon = Icons[w.icon] || FileText;
        const win = windowFor(w.key);
        const selected = workflowKey === w.key;
        const fee = FEES[w.key] ?? 0;
        return (
          <button
            key={w.key}
            type="button"
            onClick={() => onSelect(w.key)}
            className={`relative rounded-2xl border bg-white p-4 text-left transition-all duration-200 ${
              selected ? 'border-transparent shadow-lg ring-2' : 'border-slate-200 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md'}`}
            style={selected ? { '--tw-ring-color': w.accent } : undefined}
          >
            {selected && (
              <span className="absolute right-3 top-3 grid h-5 w-5 place-items-center rounded-full text-white" style={{ background: w.accent }}>
                <Check className="h-3 w-3" />
              </span>
            )}
            <div className="flex items-start gap-3">
              <span className="grid h-10 w-10 flex-shrink-0 place-items-center rounded-xl" style={{ background: `${w.accent}1A`, color: w.accent }}>
                <Icon className="h-5 w-5" />
              </span>
              <div className="min-w-0 pr-5">
                <p className="text-sm font-bold text-navy">{w.short}</p>
                <p className="mt-0.5 line-clamp-1 text-[11px] text-slate-400">{w.name}</p>
              </div>
            </div>
            <p className="mt-2.5 line-clamp-2 text-xs leading-relaxed text-slate-500">{w.summary}</p>
            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              <span className="pill bg-slate-100 font-mono text-slate-600">{FORM_NO[w.key] || '—'}</span>
              <span className="pill bg-gold/10 font-semibold text-gold-dark">{fee ? fmtINR(fee) : 'No fee'}</span>
              <WindowChip workflowKey={w.key} compact />
            </div>
            {win.state === 'closed' && (
              <p className="mt-2 flex items-center gap-1.5 text-[11px] font-medium text-amber-700">
                <AlertTriangle className="h-3 w-3 flex-shrink-0" /> Draft now — window opens {fmtDay(win.open, true)}
              </p>
            )}
          </button>
        );
      })}
    </div>
  );
}

// ── Step 2 — Institution ────────────────────────────────────────────
function ExistingCollegeCard({ college, selected, onSelect, locked = false }) {
  if (!college) return null;
  return (
    <button
      type="button"
      onClick={onSelect}
      disabled={locked}
      className={`relative w-full rounded-2xl border bg-white p-4 text-left transition-all duration-200 ${
        locked ? 'border-clinic-200 ring-1 ring-clinic-200'
          : selected ? 'border-clinic-200 shadow-lg ring-2 ring-clinic-500/60'
            : 'border-slate-200 hover:border-slate-300 hover:shadow-md'}`}
    >
      {(selected || locked) && (
        <span className="absolute right-3 top-3 grid h-5 w-5 place-items-center rounded-full bg-clinic-600 text-white">
          {locked ? <Lock className="h-2.5 w-2.5" /> : <Check className="h-3 w-3" />}
        </span>
      )}
      <div className="flex items-start gap-3">
        <span className="grid h-10 w-10 flex-shrink-0 place-items-center rounded-xl bg-clinic-50 text-clinic-600">
          <Building2 className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1 pr-5">
          <p className="truncate text-sm font-bold text-navy">{college.name || 'Institution'}</p>
          <p className="text-xs text-slate-400">{[college.city, college.state].filter(Boolean).join(', ') || '—'}</p>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <StatusPill status={college.status} />
            <span className="pill bg-azure/10 font-semibold text-azure-dark">Intake {Number(college.intake) || 0}</span>
          </div>
        </div>
      </div>
    </button>
  );
}

function LockedInstitution({ collegeId }) {
  const college = COLLEGES.find((c) => c.id === collegeId) || { id: collegeId, name: 'Your institution', city: '', state: '', status: 'Permitted', intake: 0 };
  const history = COLLEGE_HISTORY[collegeId];
  const geo = evaluateGeoCompliance(history?.attachment);
  return (
    <div className="rounded-2xl border border-clinic-200 bg-gradient-to-br from-clinic-50/60 via-white to-white p-5 ring-1 ring-clinic-100">
      <div className="mb-3 flex items-center gap-2 text-xs font-semibold text-clinic-700">
        <Lock className="h-3.5 w-3.5" /> Filing on behalf of your institution
      </div>
      <div className="flex items-start gap-3">
        <span className="grid h-12 w-12 flex-shrink-0 place-items-center rounded-xl bg-clinic-600 text-white shadow-md">
          <Building2 className="h-6 w-6" />
        </span>
        <div className="min-w-0">
          <h3 className="font-display text-lg text-navy">{college.name}</h3>
          <p className="text-sm text-slate-500">{[college.city, college.state].filter(Boolean).join(', ') || '—'}</p>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <StatusPill status={college.status} />
            <span className="pill bg-azure/10 font-semibold text-azure-dark">Sanctioned intake {Number(college.intake) || 0}</span>
            <span className={`pill border ${geo.ok ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-red-200 bg-red-50 text-red-600'}`} title={geo.reason}>
              <MapPin className="h-3 w-3" /> {geo.ok ? `Geo ${geo.rule} verified` : 'Geo gate failing'}
            </span>
          </div>
        </div>
      </div>
      {Array.isArray(history?.certificates) && history.certificates.length > 0 && (
        <div className="mt-4 border-t border-clinic-100 pt-3">
          <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">Certificates on record</p>
          <div className="flex flex-wrap gap-1.5">
            {history.certificates.map((cert) => (
              <span key={cert.key} className={`pill border ${CERT_STYLES[cert.status] || CERT_STYLES.valid}`} title={cert.label}>
                <BadgeCheck className="h-3 w-3" /> {CERT_SHORT[cert.key] || cert.key} · {cert.status}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function StepInstitution(props) {
  const {
    role, userCollegeId, workflowKey, instMode, setInstMode,
    myColleges, collegesReady, selectedCollegeId, setSelectedCollegeId,
    proposedName, setProposedName, proposedCity, setProposedCity, proposedState, setProposedState,
  } = props;

  if (role === 'college') return <LockedInstitution collegeId={userCollegeId} />;

  const requiresExisting = REQUIRES_EXISTING.includes(workflowKey);
  const wfShort = WORKFLOWS.find((w) => w.key === workflowKey)?.short || 'this pathway';
  const inputCls = 'w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-navy placeholder:text-slate-300 focus:border-clinic/40 focus:outline-none focus:ring-2 focus:ring-clinic/20';

  return (
    <div className="space-y-4">
      {/* Mode toggle */}
      <div className="grid gap-3 sm:grid-cols-2">
        <button
          type="button"
          onClick={() => setInstMode('existing')}
          className={`flex items-center gap-3 rounded-2xl border bg-white p-4 text-left transition ${
            instMode === 'existing' ? 'border-clinic-200 ring-2 ring-clinic-500/60' : 'border-slate-200 hover:border-slate-300'}`}
        >
          <span className="grid h-9 w-9 flex-shrink-0 place-items-center rounded-xl bg-clinic-50 text-clinic-600"><Building2 className="h-[18px] w-[18px]" /></span>
          <div>
            <p className="text-sm font-bold text-navy">Your institutions</p>
            <p className="text-xs text-slate-400">Colleges already on your case file</p>
          </div>
        </button>
        <button
          type="button"
          onClick={() => !requiresExisting && setInstMode('propose')}
          disabled={requiresExisting}
          className={`flex items-center gap-3 rounded-2xl border bg-white p-4 text-left transition ${
            requiresExisting ? 'cursor-not-allowed border-slate-100 opacity-60'
              : instMode === 'propose' ? 'border-clinic-200 ring-2 ring-clinic-500/60' : 'border-slate-200 hover:border-slate-300'}`}
        >
          <span className="grid h-9 w-9 flex-shrink-0 place-items-center rounded-xl bg-gold/15 text-gold-dark"><PlusCircle className="h-[18px] w-[18px]" /></span>
          <div>
            <p className="text-sm font-bold text-navy">Propose a new college</p>
            <p className="text-xs text-slate-400">
              {requiresExisting ? `${wfShort} can only be filed for an existing institution` : 'A greenfield Form 1 scheme'}
            </p>
          </div>
        </button>
      </div>

      <AnimatePresence mode="wait">
        {instMode === 'existing' ? (
          <motion.div key="existing" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.2 }}>
            {!collegesReady && (
              <div className="flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white px-6 py-10 text-sm text-slate-500">
                <Loader2 className="h-4 w-4 animate-spin text-clinic-600" /> Loading your institutions…
              </div>
            )}
            {collegesReady && myColleges.length === 0 && (
              <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-slate-200 bg-slate-50/60 px-6 py-10 text-center">
                <Building2 className="h-7 w-7 text-slate-300" />
                <p className="text-sm font-semibold text-navy">No institutions on file yet</p>
                <p className="max-w-sm text-xs text-slate-500">
                  Institutions appear here once you have an application on record.
                  {!requiresExisting && ' For a brand-new college, switch to “Propose a new college”.'}
                </p>
              </div>
            )}
            {collegesReady && myColleges.length > 0 && (
              <div className="grid gap-3 sm:grid-cols-2">
                {myColleges.map((c) => (
                  <ExistingCollegeCard key={c.id} college={c} selected={selectedCollegeId === c.id} onSelect={() => setSelectedCollegeId(c.id)} />
                ))}
              </div>
            )}
          </motion.div>
        ) : (
          <motion.div key="propose" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.2 }}
            className="rounded-2xl border border-slate-200 bg-white p-5"
          >
            <p className="mb-3 flex items-center gap-2 text-sm font-semibold text-navy">
              <PlusCircle className="h-4 w-4 text-gold-dark" /> Proposed institution details
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block sm:col-span-2">
                <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">College name *</span>
                <input value={proposedName} onChange={(e) => setProposedName(e.target.value)} placeholder="e.g. Sunrise Dental College & Hospital" className={inputCls} />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">City *</span>
                <input value={proposedCity} onChange={(e) => setProposedCity(e.target.value)} placeholder="e.g. Nagpur" className={inputCls} />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">State *</span>
                <input value={proposedState} onChange={(e) => setProposedState(e.target.value)} placeholder="e.g. Maharashtra" className={inputCls} />
              </label>
            </div>
            <p className="mt-3 text-[11px] text-slate-400">
              The applicant must be an eligible body under Reg 6(1) — State Govt, university, autonomous body, registered society or charitable trust.
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ── Step 3 — Scheme ─────────────────────────────────────────────────
function IntakeCard({ seats, selected, onSelect, workflowKey }) {
  const land = LAND_REQUIREMENTS[seats >= 100 ? 1 : 0];
  const chairs = DENTAL_CHAIR_PLAN.map((r) => (seats >= 100 ? r.i100 : r.i50));
  return (
    <button
      type="button"
      onClick={onSelect}
      className={`relative rounded-2xl border bg-white p-5 text-left transition-all duration-200 ${
        selected ? 'border-clinic-200 shadow-lg ring-2 ring-clinic-500/60' : 'border-slate-200 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md'}`}
    >
      {selected && (
        <span className="absolute right-3 top-3 grid h-5 w-5 place-items-center rounded-full bg-clinic-600 text-white"><Check className="h-3 w-3" /></span>
      )}
      <p className="font-display text-3xl text-navy">{seats}<span className="ml-1.5 text-sm font-normal text-slate-400">seats / year</span></p>
      <div className="mt-3 space-y-1.5 text-xs text-slate-500">
        <p className="flex items-center gap-1.5"><Ruler className="h-3.5 w-3.5 flex-shrink-0 text-clinic-500" /> Built-up {land.y1} (Y1) → {land.y3} (Y3)</p>
        <p className="flex items-center gap-1.5"><Armchair className="h-3.5 w-3.5 flex-shrink-0 text-clinic-500" /> Chairs {chairs.join(' → ')}</p>
        <p className="flex items-center gap-1.5">
          <Landmark className="h-3.5 w-3.5 flex-shrink-0 text-clinic-500" />
          {workflowKey === 'WORKFLOW_2_INCREASE_BDS_MDS_SEATS' ? `Guarantee tier ${seats >= 100 ? '₹1 crore' : '₹50 lakh'}` : `Establishment guarantee ${seats >= 100 ? '₹200 lakh' : '₹100 lakh'}`}
        </p>
      </div>
    </button>
  );
}

function StepScheme(props) {
  const {
    workflowKey, intake, setIntake, currentIntake, existingCollege,
    academicYear, setAcademicYear, purpose, setPurpose, setPurposeTouched,
    feeExempt, setFeeExempt,
  } = props;
  const isIncrease = workflowKey === 'WORKFLOW_2_INCREASE_BDS_MDS_SEATS';
  const delta = isIncrease && intake ? Number(intake) - (Number(currentIntake) || 0) : null;
  return (
    <div className="space-y-5">
      <div>
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-semibold text-navy">{isIncrease ? 'Proposed annual intake' : 'Annual intake (BDS admissions)'}</p>
          {isIncrease && (
            <div className="flex items-center gap-2 text-sm">
              <span className="pill bg-slate-100 font-mono text-slate-600">current {Number(currentIntake) || 0}</span>
              <ChevronRight className="h-3.5 w-3.5 text-slate-300" />
              <span className="pill-clinic font-mono">proposed {intake || '—'}</span>
              {delta !== null && (
                <span className={`pill border ${delta > 0 ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-slate-200 bg-slate-100 text-slate-500'}`}>
                  {delta > 0 ? `+${delta} seats` : 'No increase'}
                </span>
              )}
            </div>
          )}
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {[50, 100].map((seats) => (
            <IntakeCard key={seats} seats={seats} selected={Number(intake) === seats} onSelect={() => setIntake(seats)} workflowKey={workflowKey} />
          ))}
        </div>
        {isIncrease && existingCollege && existingCollege.status !== 'Recognised' && (
          <div className="mt-3 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-3">
            <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0 text-amber-600" />
            <p className="text-xs leading-relaxed text-amber-800">
              <strong>Reg 19 advisory:</strong> the BDS course at {existingCollege.name || 'this institution'} is currently
              “{existingCollege.status || 'Permitted'}”. Drafting is allowed — submission stays gated until the course is <strong>Recognised</strong>.
            </p>
          </div>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">Academic year</span>
          <select
            value={academicYear}
            onChange={(e) => setAcademicYear(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-navy focus:border-clinic/40 focus:ring-2 focus:ring-clinic/20"
          >
            {ACADEMIC_YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
        </label>
        <div className="flex items-end">
          <button
            type="button"
            onClick={() => setFeeExempt(!feeExempt)}
            className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition ${
              feeExempt ? 'border-emerald-200 bg-emerald-50/80' : 'border-slate-200 bg-white hover:border-slate-300'}`}
          >
            <span className={`relative h-5 w-9 flex-shrink-0 rounded-full transition-colors ${feeExempt ? 'bg-emerald-500' : 'bg-slate-200'}`}>
              <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${feeExempt ? 'left-[18px]' : 'left-0.5'}`} />
            </span>
            <span>
              <span className={`block text-sm font-semibold ${feeExempt ? 'text-emerald-700' : 'text-navy'}`}>Government college — fee exempt</span>
              <span className="block text-[11px] text-slate-400">Government dental colleges are fully exempted from all fees</span>
            </span>
          </button>
        </div>
      </div>

      <label className="block">
        <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">Purpose of application</span>
        <textarea
          rows={2}
          value={purpose}
          onChange={(e) => { setPurpose(e.target.value); setPurposeTouched(true); }}
          className="w-full resize-none rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-navy focus:border-clinic/40 focus:outline-none focus:ring-2 focus:ring-clinic/20"
        />
        <span className="mt-1 flex items-center gap-1 text-[11px] text-slate-400">
          <Sparkles className="h-3 w-3 text-clinic-500" /> Auto-suggested from your selections — edit freely.
        </span>
      </label>
    </div>
  );
}

// ── Step 4 — Review & file ──────────────────────────────────────────
function StepReview(props) {
  const {
    workflow, institutionName, institutionLine, isProposed, intake, currentIntake,
    academicYear, purpose, feeExempt, gateBlocked, gateCollegeStatus,
    creating, error, onCreate,
  } = props;
  const key = workflow?.key;
  const relevant = DOC_RELEVANCE[key] === null || !DOC_RELEVANCE[key]
    ? DOCUMENT_FAMILIES
    : DOCUMENT_FAMILIES.filter((f) => DOC_RELEVANCE[key].includes(f.family));
  const fee = FEES[key] ?? 0;
  const win = windowFor(key || 'WORKFLOW_1_NEW_COLLEGE_FIRST_PG');
  const isIncrease = key === 'WORKFLOW_2_INCREASE_BDS_MDS_SEATS';

  return (
    <div className="grid gap-5 lg:grid-cols-[1.2fr_1fr]">
      {/* Left — readiness checklist + gate preview */}
      <div className="space-y-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="mb-1 flex items-center gap-2 text-sm font-semibold text-navy">
            <ScrollText className="h-4 w-4 text-clinic-600" /> Document readiness — to be uploaded after drafting
          </p>
          <p className="mb-3 text-[11px] text-slate-400">{relevant.length} statutory families apply to {workflow?.short || 'this pathway'}.</p>
          <div className="divide-y divide-slate-100">
            {key === 'WORKFLOW_1_NEW_COLLEGE_FIRST_PG' && (
              <>
                {[
                  { label: 'Essentiality Certificate (Form 4)', clause: 'Reg. 6(2)(e)' },
                  { label: 'University affiliation (Form 5)', clause: 'Reg. 6(2)(f)' },
                ].map((d) => (
                  <div key={d.label} className="flex flex-wrap items-center gap-2 bg-gold/5 px-1 py-2.5">
                    <BadgeCheck className="h-4 w-4 flex-shrink-0 text-gold-dark" />
                    <p className="min-w-0 flex-1 text-sm font-semibold text-navy">{d.label}</p>
                    <span className="pill bg-slate-100 font-mono text-[10px] text-slate-500">{d.clause}</span>
                    <span className="pill border border-amber-200 bg-amber-50 text-amber-700">To be uploaded</span>
                  </div>
                ))}
              </>
            )}
            {relevant.map((f) => (
              <div key={f.family} className="flex flex-wrap items-center gap-2 px-1 py-2.5">
                <FileText className="h-4 w-4 flex-shrink-0 text-slate-300" />
                <p className="min-w-0 flex-1 text-sm text-slate-600">{f.family} <span className="text-[11px] text-slate-400">· {f.count} documents</span></p>
                <span className="pill bg-slate-100 font-mono text-[10px] text-slate-500">{f.clause}</span>
                <span className="pill border border-amber-200 bg-amber-50 text-amber-700">To be uploaded</span>
              </div>
            ))}
          </div>
        </div>

        {/* Eligibility gate preview */}
        {gateBlocked ? (
          <div className="rounded-2xl border border-amber-300/80 bg-gradient-to-br from-amber-50 to-orange-50/60 p-5 ring-1 ring-amber-200/60">
            <p className="mb-1.5 flex items-center gap-2 text-sm font-bold text-amber-900">
              <AlertTriangle className="h-4 w-4" /> Reg 19 eligibility gate — submission blocked
            </p>
            <p className="text-xs leading-relaxed text-amber-800">
              Reg 19(a): the BDS course must be <strong>Recognised</strong> for the existing intake before a seat increase can be
              submitted — {institutionName || 'the institution'} is currently “{gateCollegeStatus || 'Permitted'}”. The draft will be
              created with the gate recorded; you can pay, upload and prepare, but submission stays locked until recognition.
            </p>
          </div>
        ) : (
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5">
            <p className="mb-1.5 flex items-center gap-2 text-sm font-bold text-emerald-800">
              <ShieldCheck className="h-4 w-4" /> Eligibility gate — clear to file
            </p>
            <p className="text-xs leading-relaxed text-emerald-700">
              No statutory blockers detected for {workflow?.short || 'this pathway'}. The draft is created immediately;
              pay the fee, upload the annexures and submit inside the window.
            </p>
          </div>
        )}
      </div>

      {/* Right — final summary + CTA */}
      <div className="space-y-4">
        <div className="glass-card overflow-hidden">
          <div className="border-b border-slate-100 bg-gradient-to-r from-clinic-50/80 to-azure/5 px-5 py-3.5">
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-clinic-700">Final summary</p>
            <p className="font-display text-base text-navy">{workflow?.short || '—'} <span className="font-sans text-xs font-normal text-slate-400">· {FORM_NO[key] || 'No form'}</span></p>
          </div>
          <dl className="space-y-2.5 px-5 py-4 text-sm">
            <div className="flex justify-between gap-3">
              <dt className="text-slate-400">Institution</dt>
              <dd className="text-right font-semibold text-navy">
                {institutionName || '—'}
                {isProposed && <span className="ml-1.5 align-middle"><span className="pill bg-slate-100 text-slate-500">Proposed</span></span>}
              </dd>
            </div>
            {institutionLine && (
              <div className="flex justify-between gap-3">
                <dt className="text-slate-400">Location</dt>
                <dd className="text-right text-slate-600">{institutionLine}</dd>
              </div>
            )}
            <div className="flex justify-between gap-3">
              <dt className="text-slate-400">Intake</dt>
              <dd className="font-mono font-semibold text-navy">
                {isIncrease ? `${Number(currentIntake) || 0} → ${intake || '—'}` : `${intake || '—'} seats`}
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-slate-400">Academic year</dt>
              <dd className="font-semibold text-navy">{academicYear}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-slate-400">Purpose</dt>
              <dd className="max-w-[60%] text-right text-slate-600">{purpose || '—'}</dd>
            </div>
            <div className="flex justify-between gap-3 border-t border-slate-100 pt-2.5">
              <dt className="text-slate-400">Statutory fee</dt>
              <dd className="text-right">
                {feeExempt ? (
                  <span><s className="text-slate-400">{fee ? fmtINR(fee) : '—'}</s> <span className="font-bold text-emerald-600">Exempt</span></span>
                ) : (
                  <span className="font-bold text-navy">{fee ? fmtINR(fee) : 'No fee'}</span>
                )}
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-slate-400">Bank guarantee</dt>
              <dd className="font-semibold text-navy">{guaranteeFor(key, intake)}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-slate-400">Window deadline</dt>
              <dd className="font-semibold text-navy">{fmtDay(win.close, true)}</dd>
            </div>
          </dl>
          <div className="px-5 pb-5">
            {error && (
              <div className="mb-3 flex items-start gap-2 rounded-xl border border-coral/30 bg-coral/10 px-3.5 py-2.5">
                <XCircle className="mt-0.5 h-4 w-4 flex-shrink-0 text-coral-dark" />
                <p className="text-xs font-medium text-coral-dark">{error}</p>
              </div>
            )}
            <button
              type="button"
              onClick={onCreate}
              disabled={creating}
              className="btn-primary btn-sheen w-full justify-center py-3 text-sm disabled:cursor-not-allowed disabled:opacity-70"
            >
              {creating ? (<><Loader2 className="h-4 w-4 animate-spin" /> Creating draft…</>) : (<><FileText className="h-4 w-4" /> Create draft application</>)}
            </button>
            <p className="mt-2 text-center text-[11px] text-slate-400">Creates a draft — nothing is submitted to the Council yet.</p>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Success screen ──────────────────────────────────────────────────
function SuccessScreen({ app, workflowKey, feeExempt, onReset }) {
  const navigate = useNavigate();
  const feeAmt = app?.fee?.amount ?? (feeExempt ? 0 : FEES[workflowKey] ?? 0);
  const win = windowFor(workflowKey || 'WORKFLOW_1_NEW_COLLEGE_FIRST_PG');
  const nextSteps = [
    { icon: CreditCard, label: feeAmt > 0 ? `Pay ${fmtINR(feeAmt)}` : 'No fee due (exempt)' },
    { icon: Upload, label: 'Upload documents' },
    { icon: Send, label: `Submit before ${fmtDay(win.close, true)}` },
    { icon: FileSearch, label: 'DCI scrutiny' },
    { icon: Video, label: 'AI video inspection' },
  ];
  return (
    <motion.div initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.35 }} className="mx-auto max-w-2xl">
      <div className="glass-card overflow-hidden p-8 text-center sm:p-10">
        <motion.div
          initial={{ scale: 0.4, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 220, damping: 16 }}
          className="mx-auto mb-5 grid h-24 w-24 place-items-center rounded-full bg-emerald-50 ring-8 ring-emerald-50/60"
        >
          <svg viewBox="0 0 52 52" className="h-14 w-14">
            <motion.circle
              cx="26" cy="26" r="23" fill="none" stroke="#10B981" strokeWidth="3"
              initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.6, ease: 'easeOut' }}
            />
            <motion.path
              d="M15 27l8 8 15-16" fill="none" stroke="#10B981" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"
              initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.45, delay: 0.45, ease: 'easeOut' }}
            />
          </svg>
        </motion.div>

        <span className="eyebrow-clinic mb-3"><CheckCircle2 className="h-3 w-3" /> Draft created</span>
        <h2 className="font-display text-2xl text-navy">Your application draft is on file</h2>
        <p className="mt-3 font-mono text-3xl font-bold tracking-tight text-clinic-700 sm:text-4xl">
          {app?.applicationNo || 'DCI-2026-D···'}
        </p>
        <p className="mt-1.5 text-sm text-slate-500">{app?.purpose || 'New statutory application'}</p>

        {/* What happens next */}
        <div className="mt-8 rounded-2xl border border-slate-100 bg-slate-50/60 p-5 text-left">
          <p className="mb-4 text-[10px] font-bold uppercase tracking-[0.18em] text-slate-400">What happens next</p>
          <div className="relative space-y-0">
            {nextSteps.map((s, i) => (
              <motion.div
                key={s.label}
                initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.5 + i * 0.12 }}
                className="relative flex items-center gap-3 pb-4 last:pb-0"
              >
                {i < nextSteps.length - 1 && <span className="absolute left-[15px] top-8 h-[calc(100%-26px)] w-px bg-slate-200" />}
                <span className={`grid h-8 w-8 flex-shrink-0 place-items-center rounded-full ${i === 0 ? 'bg-clinic-600 text-white shadow-md' : 'border border-slate-200 bg-white text-slate-400'}`}>
                  <s.icon className="h-3.5 w-3.5" />
                </span>
                <p className={`text-sm ${i === 0 ? 'font-semibold text-navy' : 'text-slate-500'}`}>{s.label}</p>
                {i === 0 && <span className="pill-clinic ml-auto">next up</span>}
              </motion.div>
            ))}
          </div>
        </div>

        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          <button type="button" onClick={() => navigate('/dashboard/applications')} className="btn-primary btn-sheen px-5">
            Open in Applications <ChevronRight className="h-4 w-4" />
          </button>
          <button type="button" onClick={onReset} className="btn-secondary px-5">
            <PlusCircle className="h-4 w-4" /> File another
          </button>
        </div>
      </div>
    </motion.div>
  );
}

// ── The wizard ──────────────────────────────────────────────────────
export default function NewApplication() {
  const { user } = useAuth();
  const role = user?.role;
  const isCollege = role === 'college';
  const userCollegeId = user?.collegeId || null;

  const [step, setStep] = useState(0);
  const [workflowKey, setWorkflowKey] = useState(null);
  const [instMode, setInstMode] = useState('existing');
  const [myColleges, setMyColleges] = useState([]);
  const [collegesReady, setCollegesReady] = useState(false);
  const [selectedCollegeId, setSelectedCollegeId] = useState('');
  const [proposedName, setProposedName] = useState('');
  const [proposedCity, setProposedCity] = useState('');
  const [proposedState, setProposedState] = useState('');
  const [intake, setIntake] = useState(null);
  const [academicYear, setAcademicYear] = useState(ACADEMIC_YEARS[0]);
  const [purpose, setPurpose] = useState('');
  const [purposeTouched, setPurposeTouched] = useState(false);
  const [feeExempt, setFeeExempt] = useState(false);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');
  const [created, setCreated] = useState(null);

  const workflow = WORKFLOWS.find((w) => w.key === workflowKey) || null;

  // Build the applicant's institution portfolio from their applications.
  useEffect(() => {
    if (isCollege) { setCollegesReady(true); return undefined; }
    let alive = true;
    listApplications()
      .then((d) => {
        if (!alive) return;
        const seen = new Map();
        asList(d).forEach((a) => {
          const c = a?.collegeId;
          if (!c) return;
          if (typeof c === 'string') {
            const sc = COLLEGES.find((x) => x.id === c);
            if (sc && !seen.has(sc.id)) seen.set(sc.id, { ...sc });
            return;
          }
          const id = c._id || c.id;
          if (id && c.name && !seen.has(id)) {
            seen.set(id, { id, name: c.name, city: c.city || '', state: c.state || '', status: c.status || 'Proposed', intake: Number(c.intake) || 0 });
          }
        });
        setMyColleges([...seen.values()]);
      })
      .catch(() => { if (alive) setMyColleges([]); })
      .finally(() => { if (alive) setCollegesReady(true); });
    return () => { alive = false; };
  }, [isCollege]);

  // Pathway changes reshape the institution step defaults.
  useEffect(() => {
    if (!workflowKey || isCollege) return;
    if (workflowKey === 'WORKFLOW_1_NEW_COLLEGE_FIRST_PG') setInstMode('propose');
    else if (REQUIRES_EXISTING.includes(workflowKey)) setInstMode('existing');
  }, [workflowKey, isCollege]);

  // Resolve the chosen institution defensively.
  const lockedCollege = isCollege
    ? (COLLEGES.find((c) => c.id === userCollegeId) || { id: userCollegeId, name: 'Your institution', city: '', state: '', status: 'Permitted', intake: 0 })
    : null;
  const chosenExisting = isCollege ? lockedCollege : myColleges.find((c) => c.id === selectedCollegeId) || null;
  const usingExisting = isCollege || instMode === 'existing';
  const institutionName = usingExisting ? chosenExisting?.name : proposedName.trim();
  const institutionLine = usingExisting
    ? [chosenExisting?.city, chosenExisting?.state].filter(Boolean).join(', ')
    : [proposedCity.trim(), proposedState.trim()].filter(Boolean).join(', ');
  const currentIntake = workflowKey === 'WORKFLOW_2_INCREASE_BDS_MDS_SEATS' ? Number(chosenExisting?.intake) || 0 : 0;
  const gateBlocked = workflowKey === 'WORKFLOW_2_INCREASE_BDS_MDS_SEATS' && usingExisting && !!chosenExisting && chosenExisting.status !== 'Recognised';

  // Keep the purpose line auto-suggested until the user edits it.
  useEffect(() => {
    if (purposeTouched || !workflowKey) return;
    setPurpose(suggestPurpose({ workflowKey, intake, currentIntake, academicYear, institutionName }));
  }, [purposeTouched, workflowKey, intake, currentIntake, academicYear, institutionName]);

  // Per-step validity drives the Continue button.
  const stepValid = useMemo(() => {
    if (step === 0) return !!workflowKey;
    if (step === 1) {
      if (isCollege) return !!userCollegeId;
      if (instMode === 'existing') return !!selectedCollegeId;
      return !!(proposedName.trim() && proposedCity.trim() && proposedState.trim());
    }
    if (step === 2) return !!intake && !!academicYear && !!purpose.trim();
    return true;
  }, [step, workflowKey, isCollege, userCollegeId, instMode, selectedCollegeId, proposedName, proposedCity, proposedState, intake, academicYear, purpose]);

  async function handleCreate() {
    setCreating(true);
    setError('');
    try {
      const body = {
        workflowKey,
        purpose: purpose.trim(),
        intakeRequested: Number(intake) || 0,
        currentIntake,
        proposedIntake: Number(intake) || 0,
        academicYear,
        feeExempt,
        ...(usingExisting && chosenExisting?.id
          ? { collegeId: chosenExisting.id }
          : { proposedCollegeName: proposedName.trim(), city: proposedCity.trim(), state: proposedState.trim() }),
      };
      const res = await createApplication(body);
      setCreated(res?.application || res || {});
    } catch (e) {
      setError(e?.message || 'Could not create the draft application. Please retry.');
    } finally {
      setCreating(false);
    }
  }

  function resetWizard() {
    setCreated(null);
    setStep(0);
    setWorkflowKey(null);
    setInstMode('existing');
    setSelectedCollegeId('');
    setProposedName('');
    setProposedCity('');
    setProposedState('');
    setIntake(null);
    setAcademicYear(ACADEMIC_YEARS[0]);
    setPurpose('');
    setPurposeTouched(false);
    setFeeExempt(false);
    setError('');
  }

  if (created) {
    return <SuccessScreen app={created} workflowKey={workflowKey} feeExempt={feeExempt} onReset={resetWizard} />;
  }

  const stepTitles = [
    { title: 'Choose the statutory pathway', sub: 'All 7 inspection workflows under the 2006 Regulations — each carries its own form, fee and window.' },
    { title: 'Name the institution', sub: isCollege ? 'Your filing is locked to your institution on record.' : 'File for an institution on your case file, or propose a brand-new college.' },
    { title: 'Define the scheme', sub: 'Intake, academic year and the purpose line that appears on the Council record.' },
    { title: 'Review & file', sub: 'A readiness checklist and the eligibility gate, before the draft is created.' },
  ];

  return (
    <div>
      {/* Page header */}
      <div className="mb-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <span className="eyebrow-clinic mb-3"><FileText className="h-3 w-3" /> New Statutory Application</span>
            <h1 className="font-display text-2xl text-navy sm:text-3xl">File a new application</h1>
            <p className="mt-1.5 max-w-2xl text-sm text-slate-500">
              Form 1 (new college) · Form 2 (MDS) · Form 3 (seat increase) under the DCI Establishment Regulations 2006.
              BDS-track window <strong className="text-navy">15 Jun – 7 Jul 2026</strong> · MDS-track window 15 Mar – 7 Apr.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              // Fill all wizard steps with realistic mock data
              setWorkflowKey('WORKFLOW_1_NEW_COLLEGE_FIRST_PG');
              setInstMode('propose');
              setProposedName('Sunrise Dental College & Hospital');
              setProposedCity('Nagpur');
              setProposedState('Maharashtra');
              setIntake(100);
              setAcademicYear(ACADEMIC_YEARS[0]);
              setFeeExempt(false);
              setPurpose('New dental college permission (BDS, Form 1) — Sunrise Dental College & Hospital');
              setPurposeTouched(true);
              setError('');
              setStep(3); // Jump to Review
            }}
            className="inline-flex items-center gap-2 rounded-xl border border-amber-300 bg-gradient-to-r from-amber-50 to-yellow-50 px-4 py-2.5 text-sm font-semibold text-amber-800 shadow-sm transition-all duration-200 hover:shadow-md hover:border-amber-400 hover:-translate-y-0.5 hover:from-amber-100 hover:to-yellow-100 active:translate-y-0"
          >
            <Sparkles className="h-4 w-4 text-amber-600" />
            Autofill Mock
          </button>
        </div>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_330px]">
        {/* Wizard column */}
        <div className="min-w-0">
          <ProgressHeader step={step} onJump={setStep} />

          <div className="glass-card overflow-hidden p-5 sm:p-6">
            <div className="mb-5">
              <h2 className="font-display text-lg text-navy">{stepTitles[step].title}</h2>
              <p className="mt-0.5 text-xs text-slate-400">{stepTitles[step].sub}</p>
            </div>

            <AnimatePresence mode="wait">
              <motion.div
                key={step}
                initial={{ opacity: 0, x: 28 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -28 }}
                transition={{ duration: 0.24, ease: 'easeOut' }}
              >
                {step === 0 && <StepPathway workflowKey={workflowKey} onSelect={setWorkflowKey} />}
                {step === 1 && (
                  <StepInstitution
                    role={role}
                    userCollegeId={userCollegeId}
                    workflowKey={workflowKey}
                    instMode={instMode}
                    setInstMode={setInstMode}
                    myColleges={myColleges}
                    collegesReady={collegesReady}
                    selectedCollegeId={selectedCollegeId}
                    setSelectedCollegeId={setSelectedCollegeId}
                    proposedName={proposedName}
                    setProposedName={setProposedName}
                    proposedCity={proposedCity}
                    setProposedCity={setProposedCity}
                    proposedState={proposedState}
                    setProposedState={setProposedState}
                  />
                )}
                {step === 2 && (
                  <StepScheme
                    workflowKey={workflowKey}
                    intake={intake}
                    setIntake={setIntake}
                    currentIntake={currentIntake}
                    existingCollege={usingExisting ? chosenExisting : null}
                    academicYear={academicYear}
                    setAcademicYear={setAcademicYear}
                    purpose={purpose}
                    setPurpose={setPurpose}
                    setPurposeTouched={setPurposeTouched}
                    feeExempt={feeExempt}
                    setFeeExempt={setFeeExempt}
                  />
                )}
                {step === 3 && (
                  <StepReview
                    workflow={workflow}
                    institutionName={institutionName}
                    institutionLine={institutionLine}
                    isProposed={!usingExisting}
                    intake={intake}
                    currentIntake={currentIntake}
                    academicYear={academicYear}
                    purpose={purpose}
                    feeExempt={feeExempt}
                    gateBlocked={gateBlocked}
                    gateCollegeStatus={chosenExisting?.status}
                    creating={creating}
                    error={error}
                    onCreate={handleCreate}
                  />
                )}
              </motion.div>
            </AnimatePresence>

            {/* Back / Continue */}
            <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={() => setStep((s) => Math.max(0, s - 1))}
                disabled={step === 0}
                className={`btn-secondary ${step === 0 ? 'invisible' : ''}`}
              >
                <ChevronLeft className="h-4 w-4" /> Back
              </button>
              {step < STEPS.length - 1 ? (
                <button
                  type="button"
                  onClick={() => stepValid && setStep((s) => s + 1)}
                  disabled={!stepValid}
                  className="btn-primary disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Continue <ChevronRight className="h-4 w-4" />
                </button>
              ) : (
                <span className="text-[11px] text-slate-400">Review, then create the draft above.</span>
              )}
            </div>
          </div>
        </div>

        {/* Sticky live-requirements rail */}
        <aside className="hidden lg:sticky lg:top-6 lg:block">
          <LiveRail workflowKey={workflowKey} intake={intake} feeExempt={feeExempt} />
        </aside>
      </div>
    </div>
  );
}
