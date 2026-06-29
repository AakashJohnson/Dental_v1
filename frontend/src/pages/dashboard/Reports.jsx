// ──────────────────────────────────────────────────────────────────
// Reports — a dedicated BI / drill-down analytics screen for oversight
// roles (admin · dci · committee · govt). Loads its OWN global data
// (applications + inspections + colleges) and offers:
//   · a filter bar (workflow · state · status) — client-side filtering;
//   · a KPI summary row;
//   · IndiaOriginMap(filtered apps);
//   · a DARB decision-mix segmented bar + a pipeline funnel;
//   · a workflow-distribution bar + a monthly trend area (recharts);
//   · a per-state table (state · total · by-outcome);
//   · ObserverRegister(inspections);
//   · an inspections table (sessionNo · college · score · verdict · anomalies);
//   · a "Print / export" button (window.print()).
//
// Everything is read DEFENSIVELY (collegeId object/string/null; sla /
// decisionOutcome / window may be absent). Never renders undefined / NaN.
// ──────────────────────────────────────────────────────────────────
import { useEffect, useMemo, useState } from 'react';
import {
  Area, AreaChart, Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import {
  BarChart3, Printer, FileText, Gavel, ScanEye, AlertTriangle, MapPin,
  Layers, Filter, TrendingUp, ShieldAlert,
} from 'lucide-react';
import { PageTitle } from './DashboardLayout.jsx';
import { Spinner, StatusBadge, EmptyState } from './ui.jsx';
import { listApplications } from '../../api/applicationApi.js';
import { listInspections } from '../../api/inspectionApi.js';
import { getColleges } from '../../api/collegeApi.js';
import { WORKFLOWS } from '../../lib/data.js';
import { DECISION_OUTCOMES } from '../../lib/regulatory.js';
import {
  buildDecisionMix, buildPipelineFunnel, collegeNameOf, stateOf, stateAbbr,
} from '../../lib/orgData.js';
import IndiaOriginMap from '../../components/dashboard/IndiaOriginMap.jsx';
import ObserverRegister from '../../components/dashboard/ObserverRegister.jsx';

const COLORS = ['#4F46E5', '#3B82F6', '#7C6FF0', '#FCD34D', '#FB7185', '#3730A3', '#10B981', '#F97316'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const asList = (d) => (Array.isArray(d) ? d : d?.items || d?.applications || d?.inspections || []);
const wfShort = (key) => WORKFLOWS.find((w) => w.key === key)?.short || key || '—';

// ── Glass chart tooltip (matches Overview) ──────────────────────────
function ChartTooltip({ active, payload, label }) {
  if (!active || !payload || !payload.length) return null;
  return (
    <div className="rounded-xl border border-clinic-100 bg-white/95 px-3 py-2 shadow-lift backdrop-blur">
      {label != null && <p className="mb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">{label}</p>}
      {payload.map((entry, i) => (
        <div key={i} className="flex items-center gap-2 text-xs">
          <span className="h-2 w-2 rounded-full" style={{ background: entry.color || entry.payload?.fill || '#4F46E5' }} />
          <span className="capitalize text-slate-600">{(entry.name || '').toString().replace('-', ' ')}</span>
          <span className="ml-auto font-mono font-bold text-navy">{entry.value}</span>
        </div>
      ))}
    </div>
  );
}

// Last-6-months bucketed application + inspection activity.
function buildMonthlyTrend(apps, inspections) {
  const now = new Date();
  const buckets = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - (5 - i), 1);
    return { key: `${d.getFullYear()}-${d.getMonth()}`, label: MONTHS[d.getMonth()], apps: 0, inspections: 0 };
  });
  const index = Object.fromEntries(buckets.map((b, i) => [b.key, i]));
  const bump = (item, field) => {
    const raw = item.createdAt || item.updatedAt || item.submittedAt || item.scheduledAt || item.window?.start;
    const d = raw ? new Date(raw) : null;
    if (!d || Number.isNaN(d.getTime())) return;
    const key = `${d.getFullYear()}-${d.getMonth()}`;
    if (key in index) buckets[index[key]][field] += 1;
  };
  apps.forEach((a) => bump(a, 'apps'));
  inspections.forEach((s) => bump(s, 'inspections'));
  return buckets;
}

// Per-state aggregation: total + per-outcome breakdown.
function buildStateTable(apps) {
  const byState = {};
  apps.forEach((a) => {
    const st = stateOf(a) || 'Unspecified';
    const row = (byState[st] ||= { state: st, total: 0, outcomes: {} });
    row.total += 1;
    if (a.decisionOutcome) row.outcomes[a.decisionOutcome] = (row.outcomes[a.decisionOutcome] || 0) + 1;
  });
  return Object.values(byState).sort((a, b) => b.total - a.total);
}

function Panel({ icon: Icon, title, subtitle, accent = '#4F46E5', children, className = '' }) {
  return (
    <section className={`dashboard-panel p-5 ${className}`}>
      <div className="mb-4 flex items-start gap-3">
        <span
          className="grid h-10 w-10 flex-shrink-0 place-items-center rounded-xl text-white"
          style={{ background: `linear-gradient(135deg, ${accent}, ${accent}bb)`, boxShadow: `0 6px 16px ${accent}40` }}
        >
          <Icon className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="font-semibold text-base text-navy">{title}</h3>
          {subtitle && <p className="text-xs text-slate-500">{subtitle}</p>}
        </div>
      </div>
      {children}
    </section>
  );
}

function Kpi({ icon: Icon, label, value, accent = '#4F46E5', note }) {
  return (
    <div className="dashboard-stat-card group relative flex items-center gap-4 overflow-hidden p-5">
      <div className="absolute inset-x-0 top-0 h-0.5 opacity-80" style={{ background: `linear-gradient(90deg, transparent, ${accent}, transparent)` }} />
      <span
        className="grid h-12 w-12 flex-shrink-0 place-items-center rounded-2xl text-white shadow-md transition-transform duration-300 group-hover:scale-110"
        style={{ background: `linear-gradient(135deg, ${accent}, ${accent}cc)`, boxShadow: `0 8px 20px ${accent}40` }}
      >
        <Icon className="h-6 w-6" />
      </span>
      <div className="min-w-0">
        <p className="font-display text-2xl leading-none text-navy">{value}</p>
        <p className="mt-1 truncate text-[11px] font-medium uppercase tracking-wider text-slate-500">{label}</p>
        {note && <p className="mt-0.5 truncate text-[11px] text-slate-400">{note}</p>}
      </div>
    </div>
  );
}

function FilterSelect({ label, value, onChange, options }) {
  return (
    <label className="block min-w-0 flex-1">
      <span className="mb-1.5 block text-[10px] font-bold uppercase tracking-wider text-slate-400">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-navy focus:border-clinic/40 focus:ring-2 focus:ring-clinic/20"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
    </label>
  );
}

export default function Reports() {
  const [loading, setLoading] = useState(true);
  const [apps, setApps] = useState([]);
  const [inspections, setInspections] = useState([]);
  const [error, setError] = useState(false);

  const [workflow, setWorkflow] = useState('all');
  const [state, setState] = useState('all');
  const [status, setStatus] = useState('all');

  useEffect(() => {
    let alive = true;
    setLoading(true);
    Promise.all([
      listApplications().then(asList).catch(() => []),
      listInspections().then(asList).catch(() => []),
      getColleges({ limit: 100 }).then(asList).catch(() => []),
    ])
      .then(([a, ins]) => {
        if (!alive) return;
        setApps(a);
        setInspections(ins);
      })
      .catch(() => { if (alive) setError(true); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, []);

  // ── Filter option sets (from the loaded data) ─────────────────────
  const workflowOptions = useMemo(() => {
    const keys = Array.from(new Set(apps.map((a) => a.workflowKey).filter(Boolean)));
    return [{ value: 'all', label: 'All workflows' }, ...keys.map((k) => ({ value: k, label: wfShort(k) }))];
  }, [apps]);
  const stateOptions = useMemo(() => {
    const states = Array.from(new Set(apps.map((a) => stateOf(a)).filter(Boolean))).sort();
    return [{ value: 'all', label: 'All states' }, ...states.map((s) => ({ value: s, label: s }))];
  }, [apps]);
  const statusOptions = useMemo(() => {
    const statuses = Array.from(new Set(apps.map((a) => a.status).filter(Boolean)));
    return [{ value: 'all', label: 'All statuses' }, ...statuses.map((s) => ({ value: s, label: s }))];
  }, [apps]);

  // ── Client-side filtering ─────────────────────────────────────────
  const filtered = useMemo(
    () => apps.filter((a) =>
      (workflow === 'all' || a.workflowKey === workflow) &&
      (state === 'all' || stateOf(a) === state) &&
      (status === 'all' || a.status === status),
    ),
    [apps, workflow, state, status],
  );

  const decisionMix = useMemo(() => buildDecisionMix(filtered), [filtered]);
  const decisionTotal = decisionMix.reduce((s, d) => s + d.count, 0);
  const funnel = useMemo(() => buildPipelineFunnel(filtered), [filtered]);
  const funnelMax = funnel.reduce((m, s) => Math.max(m, s.count), 0) || 1;
  const stateTable = useMemo(() => buildStateTable(filtered), [filtered]);
  const trend = useMemo(() => buildMonthlyTrend(filtered, inspections), [filtered, inspections]);

  const workflowBars = useMemo(() => {
    const counts = {};
    filtered.forEach((a) => { const k = a.workflowKey || 'unknown'; counts[k] = (counts[k] || 0) + 1; });
    return Object.entries(counts)
      .map(([k, v], i) => ({ name: wfShort(k), value: v, fill: COLORS[i % COLORS.length] }))
      .sort((a, b) => b.value - a.value);
  }, [filtered]);

  // The distinct outcome columns present (for the per-state table header).
  const outcomeCols = useMemo(() => {
    const set = new Set();
    filtered.forEach((a) => { if (a.decisionOutcome) set.add(a.decisionOutcome); });
    return Array.from(set);
  }, [filtered]);

  // ── KPIs ──────────────────────────────────────────────────────────
  const kpi = useMemo(() => {
    const decided = filtered.filter((a) => a.decisionOutcome).length;
    const openDef = filtered.reduce((s, a) => s + (a.deficiencies || []).filter((d) => ['Open', 'open'].includes(d.status)).length, 0);
    const scores = inspections.map((s) => s.score).filter((s) => typeof s === 'number');
    const avgScore = scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 0;
    const anomalies = inspections.reduce((s, x) => s + (x.aiAnalysis?.anomalies?.length || 0), 0);
    return {
      applications: filtered.length,
      states: new Set(filtered.map((a) => stateOf(a)).filter(Boolean)).size,
      decided,
      openDef,
      sessions: inspections.length,
      avgScore,
      anomalies,
    };
  }, [filtered, inspections]);

  if (loading) return <Spinner label="Compiling portal reports…" />;

  if (error && !apps.length && !inspections.length) {
    return (
      <div>
        <PageTitle title="Portal Reports" subtitle="Drill-down analytics across applications, inspections, decisions & geography." />
        <EmptyState icon={BarChart3} title="No report data available" hint="Application and inspection data could not be loaded. Try again shortly." />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageTitle
        title="Portal Reports"
        subtitle="Drill-down analytics across applications, inspections, decisions & geography."
        action={
          <button
            type="button"
            onClick={() => window.print()}
            className="btn-secondary"
          >
            <Printer className="h-4 w-4" /> Print / export
          </button>
        }
      />

      {/* ════ Filter bar ════ */}
      <section className="dashboard-panel p-4">
        <div className="flex flex-wrap items-end gap-3">
          <span className="mb-2 inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
            <Filter className="h-3.5 w-3.5" /> Filters
          </span>
          <FilterSelect label="Workflow" value={workflow} onChange={setWorkflow} options={workflowOptions} />
          <FilterSelect label="State" value={state} onChange={setState} options={stateOptions} />
          <FilterSelect label="Status" value={status} onChange={setStatus} options={statusOptions} />
          <span className="mb-1 inline-flex items-center gap-1.5 rounded-xl bg-clinic-50 px-3 py-2 text-xs font-semibold text-clinic-700">
            {filtered.length} of {apps.length} application{apps.length === 1 ? '' : 's'}
          </span>
        </div>
      </section>

      {/* ════ KPI summary row ════ */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi icon={FileText} label="Applications" value={kpi.applications} accent="#4F46E5" note={`${kpi.states} state${kpi.states === 1 ? '' : 's'}`} />
        <Kpi icon={Gavel} label="DARB decisions" value={kpi.decided} accent="#7C6FF0" note="outcomes recorded" />
        <Kpi icon={ScanEye} label="Avg inspection score" value={`${kpi.avgScore}%`} accent="#3B82F6" note={`${kpi.sessions} session${kpi.sessions === 1 ? '' : 's'}`} />
        <Kpi icon={AlertTriangle} label="Open deficiencies" value={kpi.openDef} accent="#FB7185" note={kpi.anomalies ? `${kpi.anomalies} AI anomalies` : 'across filtered cases'} />
      </div>

      {/* ════ Geographic origin map ════ */}
      <IndiaOriginMap applications={filtered} title="Where filtered applications originate" />

      {/* ════ Decision mix + pipeline funnel ════ */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Panel icon={Gavel} title="DARB decision mix" subtitle="Outcome composition across filtered applications" accent="#7C6FF0">
          {decisionMix.length ? (
            <>
              <div className="flex h-7 overflow-hidden rounded-full bg-slate-100 shadow-inner">
                {decisionMix.map((d) => (
                  <div
                    key={d.key}
                    title={`${d.label}: ${d.count}`}
                    style={{ width: `${decisionTotal ? (d.count / decisionTotal) * 100 : 0}%`, background: d.color }}
                  />
                ))}
              </div>
              <div className="mt-4 space-y-2">
                {decisionMix.map((d) => (
                  <div key={d.key} className="flex items-center gap-2 rounded-lg px-2 py-1 text-xs transition-colors hover:bg-slate-50">
                    <span className="h-2.5 w-2.5 flex-shrink-0 rounded-full" style={{ background: d.color }} />
                    <span className="min-w-0 flex-1 truncate text-slate-600" title={DECISION_OUTCOMES[d.key]?.desc}>{d.label}</span>
                    <span className="font-mono font-bold text-navy">{d.count}</span>
                    <span className="w-9 text-right font-mono text-[10px] text-slate-400">
                      {decisionTotal ? Math.round((d.count / decisionTotal) * 100) : 0}%
                    </span>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <p className="rounded-xl bg-slate-50 px-3 py-8 text-center text-xs text-slate-400">No DARB outcomes in this selection.</p>
          )}
        </Panel>

        <Panel icon={Layers} title="Pipeline funnel" subtitle="Stage occupancy across statutory stages" accent="#3B82F6">
          <div className="space-y-2">
            {funnel.map((s) => (
              <div key={s.key} className="flex items-center gap-3">
                <span className="w-32 flex-shrink-0 truncate text-[11px] font-medium text-slate-500" title={s.label}>{s.label}</span>
                <span className="relative h-5 flex-1 overflow-hidden rounded-lg bg-slate-100">
                  <span
                    className="absolute inset-y-0 left-0 rounded-lg transition-all duration-500"
                    style={{ width: `${Math.max(s.count ? 6 : 0, (s.count / funnelMax) * 100)}%`, background: s.hex }}
                  />
                </span>
                <span className="w-7 flex-shrink-0 text-right font-mono text-xs font-bold text-navy">{s.count}</span>
              </div>
            ))}
          </div>
        </Panel>
      </div>

      {/* ════ Workflow distribution + monthly trend ════ */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Panel icon={BarChart3} title="Workflow distribution" subtitle="Filtered applications grouped by approval workflow" accent="#4F46E5">
          {workflowBars.length ? (
            <div style={{ height: Math.max(180, workflowBars.length * 40) }} className="w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={workflowBars} layout="vertical" margin={{ top: 0, right: 16, bottom: 0, left: 8 }} barCategoryGap="24%">
                  <XAxis type="number" hide allowDecimals={false} />
                  <YAxis type="category" dataKey="name" width={120} tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: '#475569' }} />
                  <Tooltip content={<ChartTooltip />} cursor={{ fill: 'rgba(79,70,229,0.06)' }} />
                  <Bar dataKey="value" name="Applications" radius={[6, 6, 6, 6]} barSize={16} isAnimationActive animationDuration={900}>
                    {workflowBars.map((entry, i) => <Cell key={i} fill={entry.fill} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="rounded-xl bg-slate-50 px-3 py-8 text-center text-xs text-slate-400">No workflow data in this selection.</p>
          )}
        </Panel>

        <Panel icon={TrendingUp} title="Activity trend" subtitle="Applications & inspections over the last 6 months" accent="#10B981">
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trend} margin={{ top: 8, right: 8, bottom: 0, left: -18 }}>
                <defs>
                  <linearGradient id="rpt-apps" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#4F46E5" stopOpacity={0.4} />
                    <stop offset="100%" stopColor="#4F46E5" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="rpt-ins" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#10B981" stopOpacity={0.35} />
                    <stop offset="100%" stopColor="#10B981" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: '#94A3B8' }} dy={6} />
                <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: '#94A3B8' }} width={32} />
                <Tooltip content={<ChartTooltip />} cursor={{ stroke: '#CBD5E1', strokeDasharray: '4 4' }} />
                <Area type="monotone" dataKey="apps" name="Applications" stroke="#4F46E5" strokeWidth={2.5} fill="url(#rpt-apps)" isAnimationActive animationDuration={1000} dot={false} />
                <Area type="monotone" dataKey="inspections" name="Inspections" stroke="#10B981" strokeWidth={2.5} fill="url(#rpt-ins)" isAnimationActive animationDuration={1000} dot={false} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Panel>
      </div>

      {/* ════ Per-state table ════ */}
      <Panel icon={MapPin} title="State-wise breakdown" subtitle="Applications by origin state and DARB outcome" accent="#3B82F6">
        {stateTable.length ? (
          <div className="glass-table">
            <table>
              <thead>
                <tr>
                  <th>State</th>
                  <th>Total</th>
                  {outcomeCols.map((o) => (
                    <th key={o} className="hidden md:table-cell" title={DECISION_OUTCOMES[o]?.desc}>
                      <span className="inline-flex items-center gap-1">
                        <span className="h-2 w-2 rounded-full" style={{ background: DECISION_OUTCOMES[o]?.color || '#64748B' }} />
                        {DECISION_OUTCOMES[o]?.label || o}
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {stateTable.map((row) => (
                  <tr key={row.state}>
                    <td>
                      <span className="inline-flex items-center gap-2">
                        <span className="pill pill-clinic font-mono text-[10px]">{stateAbbr(row.state)}</span>
                        <span className="text-xs font-medium text-navy">{row.state}</span>
                      </span>
                    </td>
                    <td className="font-mono text-xs font-bold text-navy">{row.total}</td>
                    {outcomeCols.map((o) => (
                      <td key={o} className="hidden font-mono text-xs text-slate-600 md:table-cell">
                        {row.outcomes[o] || <span className="text-slate-300">—</span>}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="rounded-xl bg-slate-50 px-3 py-8 text-center text-xs text-slate-400">No located applications in this selection.</p>
        )}
      </Panel>

      {/* ════ Observer allocation register ════ */}
      <section className="dashboard-panel p-5">
        <ObserverRegister inspections={inspections} title="Virtual observer allocations" />
      </section>

      {/* ════ Inspections table ════ */}
      <Panel icon={ScanEye} title="Inspection sessions" subtitle="AI walkthrough sessions with score, verdict & anomaly count" accent="#7C6FF0">
        {inspections.length ? (
          <div className="glass-table">
            <table>
              <thead>
                <tr>
                  <th>Session</th>
                  <th>College</th>
                  <th className="hidden sm:table-cell">Workflow</th>
                  <th>Score</th>
                  <th>Verdict</th>
                  <th>Anomalies</th>
                </tr>
              </thead>
              <tbody>
                {inspections.map((s, i) => {
                  const anomalies = s.aiAnalysis?.anomalies?.length || 0;
                  return (
                    <tr key={s._id || s.inspectionNo || i}>
                      <td className="font-mono text-xs font-semibold text-navy">{s.inspectionNo || '—'}</td>
                      <td>
                        <span className="block max-w-[14rem] truncate text-xs font-medium text-navy" title={collegeNameOf(s)}>
                          {collegeNameOf(s)}
                        </span>
                        {stateOf(s) && <span className="text-[10px] text-slate-400">{stateOf(s)}</span>}
                      </td>
                      <td className="hidden sm:table-cell">
                        <span className="pill bg-clinic-50 text-clinic-700 text-[10px]">{wfShort(s.workflowKey)}</span>
                      </td>
                      <td>
                        {typeof s.score === 'number' ? (
                          <span
                            className="pill font-mono text-[11px] font-bold"
                            style={{
                              background: s.score >= 80 ? 'rgba(16,185,129,0.12)' : s.score >= 50 ? 'rgba(245,158,11,0.12)' : 'rgba(220,38,38,0.10)',
                              color: s.score >= 80 ? '#059669' : s.score >= 50 ? '#B45309' : '#B91C1C',
                            }}
                          >
                            {s.score}%
                          </span>
                        ) : <span className="text-xs text-slate-300">—</span>}
                      </td>
                      <td>{s.verdict ? <StatusBadge status={s.verdict} /> : <span className="text-xs text-slate-300">—</span>}</td>
                      <td>
                        {anomalies > 0 ? (
                          <span className="pill bg-red-100 text-red-700 text-[10px]">
                            <ShieldAlert className="h-3 w-3" /> {anomalies}
                          </span>
                        ) : (
                          <span className="pill bg-emerald-50 text-emerald-700 text-[10px]">clean</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="rounded-xl bg-slate-50 px-3 py-8 text-center text-xs text-slate-400">No inspection sessions on record.</p>
        )}
      </Panel>
    </div>
  );
}
