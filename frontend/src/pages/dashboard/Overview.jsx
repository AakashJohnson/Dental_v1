import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity, AlertTriangle, ArrowRight, Award, Building2, CalendarClock, CheckCircle2,
  ClipboardList, Eye, FileCheck2, FileText, Gavel, Radar, ScanEye, ShieldCheck,
  Sparkles, TrendingUp, TrendingDown, Zap, MapPin,
} from 'lucide-react';
import {
  Area, AreaChart, Bar, BarChart, Cell, Pie, PieChart, PolarAngleAxis, PolarGrid,
  Radar as RadarSeries, RadarChart, RadialBar, RadialBarChart, ResponsiveContainer, Tooltip,
  XAxis, YAxis,
} from 'recharts';
import { PageTitle } from './DashboardLayout.jsx';
import { Spinner, StatusBadge } from './ui.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { roleLabel, APPLICATION_ROLES, INSPECTION_ROLES, ADMIN_ROLES } from '../../lib/roles.js';
import { getAdminDashboard } from '../../api/adminApi.js';
import { listApplications } from '../../api/applicationApi.js';
import { listInspections } from '../../api/inspectionApi.js';
import { getColleges } from '../../api/collegeApi.js';
import IndiaMap3D, { STATUS_COLOR as COLLEGE_STATUS_COLOR } from '../../components/public/IndiaMap3D.jsx';
import RoleSpotlight from '../../components/dashboard/RoleSpotlight.jsx';
import AdminDashboard from '../../components/dashboard/AdminDashboard.jsx';
import DciDashboard from '../../components/dashboard/DciDashboard.jsx';
import CollegeDashboard from '../../components/dashboard/CollegeDashboard.jsx';
import {
  CommitteeDashboard, ObserverDashboard, InspectorDashboard, AssessorDashboard,
  GovtDashboard, UniversityDashboard, ApplicantDashboard,
} from '../../components/dashboard/RoleDashboards.jsx';

const APP_STAGE_ORDER = [
  'Draft', 'Submitted', 'Under Scrutiny', 'Deficiency', 'Deficiency',
  'Inspection Scheduled', 'AI Inspection', 'AI + Observer', 'Assessor Review',
  'EC Review', 'Letter of Intent', 'Letter of Permission', 'Approved', 'Rejected',
];

const COLORS = ['#4F46E5', '#3B82F6', '#7C6FF0', '#FCD34D', '#FB7185', '#3730A3', '#C86FD6'];

function countBy(items, field) {
  return items.reduce((acc, item) => {
    const key = item[field] || 'Unknown';
    acc[key] = (acc[key] || 0) + 1;
    return acc;
  }, {});
}

function percent(value, total) {
  return total ? Math.round((value / total) * 100) : 0;
}

function average(items, field) {
  const values = items.map((item) => item[field]).filter((value) => typeof value === 'number');
  return values.length ? Math.round(values.reduce((sum, value) => sum + value, 0) / values.length) : 0;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// Last-6-months bucketed counts from a list of records (by createdAt/updatedAt).
function buildMonthlySeries(items, predicate) {
  const now = new Date();
  const buckets = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - (5 - i), 1);
    return { key: `${d.getFullYear()}-${d.getMonth()}`, label: MONTHS[d.getMonth()], value: 0 };
  });
  const index = Object.fromEntries(buckets.map((b, i) => [b.key, i]));
  items.forEach((item) => {
    if (predicate && !predicate(item)) return;
    const raw = item.createdAt || item.updatedAt || item.submittedAt || item.scheduledAt;
    const d = raw ? new Date(raw) : null;
    if (!d || Number.isNaN(d.getTime())) return;
    const key = `${d.getFullYear()}-${d.getMonth()}`;
    if (key in index) buckets[index[key]].value += 1;
  });
  return buckets;
}

function deltaPct(series) {
  if (!series || series.length < 2) return 0;
  const last = series[series.length - 1].value;
  const prev = series[series.length - 2].value;
  if (!prev) return last ? 100 : 0;
  return Math.round(((last - prev) / prev) * 100);
}

// Premium glass tooltip shared by every chart.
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

export default function Overview() {
  const { user } = useAuth();
  const role = user?.role;
  const [loading, setLoading] = useState(true);
  const [state, setState] = useState({});

  useEffect(() => {
    let cancelled = false;
    const tasks = [
      getColleges({ limit: 100 }).then((data) => ({ colleges: data?.items || data || [] })).catch(() => ({ colleges: [] })),
    ];
    if (ADMIN_ROLES.includes(role)) tasks.push(getAdminDashboard().then((data) => ({ admin: data })).catch(() => ({})));
    if (APPLICATION_ROLES.includes(role)) tasks.push(listApplications().then((data) => ({ applications: data || [] })).catch(() => ({ applications: [] })));
    // Inspections power not only the inspection-staff dashboards but also the
    // college / applicant walkthrough widgets, so load them for those too (the
    // demo + real backend already scope them to the caller).
    if (INSPECTION_ROLES.includes(role) || ['college', 'applicant'].includes(role)) tasks.push(listInspections().then((data) => ({ inspections: data || [] })).catch(() => ({ inspections: [] })));
    Promise.all(tasks).then((parts) => {
      if (!cancelled) {
        setState(Object.assign({}, ...parts));
        setLoading(false);
      }
    });
    return () => { cancelled = true; };
  }, [role]);

  if (loading) return <Spinner label="Preparing analytics..." />;

  const apps = state.applications || [];
  const inspections = state.inspections || [];
  const colleges = state.colleges || [];
  // Hero-only derivations (the role-specific body computes its own values).
  const inspectionStatus = countBy(inspections, 'status');
  const appStatus = countBy(apps, 'status');
  const approved = appStatus.Approved || 0;
  const pending = apps.filter((app) => !['Draft', 'Approved', 'Rejected'].includes(app.status)).length;
  const actions = getRoleActions(role, apps, inspections);

  // Props shared by every role-specific dashboard rendered below the hero.
  const dashProps = { user, applications: apps, inspections, colleges, admin: state.admin };

  return (
    <div>
      <PageTitle title={`${roleLabel(role)} analytics`} subtitle="Live operational view of approvals, inspections, decisions, and pending work." />

      <section className="hero-shine relative mb-6 overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-navy via-clinic-900 to-azure-dark p-6 text-white shadow-glass-lg ring-1 ring-clinic-500/10">
        {/* Hero depth — static, restrained */}
        <div className="pointer-events-none absolute -left-20 -top-20 h-72 w-72 rounded-full bg-clinic/15 blur-[80px]" />
        <div className="pointer-events-none absolute -bottom-16 -right-16 h-56 w-56 rounded-full bg-azure/15 blur-[70px]" />
        <img
          src="/images/dental-hospital.webp"
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 hidden h-full w-3/5 object-cover opacity-55 [mask-image:linear-gradient(to_right,transparent,#000_70%)] lg:block"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-navy via-clinic-900/55 to-transparent" />
        <div className="dot-grid absolute inset-0 opacity-[0.10]" />
        <div className="relative z-10 grid gap-6 lg:grid-cols-[1.5fr_1fr] lg:items-center">
          <div>
            <span className="eyebrow-light mb-3">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-500 opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-red-500 shadow-[0_0_6px_rgba(239,68,68,0.9)]" />
              </span>
              <Activity className="h-3.5 w-3.5" /> Live operations
              <Zap className="h-3 w-3 text-gold ml-1" />
            </span>
            <h2 className="max-w-2xl font-display text-3xl leading-tight">
              <span className="inline-block" style={{
                background: 'linear-gradient(100deg, #A5B4FC, #60A5FA 35%, #A99BF7 62%, #E0A9E8 82%, #A5B4FC)',
                backgroundSize: '220% auto',
                backgroundClip: 'text',
                WebkitBackgroundClip: 'text',
                color: 'transparent',
                animation: 'gradient-pan 7s linear infinite'
              }}>
                {user?.name}'s
              </span>{' '}
              approval pipeline is ready for review.
            </h2>
            <p className="mt-2 max-w-xl text-sm text-white/70">{roleInsight(role, actions.length)}</p>
            <div className="mt-5 flex flex-wrap gap-2">
              {APPLICATION_ROLES.includes(role) && <HeroLink to="/dashboard/applications" label="View applications" icon={FileText} />}
              {INSPECTION_ROLES.includes(role) && <HeroLink to="/dashboard/inspections" label="View inspections" icon={ScanEye} />}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <HeroStat label="Pending actions" value={actions.length} icon={ClipboardList} accent="#FB7185" />
            <HeroStat label="Active applications" value={pending} icon={FileText} accent="#4F46E5" />
            <HeroStat label="Scheduled visits" value={inspectionStatus.Scheduled || 0} icon={CalendarClock} accent="#3B82F6" />
            <HeroStat label="Approved" value={approved} icon={CheckCircle2} accent="#10B981" />
          </div>
        </div>
      </section>

      {/* Persona mission strip — role-scoped snapshot from already-loaded data */}
      <RoleSpotlight user={user} applications={apps} inspections={inspections} />

      {/* Role dispatch — each role gets its own purpose-built command centre
          below the hero. Unknown roles fall back to the generic analytics. */}
      <RoleBody role={role} dashProps={dashProps} />
    </div>
  );
}

// Picks the role-specific dashboard for the body. Every dashboard renders
// straight from its stat row (no greeting) — the hero above owns the greeting.
function RoleBody({ role, dashProps }) {
  switch (role) {
    case 'admin': return <AdminDashboard {...dashProps} />;
    case 'dci': return <DciDashboard {...dashProps} />;
    case 'committee': return <CommitteeDashboard {...dashProps} />;
    case 'observer': return <ObserverDashboard {...dashProps} />;
    case 'inspector': return <InspectorDashboard {...dashProps} />;
    case 'assessor': return <AssessorDashboard {...dashProps} />;
    case 'govt': return <GovtDashboard {...dashProps} />;
    case 'university': return <UniversityDashboard {...dashProps} />;
    case 'college': return <CollegeDashboard {...dashProps} />;
    case 'applicant': return <ApplicantDashboard {...dashProps} />;
    default: return <GenericDashboard {...dashProps} />;
  }
}

// Fallback analytics body (the original generic KPI grid + charts). Preserved
// verbatim so no insight is lost for roles without a bespoke dashboard.
function GenericDashboard({ user, applications = [], inspections = [], colleges = [], admin }) {
  const role = user?.role;
  const apps = applications;
  const appStatus = countBy(apps, 'status');
  const inspectionStatus = countBy(inspections, 'status');
  const workflowCounts = countBy(apps, 'workflowKey');
  const activityTrend = buildActivityTrend(apps, inspections);
  const approved = appStatus.Approved || 0;
  const pending = apps.filter((app) => !['Draft', 'Approved', 'Rejected'].includes(app.status)).length;
  const openDeficiencies = apps.reduce((sum, app) => sum + (app.deficiencies?.filter((item) => item.status === 'Open').length || 0), 0);
  const completedInspections = inspections.filter((item) => ['Completed', 'Submitted', 'Reviewed', 'Accepted'].includes(item.status));
  const avgScore = average(completedInspections, 'score');
  const actions = getRoleActions(role, apps, inspections);

  const series = {
    apps: buildMonthlySeries(apps),
    approved: buildMonthlySeries(apps, (a) => a.status === 'Approved'),
    deficiency: buildMonthlySeries(apps, (a) => a.deficiencies?.some((d) => d.status === 'Open')),
    inspection: buildMonthlySeries(completedInspections),
    scheduled: buildMonthlySeries(inspections, (x) => ['Scheduled', 'AwaitingWalkthrough', 'Started'].includes(x.status)),
    submitted: buildMonthlySeries(apps, (a) => a.status === 'Submitted'),
  };

  const { metrics, ops } = roleDashboard(role, {
    S: appStatus, I: inspectionStatus, workflowCounts, apps, inspections, colleges, admin,
    approved, pending, openDeficiencies, completedInspections, avgScore, series,
  });

  return (
    <>
      <div className="mb-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map((metric, index) => <MetricCard key={metric.label} {...metric} index={index} />)}
      </div>

      {/* Role-specific operational breakdown */}
      {ops?.length > 0 && (
        <div className="dashboard-panel mb-6 p-4">
          <p className="mb-3 px-1 text-[11px] font-bold uppercase tracking-[0.18em] text-slate-400">{roleLabel(role)} · operational breakdown</p>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
            {ops.map((o) => (
              <div key={o.label} className="rounded-xl border border-slate-100 bg-slate-50/60 px-3 py-2.5 transition hover:border-clinic-200 hover:bg-clinic-50/40">
                <p className="font-display text-xl text-navy">{o.value}</p>
                <p className="mt-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">{o.label}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* National college & hospital network — 3D map (oversight authorities only) */}
      {['admin', 'dci', 'committee', 'govt'].includes(role) && (
        <div className="dashboard-panel mb-6 overflow-hidden p-0">
          <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 px-5 py-4">
            <span className="grid h-10 w-10 flex-shrink-0 place-items-center rounded-xl text-white" style={{ background: 'linear-gradient(135deg,#1E1B4B,#3B82F6)' }}>
              <MapPin className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <h3 className="font-semibold text-navy">Across Bharat — College &amp; Hospital Network</h3>
              <p className="text-xs text-slate-500">{colleges.length} dental colleges & attached hospitals · drag to rotate, hover a node for details</p>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
              {Object.entries(COLLEGE_STATUS_COLOR).map(([k, v]) => (
                <span key={k} className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full" style={{ background: v }} />{k}</span>
              ))}
            </div>
          </div>
          <div className="bg-gradient-to-br from-[#0A0A1F] via-[#11122B] to-[#0E1330]">
            <IndiaMap3D colleges={colleges} height={460} />
          </div>
        </div>
      )}

      <div className="mb-6 grid gap-6 xl:grid-cols-[1.35fr_0.85fr]">
        <AnalyticsCard title="Application pipeline" subtitle="Current distribution across statutory stages" icon={TrendingUp}>
          <Pipeline statuses={appStatus} total={apps.length} />
        </AnalyticsCard>
        <AnalyticsCard title="Action queue" subtitle={`${actions.length} items matched to your role`} icon={Radar} link="/dashboard/applications">
          <ActionQueue actions={actions} />
        </AnalyticsCard>
      </div>

      <div className="mb-6 grid gap-6 lg:grid-cols-2">
        <AnalyticsCard title="Portfolio health" subtitle="Visual status composition of applications" icon={FileCheck2}>
          <DonutChart data={appStatus} total={apps.length} />
        </AnalyticsCard>
        <AnalyticsCard title="Operational trend" subtitle="Recent applications and inspection activity" icon={Activity}>
          <TrendChart data={activityTrend} />
        </AnalyticsCard>
      </div>

      <div className="mb-6 grid gap-6 lg:grid-cols-2">
        <AnalyticsCard title="Status breakdown" subtitle="Detailed application portfolio composition" icon={FileCheck2}>
          <Distribution data={appStatus} total={apps.length} />
        </AnalyticsCard>
        <AnalyticsCard title="Workflow mix" subtitle="Applications grouped by approval workflow" icon={Sparkles}>
          <WorkflowPolarChart data={workflowCounts} total={apps.length} />
        </AnalyticsCard>
      </div>

      {INSPECTION_ROLES.includes(role) && (
        <div className="mb-6 grid gap-6 lg:grid-cols-[0.8fr_1.2fr]">
          <AnalyticsCard title="Inspection performance" subtitle="AI-assisted field verification outcomes" icon={ScanEye} link="/dashboard/inspections">
            <div className="flex items-center gap-6">
              <ProgressRing value={avgScore} label="Average score" />
              <div className="min-w-0 flex-1 space-y-3">
                <MiniStat label="Scheduled" value={inspectionStatus.Scheduled || 0} color="#3B82F6" />
                <MiniStat label="In progress" value={(inspectionStatus.Started || 0) + (inspectionStatus.Paused || 0)} color="#FCD34D" />
                <MiniStat label="Accepted" value={inspectionStatus.Accepted || 0} color="#4F46E5" />
              </div>
            </div>
          </AnalyticsCard>
          <AnalyticsCard title="Recent inspections" subtitle="Latest field and AI inspection sessions" icon={CalendarClock} link="/dashboard/inspections">
            <RecentInspections items={inspections.slice(0, 5)} />
          </AnalyticsCard>
        </div>
      )}

      <AnalyticsCard title="Recent applications" subtitle="Latest movement in the approval queue" icon={FileText} link="/dashboard/applications">
        <RecentApplications items={apps.slice(0, 6)} />
      </AnalyticsCard>
    </>
  );
}

function MetricCard({ label, value, note, icon: Icon, accent, index, spark, delta = 0, invert = false }) {
  const gid = `spark-${index}`;
  const positive = invert ? delta <= 0 : delta >= 0;
  const DeltaIcon = delta === 0 ? Activity : delta > 0 ? TrendingUp : TrendingDown;
  return (
    <div className="dashboard-stat-card analytics-rise group relative overflow-hidden p-5" style={{ animationDelay: `${index * 90}ms`, borderLeft: `3px solid transparent` }}
      onMouseEnter={(e) => { e.currentTarget.style.borderLeftColor = accent; }}
      onMouseLeave={(e) => { e.currentTarget.style.borderLeftColor = 'transparent'; }}>
      <div className="absolute -right-8 -top-8 h-24 w-24 rounded-full opacity-[0.10] blur-2xl transition-opacity duration-500 group-hover:opacity-25" style={{ background: accent }} />
      <div className="relative flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">{label}</p>
          <p className="mt-1 font-display text-3xl leading-none text-navy">{value}</p>
        </div>
        <span
          className="grid h-10 w-10 flex-shrink-0 place-items-center rounded-xl text-white transition-transform duration-200 group-hover:scale-105"
          style={{ background: `linear-gradient(135deg, ${accent}, ${accent}bb)`, boxShadow: `0 6px 16px ${accent}40` }}
        >
          <Icon className="h-[18px] w-[18px]" />
        </span>
      </div>
      <div className="relative mt-2 flex items-center gap-2">
        <span
          className="inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-bold"
          style={{ background: positive ? 'rgba(16,185,129,0.12)' : 'rgba(251,113,133,0.12)', color: positive ? '#4338CA' : '#E11D48' }}
        >
          <DeltaIcon className="h-3 w-3" />{delta > 0 ? '+' : ''}{delta}%
        </span>
        <p className="truncate text-[11px] text-slate-500">{note}</p>
      </div>
      {/* Sparkline */}
      <div className="relative -mx-1 mt-1 h-9">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={spark || []} margin={{ top: 4, right: 4, bottom: 0, left: 4 }}>
            <defs>
              <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={accent} stopOpacity={0.35} />
                <stop offset="100%" stopColor={accent} stopOpacity={0} />
              </linearGradient>
            </defs>
            <Area type="monotone" dataKey="value" stroke={accent} strokeWidth={2} fill={`url(#${gid})`} isAnimationActive dot={false} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

function AnalyticsCard({ title, subtitle, icon: Icon, link, children }) {
  return (
    <RevealOnScroll className="dashboard-panel group p-5">
      <div className="mb-5 flex items-start gap-3">
        <span
          className="grid h-10 w-10 flex-shrink-0 place-items-center rounded-xl text-white transition-transform duration-300 group-hover:scale-105"
          style={{ background: 'linear-gradient(135deg, var(--role-accent, #4F46E5), #3B82F6)', boxShadow: '0 8px 22px color-mix(in srgb, var(--role-accent) 45%, transparent), inset 0 1px 0 rgba(255,255,255,0.25)' }}
        >
          <Icon className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="font-semibold text-base text-navy">{title}</h3>
          <p className="text-xs text-slate-500">{subtitle}</p>
        </div>
        {link && (
          <Link to={link} className="ml-auto flex-shrink-0 inline-flex items-center gap-1 rounded-lg bg-clinic-50 px-2.5 py-1 text-xs font-semibold text-clinic-700 transition hover:bg-clinic-100 hover:text-clinic-800">
            View all <ArrowRight className="h-3 w-3" />
          </Link>
        )}
      </div>
      {children}
    </RevealOnScroll>
  );
}

function RevealOnScroll({ className, children }) {
  const ref = useRef(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node) return undefined;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { root: node.closest('.dashboard-scroll'), threshold: 0.2, rootMargin: '0px 0px -8% 0px' }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return <section ref={ref} className={`${className} chart-reveal ${visible ? 'is-visible' : ''}`}>{children}</section>;
}

function Pipeline({ statuses, total }) {
  const visible = APP_STAGE_ORDER.filter((status) => statuses[status]);
  if (!visible.length) return <EmptyAnalytics text="No pipeline data available." />;
  return (
    <div className="space-y-4">
      <div className="flex h-6 overflow-hidden rounded-full bg-slate-100 shadow-inner">
        {visible.map((status, index) => (
          <div
            className="analytics-pipeline-segment"
            key={status}
            title={`${status}: ${statuses[status]}`}
            style={{ width: `${percent(statuses[status], total)}%`, background: COLORS[index % COLORS.length], animationDelay: `${index * 110}ms` }}
          />
        ))}
      </div>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {visible.map((status, index) => (
          <div key={status} className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2 transition-colors hover:bg-slate-100">
            <span className="h-2.5 w-2.5 flex-shrink-0 rounded-full" style={{ background: COLORS[index % COLORS.length] }} />
            <span className="min-w-0 flex-1 truncate text-xs font-medium text-slate-600">{status}</span>
            <span className="font-mono text-xs font-bold text-navy">{statuses[status]}</span>
            <span className="text-[10px] text-slate-400">{percent(statuses[status], total)}%</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function Distribution({ data, total }) {
  const rows = Object.entries(data).sort((a, b) => b[1] - a[1]).slice(0, 7);
  if (!rows.length) return <EmptyAnalytics text="No application status data." />;
  return <HorizontalBars data={Object.fromEntries(rows)} total={total} showBadge />;
}

function HorizontalBars({ data }) {
  const rows = Object.entries(data).sort((a, b) => b[1] - a[1]).slice(0, 7);
  if (!rows.length) return <EmptyAnalytics text="No analytical data available." />;
  const chartData = rows.map(([name, value], i) => ({ name: name.replace('-', ' '), value, fill: COLORS[i % COLORS.length] }));
  return (
    <div style={{ height: Math.max(180, chartData.length * 38) }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={chartData} layout="vertical" margin={{ top: 0, right: 16, bottom: 0, left: 8 }} barCategoryGap="22%">
          <XAxis type="number" hide />
          <YAxis type="category" dataKey="name" width={118} tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: '#475569' }} />
          <Tooltip content={<ChartTooltip />} cursor={{ fill: 'rgba(79, 70, 229,0.06)' }} />
          <Bar dataKey="value" name="Cases" radius={[6, 6, 6, 6]} isAnimationActive animationDuration={1000} barSize={16}>
            {chartData.map((entry, i) => <Cell key={i} fill={entry.fill} />)}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

function DonutChart({ data, total }) {
  const rows = Object.entries(data).sort((a, b) => b[1] - a[1]).slice(0, 6);
  if (!rows.length || !total) return <EmptyAnalytics text="No application status data." />;
  const chartData = rows.map(([name, value], i) => ({ name, value, fill: COLORS[i % COLORS.length] }));
  return (
    <div className="grid items-center gap-4 sm:grid-cols-[180px_1fr]">
      <div className="relative mx-auto h-44 w-44">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Tooltip content={<ChartTooltip />} />
            <Pie
              data={chartData} dataKey="value" nameKey="name"
              innerRadius={52} outerRadius={78} paddingAngle={2.5} cornerRadius={5}
              stroke="none" startAngle={90} endAngle={-270}
              isAnimationActive animationDuration={950}
            >
              {chartData.map((entry, i) => <Cell key={i} fill={entry.fill} />)}
            </Pie>
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
          <div><p className="font-display text-3xl text-navy">{total}</p><p className="text-[9px] font-bold uppercase tracking-wider text-slate-400">Total cases</p></div>
        </div>
      </div>
      <div className="space-y-2">
        {rows.map(([label, value], index) => (
          <div key={label} className="flex items-center gap-2 rounded-lg px-2 py-1 text-xs transition-colors hover:bg-slate-50">
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: COLORS[index % COLORS.length] }} />
            <span className="min-w-0 flex-1 truncate text-slate-600">{label}</span>
            <span className="font-mono font-bold text-navy">{value}</span>
            <span className="w-9 text-right font-mono text-[10px] text-slate-400">{percent(value, total)}%</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function WorkflowPolarChart({ data, total }) {
  const rows = Object.entries(data).sort((a, b) => b[1] - a[1]).slice(0, 6);
  if (!rows.length || !total) return <EmptyAnalytics text="No workflow data available." />;
  const chartData = rows.map(([key, value]) => ({ subject: key.replace('-', ' '), value }));
  return (
    <div className="grid items-center gap-4 sm:grid-cols-[200px_1fr]">
      <div className="mx-auto h-48 w-48">
        <ResponsiveContainer width="100%" height="100%">
          <RadarChart data={chartData} outerRadius="78%">
            <defs>
              <linearGradient id="radarFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#4F46E5" stopOpacity={0.55} />
                <stop offset="100%" stopColor="#7C6FF0" stopOpacity={0.25} />
              </linearGradient>
            </defs>
            <PolarGrid stroke="#E2E8F0" />
            <PolarAngleAxis dataKey="subject" tick={{ fontSize: 9, fill: '#64748B', textTransform: 'capitalize' }} />
            <Tooltip content={<ChartTooltip />} />
            <RadarSeries name="Applications" dataKey="value" stroke="#4338CA" strokeWidth={2} fill="url(#radarFill)" isAnimationActive animationDuration={950} />
          </RadarChart>
        </ResponsiveContainer>
      </div>
      <div className="space-y-2">
        {rows.map(([label, value], index) => (
          <div key={label} className="flex items-center gap-2 rounded-lg px-2 py-1 text-xs transition-colors hover:bg-slate-50">
            <span className="h-2.5 w-2.5 rotate-45 rounded-sm" style={{ background: COLORS[index % COLORS.length] }} />
            <span className="min-w-0 flex-1 truncate capitalize text-slate-600">{label.replace('-', ' ')}</span>
            <span className="font-mono font-bold text-navy">{value}</span>
            <span className="w-9 text-right font-mono text-[10px] text-slate-400">{percent(value, total)}%</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function TrendChart({ data }) {
  return (
    <div className="h-56 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -18 }}>
          <defs>
            <linearGradient id="trendArea" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#4F46E5" stopOpacity={0.4} />
              <stop offset="100%" stopColor="#4F46E5" stopOpacity={0} />
            </linearGradient>
            <linearGradient id="trendStroke" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#4F46E5" />
              <stop offset="55%" stopColor="#3B82F6" />
              <stop offset="100%" stopColor="#7C6FF0" />
            </linearGradient>
          </defs>
          <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: '#94A3B8' }} dy={6} />
          <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: '#94A3B8' }} width={32} />
          <Tooltip content={<ChartTooltip />} cursor={{ stroke: '#CBD5E1', strokeDasharray: '4 4' }} />
          <Area
            type="monotone" dataKey="value" name="Activity"
            stroke="url(#trendStroke)" strokeWidth={3} fill="url(#trendArea)"
            dot={{ r: 3, strokeWidth: 2, stroke: '#fff', fill: '#3B82F6' }}
            activeDot={{ r: 5, strokeWidth: 2, stroke: '#fff' }}
            isAnimationActive animationDuration={1100}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

function ActionQueue({ actions }) {
  if (!actions.length) return <EmptyAnalytics text="No pending actions for your role." />;
  return (
    <div className="space-y-2">
      {actions.slice(0, 7).map((action, i) => (
        <Link
          key={`${action.applicationNo}-${action.label}`}
          to={action.to}
          className="group flex items-center gap-3 rounded-xl border border-slate-100 bg-white px-3 py-2.5 transition-all hover:border-clinic-200 hover:bg-clinic-50/40 hover:shadow-lift"
          style={{ animationDelay: `${i * 60}ms` }}
        >
          <span
            className="grid h-8 w-8 flex-shrink-0 place-items-center rounded-lg text-white transition-transform duration-200 group-hover:scale-110"
            style={{ background: 'linear-gradient(135deg, #4F46E5, #3B82F6)', boxShadow: '0 4px 12px rgba(79, 70, 229,0.28)' }}
          >
            <action.icon className="h-4 w-4" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-navy">{action.label}</p>
            <p className="truncate font-mono text-[10px] text-slate-400">{action.applicationNo}</p>
          </div>
          <ArrowRight className="h-3.5 w-3.5 text-slate-300 transition-all duration-200 group-hover:translate-x-1 group-hover:text-clinic-500" />
        </Link>
      ))}
    </div>
  );
}

function RecentApplications({ items }) {
  if (!items.length) return <EmptyAnalytics text="No applications available." />;
  return (
    <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
      {items.map((item) => (
        <Link
          key={item._id}
          to="/dashboard/applications"
          className="group relative overflow-hidden rounded-2xl border border-slate-100 bg-white/70 p-3 transition-all hover:border-clinic-200 hover:shadow-lift hover:-translate-y-0.5"
        >
          <div className="absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-transparent via-clinic-400 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-xs font-semibold text-navy">{item.applicationNo}</span>
            <StatusBadge status={item.status} />
          </div>
          <p className="mt-2 truncate text-xs capitalize text-slate-500">{item.workflowKey?.replace('-', ' ')} · {item.purpose || 'Application'}</p>
        </Link>
      ))}
    </div>
  );
}

function RecentInspections({ items }) {
  if (!items.length) return <EmptyAnalytics text="No inspections available." />;
  return (
    <div className="space-y-2">
      {items.map((item) => (
        <div key={item._id} className="group flex items-center gap-3 rounded-xl bg-slate-50 px-3 py-2.5 transition-colors hover:bg-clinic-50/50">
          <span className="grid h-7 w-7 flex-shrink-0 place-items-center rounded-lg text-white" style={{ background: 'linear-gradient(135deg, #4F46E5, #3B82F6)', boxShadow: '0 3px 8px rgba(79, 70, 229,0.25)' }}>
            <ScanEye className="h-3.5 w-3.5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-mono text-xs font-semibold text-navy">{item.inspectionNo}</p>
            <p className="truncate text-[10px] capitalize text-slate-400">{item.workflowKey?.replace('-', ' ')}</p>
          </div>
          {typeof item.score === 'number' && (
            <span className="rounded-lg bg-clinic-50 px-2 py-0.5 text-xs font-bold text-clinic-700">{item.score}%</span>
          )}
          <StatusBadge status={item.status} />
        </div>
      ))}
    </div>
  );
}

function ProgressRing({ value, label }) {
  const v = Math.max(0, Math.min(100, value));
  const color = v >= 80 ? '#10B981' : v >= 50 ? '#FCD34D' : '#FB7185';
  const data = [{ name: label, value: v, fill: color }];
  return (
    <div className="relative h-36 w-36 flex-shrink-0">
      <ResponsiveContainer width="100%" height="100%">
        <RadialBarChart innerRadius="72%" outerRadius="100%" data={data} startAngle={90} endAngle={-270} barSize={11}>
          <defs>
            <linearGradient id="gaugeFill" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor={color} />
              <stop offset="100%" stopColor="#3B82F6" />
            </linearGradient>
          </defs>
          <PolarAngleAxis type="number" domain={[0, 100]} tick={false} />
          <RadialBar background={{ fill: '#EEF3F7' }} dataKey="value" cornerRadius={20} fill="url(#gaugeFill)" isAnimationActive animationDuration={1100} />
        </RadialBarChart>
      </ResponsiveContainer>
      <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
        <div><p className="font-display text-2xl text-navy">{value}%</p><p className="text-[9px] uppercase tracking-wider text-slate-400">{label}</p></div>
      </div>
    </div>
  );
}

function MiniStat({ label, value, color }) {
  return <div className="flex items-center gap-2"><span className="h-2 w-2 rounded-full" style={{ background: color }} /><span className="flex-1 text-xs text-slate-500">{label}</span><span className="font-mono text-sm font-bold text-navy">{value}</span></div>;
}

function HeroStat({ label, value, icon: Icon, accent = '#4F46E5' }) {
  return (
    <div className="group relative overflow-hidden rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur transition-all duration-300 hover:bg-white/[0.17] hover:border-white/25 hover:-translate-y-0.5">
      {/* Accent top glow */}
      <div className="absolute inset-x-0 top-0 h-[1.5px] opacity-0 transition-opacity duration-300 group-hover:opacity-80" style={{ background: `linear-gradient(90deg, transparent, ${accent}, transparent)`, boxShadow: `0 0 12px ${accent}` }} />
      {Icon && (
        <span className="absolute right-3 top-3 grid h-8 w-8 place-items-center rounded-lg border border-white/10 bg-white/10 text-white/75 transition-all duration-300 group-hover:scale-110 group-hover:bg-white/20 group-hover:text-white"
          style={{ boxShadow: `0 0 0 0 transparent`, transition: 'all 0.3s' }}
        >
          <Icon className="h-4 w-4" />
        </span>
      )}
      <p className="pr-10 font-display text-3xl font-bold" style={{ textShadow: `0 0 20px ${accent}30` }}>{value}</p>
      <p className="mt-1 pr-10 text-[10px] font-semibold uppercase tracking-wider text-white/55">{label}</p>
    </div>
  );
}

function HeroLink({ to, label, icon: Icon }) {
  return (
    <Link
      to={to}
      className="group inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2 text-xs font-semibold text-white backdrop-blur-sm transition-all hover:bg-white/20 hover:border-white/35 hover:-translate-y-0.5 hover:shadow-[0_8px_20px_rgba(0,0,0,0.2),0_0_15px_rgba(79, 70, 229,0.15)]"
    >
      <Icon className="h-4 w-4 transition-transform duration-300 group-hover:scale-110 group-hover:rotate-[-6deg]" />
      {label}
      <ArrowRight className="h-3 w-3 transition-transform duration-200 group-hover:translate-x-0.5" />
    </Link>
  );
}

function EmptyAnalytics({ text }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50/60 px-4 py-8 text-center text-xs text-slate-500">
      <Sparkles className="h-5 w-5 mx-auto mb-2 text-slate-300" />
      {text}
    </div>
  );
}

// Role-differentiated KPI + operational-breakdown builder. Each role sees stats
// tailored to its function instead of the same raw application list.
function roleDashboard(role, ctx) {
  const { S, I, workflowCounts, apps, colleges, admin, approved, pending, openDeficiencies, completedInspections, avgScore, series } = ctx;
  const n = (o, k) => (o && o[k]) || 0;
  const recommended = apps.filter((a) => a.decision?.recommendation === 'Recommended').length;
  const inspDone = n(I, 'AIAnalysed') + n(I, 'Completed') + n(I, 'Submitted') + n(I, 'Reviewed') + n(I, 'Accepted');
  const inspReview = n(I, 'AIAnalysed') + n(I, 'WalkthroughDone') + n(I, 'Completed') + n(I, 'Submitted');
  const TEAL = '#4F46E5', AZ = '#3B82F6', DEEP = '#3730A3', CORAL = '#FB7185';
  const m = (label, value, note, icon, accent, spark, extra = {}) => ({ label, value, note, icon, accent, spark, delta: deltaPct(spark || []), ...extra });
  const pillsApps = () => [
    { label: 'Draft', value: n(S, 'Draft') }, { label: 'Submitted', value: n(S, 'Submitted') },
    { label: 'Under Scrutiny', value: n(S, 'Under Scrutiny') }, { label: 'Inspection', value: n(S, 'Inspection Scheduled') + n(S, 'AI + Observer') },
    { label: 'LoI / Permit', value: n(S, 'Letter of Intent') + n(S, 'Letter of Permission') }, { label: 'Approved', value: n(S, 'Approved') },
  ];
  const pillsInsp = () => [
    { label: 'Scheduled', value: n(I, 'Scheduled') }, { label: 'Awaiting walk', value: n(I, 'AwaitingWalkthrough') },
    { label: 'Recording', value: n(I, 'Started') + n(I, 'WalkthroughDone') }, { label: 'AI analysed', value: n(I, 'AIAnalysed') },
    { label: 'Accepted', value: n(I, 'Accepted') }, { label: 'Rejected', value: n(I, 'Rejected') },
  ];

  switch (role) {
    case 'dci': return { metrics: [
      m('To scrutinize', n(S, 'Submitted'), 'awaiting first review', Radar, TEAL, series.submitted),
      m('Under scrutiny', n(S, 'Under Scrutiny'), 'in progress', Eye, AZ, series.apps),
      m('Deficiencies', n(S, 'Deficiency'), 'memos open', AlertTriangle, CORAL, series.deficiency, { invert: true }),
      m('Docs pending', admin?.pendingDocs ?? n(S, 'Deficiency'), 'verification queue', FileCheck2, DEEP, series.submitted),
    ], ops: pillsApps() };
    case 'committee': return { metrics: [
      m('EC review queue', n(S, 'EC Review'), 'awaiting recommendation', Gavel, TEAL, series.apps),
      m('Recommended', recommended, 'by committee', CheckCircle2, DEEP, series.approved),
      m('Rejected', n(S, 'Rejected'), 'declined', AlertTriangle, CORAL, series.deficiency, { invert: true }),
      m('Decisions logged', recommended + n(S, 'Rejected'), 'this cycle', ClipboardList, AZ, series.approved),
    ], ops: [{ label: 'EC Review', value: n(S, 'EC Review') }, { label: 'Recommended', value: recommended }, { label: 'Letter of Intent', value: n(S, 'Letter of Intent') }, { label: 'Permission', value: n(S, 'Letter of Permission') }, { label: 'Approved', value: n(S, 'Approved') }, { label: 'Rejected', value: n(S, 'Rejected') }] };
    case 'govt': return { metrics: [
      m('Awaiting LoI', n(S, 'EC Review'), 'recommended apps', ShieldCheck, TEAL, series.apps),
      m('LoI issued', n(S, 'Letter of Intent'), 'guarantee pending', Award, AZ, series.approved),
      m('Permissions', n(S, 'Letter of Permission'), 'granted', CheckCircle2, DEEP, series.approved),
      m('Approved', n(S, 'Approved'), 'final orders', FileCheck2, TEAL, series.approved),
    ], ops: [{ label: 'EC Review', value: n(S, 'EC Review') }, { label: 'Letter of Intent', value: n(S, 'Letter of Intent') }, { label: 'Permission', value: n(S, 'Letter of Permission') }, { label: 'Approved', value: n(S, 'Approved') }, { label: 'Renewals', value: n(workflowCounts, 'WORKFLOW_3_RENEWAL_BDS_MDS') }, { label: 'New colleges', value: n(workflowCounts, 'WORKFLOW_1_NEW_COLLEGE_FIRST_PG') }] };
    case 'university': return { metrics: [
      m('Affiliation review', n(S, 'Under Scrutiny'), 'to verify', FileCheck2, TEAL, series.apps),
      m('Recognition cases', n(workflowCounts, 'WORKFLOW_4_RECOGNITION_BDS_MDS'), 'in pipeline', Award, AZ, series.apps),
      m('Compliance', n(S, 'Deficiency'), 'to re-check', ClipboardList, DEEP, series.submitted),
      m('Recognised', n(S, 'Approved'), 'granted', CheckCircle2, TEAL, series.approved),
    ], ops: pillsApps() };
    case 'inspector': return { metrics: [
      m('Scheduled', n(I, 'Scheduled') + n(I, 'AwaitingWalkthrough'), 'to conduct', CalendarClock, TEAL, series.scheduled),
      m('In progress', n(I, 'Started') + n(I, 'WalkthroughDone'), 'live / recording', Activity, AZ, series.scheduled),
      m('Completed', inspDone, 'analysed', ScanEye, DEEP, series.inspection),
      m('Avg AI score', `${avgScore}%`, `${completedInspections.length} done`, Award, TEAL, series.inspection),
    ], ops: pillsInsp() };
    case 'assessor': return { metrics: [
      m('To review', inspReview, 'awaiting sign-off', Eye, TEAL, series.inspection),
      m('Avg AI score', `${avgScore}%`, 'across completed', Award, AZ, series.inspection),
      m('Accepted', n(I, 'Accepted'), 'cleared', CheckCircle2, DEEP, series.inspection),
      m('Rejected', n(I, 'Rejected'), 'failed', AlertTriangle, CORAL, series.inspection, { invert: true }),
    ], ops: pillsInsp() };
    case 'observer': return { metrics: [
      m('Awaiting review', n(I, 'AIAnalysed') + n(I, 'WalkthroughDone'), 'remote walkthroughs', Eye, TEAL, series.inspection),
      m('Recorded', inspDone, 'videos captured', ScanEye, AZ, series.inspection),
      m('Avg AI score', `${avgScore}%`, 'verified', Award, DEEP, series.inspection),
      m('Signed off', n(I, 'Reviewed') + n(I, 'Accepted') + n(I, 'Rejected'), 'reviewed', CheckCircle2, TEAL, series.inspection),
    ], ops: pillsInsp() };
    case 'admin': return { metrics: [
      m('Registered colleges', admin?.colleges ?? colleges.length, `${admin?.users ?? '—'} portal users`, Building2, TEAL, series.apps),
      m('Active applications', pending, `${apps.length} total`, FileText, AZ, series.apps),
      m('Review backlog', admin?.pendingApplications ?? n(S, 'Submitted'), `${admin?.pendingDocs ?? 0} docs pending`, ClipboardList, CORAL, series.deficiency, { invert: true }),
      m('Avg inspection', `${avgScore}%`, `${completedInspections.length} completed`, ScanEye, DEEP, series.inspection),
    ], ops: pillsApps() };
    default: return { metrics: [
      m('My applications', apps.length, `${pending} active`, FileText, TEAL, series.apps),
      m('Approval rate', `${percent(approved, apps.length)}%`, `${approved} approved`, Award, AZ, series.approved),
      m('Open deficiencies', openDeficiencies, openDeficiencies ? 'requires attention' : 'all clear', AlertTriangle, CORAL, series.deficiency, { invert: true }),
      m('In pipeline', pending, 'under process', Activity, DEEP, series.submitted),
    ], ops: pillsApps() };
  }
}

function getRoleActions(role, apps, inspections) {
  const actionMap = {
    applicant: [['Draft', 'Complete and submit draft', FileText], ['Deficiency', 'Submit deficiency compliance', AlertTriangle]],
    college: [['Draft', 'Complete college application', FileText], ['Deficiency', 'Submit compliance evidence', AlertTriangle]],
    dci: [['Submitted', 'Begin technical scrutiny', SearchIcon], ['Under Scrutiny', 'Review documents', Eye], ['Deficiency', 'Review compliance', FileCheck2]],
    university: [['Under Scrutiny', 'Verify affiliation documents', FileCheck2]],
    committee: [['EC Review', 'Record committee decision', Gavel]],
    govt: [['EC Review', 'Review recommended application', ShieldCheck], ['Letter of Intent', 'Issue permission', Award]],
    admin: [['Submitted', 'Review submitted application', ClipboardList], ['Under Scrutiny', 'Monitor scrutiny', Eye]],
  };
  const definitions = actionMap[role] || [];
  const actions = apps.flatMap((app) => definitions.filter(([status]) => app.status === status).map(([, label, icon]) => ({ applicationNo: app.applicationNo, label, icon, to: '/dashboard/applications' })));
  if (['inspector', 'assessor', 'observer', 'dci', 'admin'].includes(role)) {
    inspections.filter((item) => ['Scheduled', 'Started', 'Completed', 'Submitted'].includes(item.status)).forEach((item) => actions.push({
      applicationNo: item.inspectionNo,
      label: item.status === 'Scheduled' ? 'Prepare scheduled inspection' : item.status === 'Started' ? 'Continue field inspection' : 'Review inspection outcome',
      icon: ScanEye,
      to: '/dashboard/inspections',
    }));
  }
  return actions;
}

function SearchIcon(props) {
  return <Radar {...props} />;
}

function roleInsight(role, actionCount) {
  const messages = {
    applicant: 'Track your schemes, complete submission requirements, and respond to deficiencies.',
    college: 'Monitor institutional approvals, inspections, renewals, and compliance obligations.',
    inspector: 'Manage scheduled field visits, evidence capture, and AI-assisted verification.',
    assessor: 'Review inspection outcomes, scores, reports, and assessor decisions.',
    observer: 'Maintain independent oversight of active and completed inspection sessions.',
    dci: 'Control the scrutiny pipeline, document verification, deficiencies, and inspections.',
    committee: 'Evaluate applications ready for Executive Committee recommendation.',
    govt: 'Review recommendations and manage Letters of Intent and Permission.',
    university: 'Verify affiliation evidence and monitor recognition-related applications.',
    admin: 'Monitor the complete portal, queues, users, colleges, and regulatory decisions.',
  };
  return `${messages[role] || 'Monitor your operational workflow.'} ${actionCount} item${actionCount === 1 ? '' : 's'} currently require attention.`;
}

function buildActivityTrend(apps, inspections) {
  const combined = [...apps, ...inspections];
  const buckets = Array.from({ length: 6 }, (_, index) => ({ label: `P${index + 1}`, value: 0 }));
  combined.forEach((item, index) => {
    const raw = item.createdAt || item.updatedAt || item.scheduledAt;
    const date = raw ? new Date(raw) : null;
    const bucket = date && !Number.isNaN(date.getTime()) ? date.getMonth() % 6 : index % 6;
    buckets[bucket].value += 1;
  });
  if (!combined.length) return buckets;
  return buckets.map((item, index) => ({ ...item, label: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'][index] }));
}
