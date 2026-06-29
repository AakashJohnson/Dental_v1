// ──────────────────────────────────────────────────────────────────
// Statutory pathways — the 7 DCI inspection / approval workflows shown
// on the public landing page as application entry points. Mirrors the
// dashboard "Choose the statutory pathway" cards (NewApplication.jsx):
// same Form numbers, statutory fees and live application windows.
// Every card routes the institution to sign in, then drops them on the
// new-application wizard to begin filing.
// ──────────────────────────────────────────────────────────────────
import { Link } from 'react-router-dom';
import * as Icons from '../../lib/icons.js';
import { FileText, CheckCircle2, Clock, Lock, AlertTriangle, ArrowRight, LogIn } from 'lucide-react';
import { WORKFLOWS } from '../../lib/data.js';

// Statutory fee & form schedule — kept in sync with NewApplication.jsx.
const FEES = { WORKFLOW_1_NEW_COLLEGE_FIRST_PG: 600000, WORKFLOW_2_INCREASE_BDS_MDS_SEATS: 300000, WORKFLOW_5_PRE_PG_INSPECTION: 300000, WORKFLOW_3_RENEWAL_BDS_MDS: 100000, WORKFLOW_4_RECOGNITION_BDS_MDS: 200000, WORKFLOW_6_PERIODIC_INSPECTION: 100000, WORKFLOW_7_COMPLIANCE_VERIFICATION: 0 };
const FORM_NO = { WORKFLOW_1_NEW_COLLEGE_FIRST_PG: 'Form 1', WORKFLOW_5_PRE_PG_INSPECTION: 'Form 2', WORKFLOW_2_INCREASE_BDS_MDS_SEATS: 'Form 3' };

// Darken a light brand accent toward deep navy so it meets WCAG contrast as
// TEXT on white, while keeping the hue (preserves the per-pathway colour code).
function readable(hex) {
  const h = String(hex).replace('#', '');
  if (h.length < 6) return hex;
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  const mix = (c, t) => Math.round(c * 0.5 + t * 0.5);
  return `rgb(${mix(r, 20)}, ${mix(g, 18)}, ${mix(b, 58)})`;
}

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

function WindowChip({ workflowKey }) {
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
    <span className="pill border border-slate-200 bg-slate-100 text-slate-600">
      <Lock className="h-3 w-3" /> Closed
    </span>
  );
}

export function StatutoryPathways() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {WORKFLOWS.map((w) => {
        const Icon = Icons[w.icon] || FileText;
        const win = windowFor(w.key);
        const fee = FEES[w.key] ?? 0;
        return (
          <Link
            key={w.key}
            to="/login"
            state={{ from: '/dashboard/applications/new' }}
            className="group relative flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-sm transition-all duration-200 hover:-translate-y-1 hover:border-transparent hover:shadow-xl"
          >
            {/* Accent bar reveals on hover (canonical card language) */}
            <div className="absolute inset-x-0 top-0 h-1 origin-left scale-x-0 rounded-t-2xl transition-transform duration-500 group-hover:scale-x-100" style={{ background: w.accent }} />

            <div className="flex items-start gap-3">
              <span className="grid h-11 w-11 flex-shrink-0 place-items-center rounded-xl transition-transform duration-300 group-hover:scale-110" style={{ background: `${w.accent}1A`, color: w.accent }}>
                <Icon className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-navy">{w.short}</p>
                <p className="mt-0.5 line-clamp-1 text-[11px] text-slate-500">{w.name}</p>
              </div>
              <span className="font-display text-2xl font-black leading-none" style={{ color: readable(w.accent) }}>{String(w.n).padStart(2, '0')}</span>
            </div>

            <p className="mt-3 line-clamp-2 flex-1 text-xs leading-relaxed text-slate-500">{w.summary}</p>

            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              <span className="pill bg-slate-100 font-mono text-slate-600">{FORM_NO[w.key] || '—'}</span>
              <span className="pill bg-gold/10 font-semibold text-amber-800">{fee ? fmtINR(fee) : 'No fee'}</span>
              <WindowChip workflowKey={w.key} />
            </div>

            {win.state === 'closed' && (
              <p className="mt-2 flex items-center gap-1.5 text-[11px] font-medium text-amber-700">
                <AlertTriangle className="h-3 w-3 flex-shrink-0" /> Draft now — window opens {fmtDay(win.open, true)}
              </p>
            )}

            <span className="mt-3 inline-flex items-center gap-1.5 border-t border-slate-100 pt-3 text-xs font-bold" style={{ color: readable(w.accent) }}>
              <LogIn className="h-3.5 w-3.5" /> Sign in to apply
              <ArrowRight className="ml-auto h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
            </span>
          </Link>
        );
      })}

      {/* Explore-all CTA tile */}
      <Link
        to="/login"
        state={{ from: '/dashboard/applications/new' }}
        className="group relative flex flex-col items-start justify-center overflow-hidden rounded-2xl p-5 text-white shadow-glass transition-all duration-300 hover:-translate-y-1 hover:shadow-glass-xl"
        style={{ background: 'linear-gradient(135deg, #4F46E5 0%, #3B82F6 50%, #0284C7 100%)' }}
      >
        <div className="absolute inset-0 neural-bg opacity-25" />
        <div className="relative z-10">
          <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-white/20 backdrop-blur-sm">
            <LogIn className="h-5 w-5 text-white" />
          </div>
          <h3 className="font-display text-lg leading-snug">Start your application</h3>
          <p className="mt-1 text-sm text-white/75">Sign in to file under any of the 7 DCI pathways</p>
          <span className="mt-3 inline-flex items-center gap-1 text-sm font-bold transition-transform group-hover:translate-x-1">
            Sign in <ArrowRight className="h-4 w-4" />
          </span>
        </div>
      </Link>
    </div>
  );
}
