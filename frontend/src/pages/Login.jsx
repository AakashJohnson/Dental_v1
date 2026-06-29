import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import * as Icons from '../lib/icons.js';
import { Mail, Lock, LogIn, Loader2, ArrowRight, ShieldCheck, Check, Sparkles, Zap } from 'lucide-react';
import { ToothIcon } from '../components/icons/Tooth.jsx';
import { PERSONAS, WORKFLOWS } from '../lib/data.js';
import { roleLabel } from '../lib/roles.js';
import { useAuth } from '../context/AuthContext.jsx';

// Demo accounts created by the backend seed — selecting a role pre-fills
// its email so the portal can be tried instantly.
const DEMO_ACCOUNTS = {
  applicant: { email: 'applicant@example.com', password: 'apply123' },
  college: { email: 'college@dciportal.gov.in', password: 'college123' },
  inspector: { email: 'inspector@dciportal.gov.in', password: 'inspect123' },
  assessor: { email: 'assessor@dciportal.gov.in', password: 'assess123' },
  observer: { email: 'observer@dciportal.gov.in', password: 'observe123' },
  dci: { email: 'dci@dciportal.gov.in', password: 'dci12345' },
  committee: { email: 'committee@dciportal.gov.in', password: 'commit123' },
  govt: { email: 'govt@dciportal.gov.in', password: 'govt1234' },
  university: { email: 'university@dciportal.gov.in', password: 'univ1234' },
  admin: { email: 'admin@dciportal.gov.in', password: 'admin123' },
};

const EASE_SPRING = [0.34, 1.56, 0.64, 1];

export default function Login() {
  const { login, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = location.state?.from || '/dashboard';
  const reduce = useReducedMotion();

  const [role, setRole] = useState('applicant');
  const [email, setEmail] = useState(DEMO_ACCOUNTS.applicant.email);
  const [password, setPassword] = useState(DEMO_ACCOUNTS.applicant.password);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [iconKey, setIconKey] = useState(0); // triggers icon bounce

  const selected = PERSONAS.find((p) => p.key === role);

  function pickRole(p) {
    setRole(p.key);
    setError('');
    setIconKey((k) => k + 1);
    const demo = DEMO_ACCOUNTS[p.key];
    // Pre-fill the demo credentials when available, otherwise clear for manual entry.
    setEmail(demo ? demo.email : '');
    setPassword(demo ? demo.password : '');
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const data = await login(email.trim(), password);
      const actualRole = data?.user?.role;
      // Enforce that the account's role matches the chosen portal.
      if (actualRole && actualRole !== role) {
        logout();
        setError(
          `This account is registered as "${roleLabel(actualRole)}", not "${selected?.name}". Please select the correct portal.`
        );
        return;
      }
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(err.message || 'Login failed. Check your credentials.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="login-dental-stage relative flex min-h-[calc(100vh-3rem)] flex-col items-center overflow-hidden px-4 py-10 md:px-6 md:py-14">
      {/* ── Cinematic Background Layers ── */}
      {/* Morphing aurora blobs */}
      <div className="login-aurora" aria-hidden="true">
        <div className="login-aurora-blob login-aurora-blob--teal" />
        <div className="login-aurora-blob login-aurora-blob--iris" />
        <div className="login-aurora-blob login-aurora-blob--coral" />
        <div className="login-aurora-blob login-aurora-blob--gold" />
      </div>

      {/* Hexagonal dot matrix */}
      <div className="login-hex-grid" aria-hidden="true" />

      {/* Orbiting particles */}
      <div className="login-orbit-ring" aria-hidden="true">
        <div className="login-orbit-dot login-orbit-dot-1" />
        <div className="login-orbit-dot login-orbit-dot-2" />
        <div className="login-orbit-dot login-orbit-dot-3" />
        <div className="login-orbit-dot login-orbit-dot-4" />
      </div>

      {/* Rotating conic gradient ring */}
      <div className="login-conic-ring" aria-hidden="true" />

      {/* ── Main Content ── */}
      <div className="relative z-10 flex w-full max-w-[74rem] flex-col justify-center lg:min-h-[calc(100vh-9rem)]">
        {/* ── Header with floating tooth & sparkles ── */}
        <div className="login-entrance login-entrance-1 mb-7 flex flex-col items-center text-center">
          <div className="relative mb-3">
            {/* Sparkle particles */}
            <span className="login-sparkle text-clinic-400" style={{ top: -8, left: -12 }} />
            <span className="login-sparkle text-iris-light" style={{ top: -4, right: -14 }} />
            <span className="login-sparkle text-gold" style={{ bottom: -6, left: 4 }} />

            {/* Floating tooth icon */}
            <span className="login-tooth-3d grid h-14 w-14 place-items-center rounded-3xl bg-gradient-to-br from-clinic via-azure to-iris shadow-neon-teal">
              <ToothIcon className="h-7 w-7 text-white" />
            </span>

            {/* Pulsing ring */}
            <span className="absolute inset-0 -m-2 animate-pulse-ring rounded-3xl border-2 border-clinic/30" />
          </div>

          <h1 className="font-display text-2xl tracking-tight text-navy md:text-3xl">
            <span className="bg-gradient-to-r from-clinic via-azure-dark to-iris bg-clip-text text-transparent text-gradient-animate">
              Sign in to DCI Portal
            </span>
          </h1>
          <p className="mt-1.5 max-w-md text-sm leading-relaxed text-slate-500">
            Choose your role-based portal below, then authenticate to access your personalized dashboard.
          </p>
        </div>

        {/* ── Two-Column Grid ── */}
        <div className="grid gap-6 lg:grid-cols-[1.4fr_0.6fr] lg:items-start">
          {/* ── Portal / role picker ── */}
          <div className="login-entrance login-entrance-2">
            <p className="mb-4 flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.2em] text-clinic-700">
              <Sparkles className="h-3.5 w-3.5 text-iris" />
              Select your portal
            </p>

            <motion.div
              className="grid gap-2.5 sm:grid-cols-2"
              initial="hidden"
              animate="show"
              variants={{
                hidden: {},
                show: { transition: { staggerChildren: reduce ? 0 : 0.04, delayChildren: 0.15 } },
              }}
            >
              {PERSONAS.map((p) => {
                const Icon = Icons[p.icon] || Icons.UserCircle2;
                const isActive = p.key === role;
                return (
                  <motion.div
                    key={p.key}
                    variants={{
                      hidden: reduce ? { opacity: 0 } : { opacity: 0, y: 20, scale: 0.95 },
                      show: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.5, ease: EASE_SPRING } },
                    }}
                  >
                    <div
                      className={isActive ? 'login-role-card-active' : ''}
                      style={isActive ? { '--card-accent': p.color } : undefined}
                    >
                      <button
                        type="button"
                        onClick={() => pickRole(p)}
                        aria-pressed={isActive}
                        className={
                          'login-role-card group relative flex w-full items-start gap-3 rounded-[1.15rem] border p-3 text-left ' +
                          (isActive
                            ? 'border-transparent bg-white/92 shadow-glass'
                            : 'border-white/60 bg-white/55 hover:bg-white/85 hover:shadow-glass backdrop-blur-sm')
                        }
                        style={{ '--card-accent': p.color }}
                      >
                        <span
                          className={
                            'grid h-10 w-10 flex-shrink-0 place-items-center rounded-xl text-white shadow-md transition-all duration-300 group-hover:scale-110 group-hover:shadow-lg ' +
                            (isActive ? 'login-icon-bounce' : '')
                          }
                          key={isActive ? iconKey : 'static'}
                          style={{
                            background: `linear-gradient(135deg, ${p.color}, ${p.color}cc)`,
                            boxShadow: isActive
                              ? `0 6px 24px ${p.color}55, 0 0 0 2px ${p.color}22`
                              : `0 4px 12px ${p.color}33`,
                          }}
                        >
                          <Icon className="h-5 w-5" />
                        </span>

                        <span className="min-w-0 flex-1">
                          <span className="flex items-center gap-1.5">
                            <span className="text-sm font-semibold text-navy">{p.name}</span>
                            {DEMO_ACCOUNTS[p.key] && (
                              <span
                                className="rounded-full px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider"
                                style={{
                                  background: `${p.color}14`,
                                  color: p.color,
                                  boxShadow: `inset 0 0 0 1px ${p.color}28`,
                                }}
                              >
                                demo
                              </span>
                            )}
                          </span>
                          <span className="mt-0.5 block text-[11px] leading-snug text-slate-500">
                            {p.desc}
                          </span>
                        </span>

                        {/* Active checkmark */}
                        <AnimatePresence>
                          {isActive && (
                            <motion.span
                              initial={{ scale: 0, opacity: 0 }}
                              animate={{ scale: 1, opacity: 1 }}
                              exit={{ scale: 0, opacity: 0 }}
                              transition={{ type: 'spring', stiffness: 400, damping: 15 }}
                              className="absolute right-3 top-3 grid h-5 w-5 place-items-center rounded-full text-white"
                              style={{ background: p.color, boxShadow: `0 2px 10px ${p.color}66` }}
                            >
                              <Check className="h-3 w-3" />
                            </motion.span>
                          )}
                        </AnimatePresence>
                      </button>
                    </div>
                  </motion.div>
                );
              })}
            </motion.div>
          </div>

          {/* ── Credentials form ── */}
          <div className="login-entrance login-entrance-3 lg:sticky lg:top-24 lg:self-start">
            <form onSubmit={handleSubmit} className="login-form-glass space-y-5 p-7">
              {/* Selected-role context banner */}
              <AnimatePresence mode="wait">
                {selected && (
                  <motion.div
                    key={selected.key}
                    initial={{ opacity: 0, y: -10, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 10, scale: 0.96 }}
                    transition={{ duration: 0.35, ease: [0.22, 0.61, 0.36, 1] }}
                    className="flex items-center gap-3 rounded-2xl px-4 py-3"
                    style={{
                      background: `linear-gradient(135deg, ${selected.color}12, ${selected.color}06)`,
                      border: `1.5px solid ${selected.color}30`,
                      boxShadow: `0 4px 20px ${selected.color}10`,
                    }}
                  >
                    {(() => {
                      const Icon = Icons[selected.icon] || Icons.UserCircle2;
                      return (
                        <span
                          className="login-icon-bounce grid h-10 w-10 flex-shrink-0 place-items-center rounded-xl text-white shadow-md"
                          key={iconKey}
                          style={{
                            background: `linear-gradient(135deg, ${selected.color}, ${selected.color}cc)`,
                            boxShadow: `0 4px 16px ${selected.color}44`,
                          }}
                        >
                          <Icon className="h-5 w-5" />
                        </span>
                      );
                    })()}
                    <span className="min-w-0">
                      <span className="flex items-center gap-1.5">
                        <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
                          Signing in as
                        </span>
                        <Zap className="h-2.5 w-2.5 text-gold" />
                      </span>
                      <span className="block truncate text-sm font-bold text-navy">{selected.name}</span>
                    </span>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Error message */}
              <AnimatePresence>
                {error && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="overflow-hidden rounded-xl border border-coral/30 bg-coral/8 px-4 py-3 text-sm text-coral-dark"
                  >
                    {error}
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Email field */}
              <InputField icon={Mail} label="Email address">
                <input
                  id="login-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full bg-transparent text-sm text-navy placeholder:text-slate-400 focus:outline-none"
                />
              </InputField>

              {/* Password field */}
              <InputField icon={Lock} label="Password">
                <input
                  id="login-password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full bg-transparent text-sm text-navy placeholder:text-slate-400 focus:outline-none"
                />
              </InputField>

              {/* Submit button */}
              <button
                id="login-submit"
                type="submit"
                disabled={submitting}
                className="login-cta flex w-full items-center justify-center gap-2.5 px-6 py-3.5 text-sm font-bold text-white disabled:opacity-60"
              >
                {submitting ? (
                  <Loader2 className="h-4.5 w-4.5 animate-spin" />
                ) : (
                  <LogIn className="h-4.5 w-4.5" />
                )}
                {submitting ? 'Signing in…' : 'Sign in to Portal'}
              </button>

              {/* Register link */}
              <p className="text-center text-sm text-slate-500">
                New to DCI portal?{' '}
                <Link
                  to="/register"
                  className="group/link inline-flex items-center gap-1 font-semibold text-clinic-700 transition-colors hover:text-iris"
                >
                  Create an account
                  <ArrowRight className="inline h-3.5 w-3.5 transition-transform group-hover/link:translate-x-0.5" />
                </Link>
              </p>
            </form>

            {/* Security badge */}
            <div className="login-entrance login-entrance-4 login-security-badge mt-5 flex items-center justify-center gap-2 rounded-2xl bg-white/40 px-4 py-2.5 backdrop-blur-sm">
              <ShieldCheck className="h-4 w-4 text-clinic-500" />
              <span className="text-xs font-medium text-slate-400">
                Secured under the DPDP Act 2023
              </span>
              <span className="h-1 w-1 rounded-full bg-clinic-400" />
              <span className="text-xs text-slate-400">256-bit Encryption</span>
            </div>
          </div>
        </div>
      </div>

      <FlowShowcase />
    </section>
  );
}

// ── Approval flows explorer — shows each inspection type's end-to-end cycle,
// the prerequisite, the 50 vs 100-seat variants, and which demo logins to use. ──
const FLOW_PREREQ = {
  WORKFLOW_1_NEW_COLLEGE_FIRST_PG: null,
  WORKFLOW_2_INCREASE_BDS_MDS_SEATS: 'Requires an existing Permitted/Recognised college',
  WORKFLOW_3_RENEWAL_BDS_MDS: 'Requires an existing Permitted/Recognised college',
  WORKFLOW_4_RECOGNITION_BDS_MDS: 'Requires an existing Permitted college (first batch ready)',
  WORKFLOW_5_PRE_PG_INSPECTION: 'Requires an existing Permitted/Recognised college',
  WORKFLOW_6_PERIODIC_INSPECTION: 'Requires a Recognised college (5-yearly)',
  WORKFLOW_7_COMPLIANCE_VERIFICATION: 'Requires a prior inspection with deficiencies',
};
const FLOW_LOGINS = {
  WORKFLOW_1_NEW_COLLEGE_FIRST_PG: ['applicant', 'dci', 'inspector', 'observer', 'committee', 'govt'],
  WORKFLOW_2_INCREASE_BDS_MDS_SEATS: ['college', 'dci', 'inspector', 'observer', 'committee', 'govt'],
  WORKFLOW_3_RENEWAL_BDS_MDS: ['college', 'dci', 'inspector', 'observer', 'govt'],
  WORKFLOW_4_RECOGNITION_BDS_MDS: ['college', 'dci', 'inspector', 'observer', 'committee', 'university'],
  WORKFLOW_5_PRE_PG_INSPECTION: ['college', 'dci', 'inspector', 'observer', 'committee'],
  WORKFLOW_6_PERIODIC_INSPECTION: ['dci', 'inspector', 'observer', 'committee'],
  WORKFLOW_7_COMPLIANCE_VERIFICATION: ['college', 'dci', 'inspector', 'observer'],
};

function FlowShowcase() {
  const [open, setOpen] = useState(WORKFLOWS[0]?.key);
  const flow = WORKFLOWS.find((w) => w.key === open) || WORKFLOWS[0];
  return (
    <div className="relative z-10 mx-auto mt-2 max-w-6xl px-4 pb-16 sm:px-6">
      <div className="mb-5 text-center">
        <p className="eyebrow eyebrow-clinic mx-auto mb-2">End-to-end approval cycles</p>
        <h2 className="font-display text-2xl text-navy sm:text-3xl">Every flow, every role — one transparent pipeline</h2>
        <p className="mx-auto mt-1 max-w-2xl text-sm text-slate-500">Pick an inspection type to see its full cycle, its prerequisite, the 50 vs 100-seat differences, and exactly which demo logins walk it.</p>
      </div>

      {/* flow tabs */}
      <div className="mb-4 flex flex-wrap justify-center gap-2">
        {WORKFLOWS.map((w) => (
          <button key={w.key} onClick={() => setOpen(w.key)}
            className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${open === w.key ? 'border-clinic-400 bg-clinic-50 text-clinic-700' : 'border-slate-200 bg-white/70 text-slate-500 hover:bg-white'}`}>
            {w.n}. {w.short}
          </button>
        ))}
      </div>

      <div className="glass-card p-6">
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="font-display text-xl text-navy">{flow.name}</h3>
            <p className="mt-1 max-w-2xl text-sm text-slate-500">{flow.summary}</p>
          </div>
          <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-mono text-[11px] text-slate-500">{flow.clause}</span>
        </div>

        {/* prerequisite */}
        <div className={`mb-5 flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm ${FLOW_PREREQ[flow.key] ? 'bg-gold/10 text-gold-dark' : 'bg-emerald-50 text-emerald-700'}`}>
          <ShieldCheck className="h-4 w-4 flex-shrink-0" />
          {FLOW_PREREQ[flow.key] ? <span><b>Prerequisite:</b> {FLOW_PREREQ[flow.key]}.</span> : <span><b>No prerequisite</b> — this is the entry flow for a brand-new dental college.</span>}
        </div>

        {/* stage chain */}
        <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">End-to-end stages</p>
        <div className="mb-5 flex flex-wrap items-stretch gap-2">
          {flow.stages.map((st, i) => (
            <div key={i} className="flex items-center gap-2">
              <div className="w-44 rounded-xl border border-slate-200 bg-white p-3">
                <p className="text-[10px] font-bold text-clinic-600">STEP {i + 1}</p>
                <p className="mt-0.5 text-xs font-semibold leading-snug text-navy">{st.label}</p>
              </div>
              {i < flow.stages.length - 1 && <span className="text-slate-300">→</span>}
            </div>
          ))}
        </div>

        {/* seat variants */}
        <div className="mb-5 grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-clinic-100 bg-clinic-50/40 p-3">
            <p className="text-xs font-bold text-clinic-700">50-seat track</p>
            <p className="mt-1 text-xs text-slate-600">Built-up 30,000 → 50,000 sq.ft · 100 dental chairs · 100 new patients/day · proportionate faculty (Annexure-II, 50).</p>
          </div>
          <div className="rounded-xl border border-clinic-100 bg-clinic-50/40 p-3">
            <p className="text-xs font-bold text-clinic-700">100-seat track</p>
            <p className="mt-1 text-xs text-slate-600">Built-up 60,000 → 100,000 sq.ft · 200 dental chairs · 150 new patients/day · full faculty (Annexure-II, 100).</p>
          </div>
        </div>

        {/* logins for this flow */}
        <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">Logins that walk this flow (in order)</p>
        <div className="flex flex-wrap gap-2">
          {(FLOW_LOGINS[flow.key] || []).map((rk) => {
            const p = PERSONAS.find((x) => x.key === rk);
            const acct = DEMO_ACCOUNTS[rk];
            return (
              <span key={rk} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px]">
                <span className="h-2 w-2 rounded-full" style={{ background: p?.color || '#4F46E5' }} />
                <span className="font-semibold text-navy">{p?.name || rk}</span>
                {acct && <span className="font-mono text-slate-400">{acct.email}</span>}
              </span>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function InputField({ icon: Icon, label, children }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-500">
        {label}
      </span>
      <span className="login-input-wrap flex items-center gap-3 px-4 py-3">
        <Icon className="login-input-icon h-4 w-4 flex-shrink-0 text-slate-400" />
        {children}
      </span>
    </label>
  );
}
