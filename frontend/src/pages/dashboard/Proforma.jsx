import { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import * as Icons from '../../lib/icons.js';
import { ResponsiveContainer, RadialBar, RadialBarChart, PolarAngleAxis } from 'recharts';
import {
  AlertTriangle, ArrowLeft, ArrowRight, CheckCircle2, ClipboardList,
  Loader2, Save, Send, ShieldCheck, Sparkles,
} from 'lucide-react';
import { PageTitle } from './DashboardLayout.jsx';
import { Spinner, StatusBadge } from './ui.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { PROFORMA_EDIT_ROLES } from '../../lib/roles.js';
import { listApplications } from '../../api/applicationApi.js';
import {
  getProformaSpec, getProformaByApplication, saveProformaSection, submitProforma, demoFillProforma,
} from '../../api/proformaApi.js';

export default function Proforma() {
  const { applicationId } = useParams();
  if (!applicationId) return <ProformaPicker />;
  return <ProformaWizard applicationId={applicationId} />;
}

// ── Picker: choose which application's proforma to fill ──────────────────────
function ProformaPicker() {
  const { user } = useAuth();
  const canEdit = PROFORMA_EDIT_ROLES.includes(user?.role);
  const [apps, setApps] = useState(null);
  useEffect(() => { listApplications().then(setApps).catch(() => setApps([])); }, []);
  return (
    <div>
      <PageTitle
        title="Inspection Proforma"
        subtitle={canEdit
          ? 'Fill the statutory DCI inspection proforma for an application.'
          : 'Review the inspection proforma results filed for each application.'}
      />
      {!apps ? <Spinner label="Loading applications…" /> : apps.length === 0 ? (
        <div className="dashboard-panel p-10 text-center">
          <ClipboardList className="mx-auto mb-3 h-10 w-10 text-clinic-400" />
          <p className="text-navy font-semibold">No applications yet</p>
          <p className="mt-1 text-sm text-slate-500">Create an application first, then fill its inspection proforma.</p>
          <Link to="/dashboard/applications" className="btn-primary mt-4 inline-flex">Go to Applications</Link>
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {apps.map((a) => (
            <Link key={a._id} to={`/dashboard/proforma/${a._id}`}
              className="dashboard-panel group p-4 transition hover:-translate-y-0.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-sm font-semibold text-navy">{a.applicationNo}</span>
                <StatusBadge status={a.status} />
              </div>
              <p className="mt-2 truncate text-xs capitalize text-slate-500">{a.workflowKey?.replace('-', ' ')} · intake {a.proposedIntake || a.intakeRequested || '—'}</p>
              <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-clinic-700">
                {canEdit ? 'Fill proforma' : 'View results'} <ArrowRight className="h-3 w-3 transition group-hover:translate-x-0.5" />
              </span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Wizard ──────────────────────────────────────────────────────────────────
function ProformaWizard({ applicationId }) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const canEdit = PROFORMA_EDIT_ROLES.includes(user?.role);
  const [spec, setSpec] = useState(null);
  const [proforma, setProforma] = useState(null);
  const [draft, setDraft] = useState({});
  const [active, setActive] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    Promise.all([getProformaSpec(), getProformaByApplication(applicationId)])
      .then(([s, p]) => {
        if (cancelled) return;
        setSpec(s);
        setProforma(p);
        setDraft(p.data || {});
        setLoading(false);
      })
      .catch((e) => { if (!cancelled) { setError(e.message); setLoading(false); } });
    return () => { cancelled = true; };
  }, [applicationId]);

  const sections = spec?.sections || [];
  const section = sections[active];
  // Oversight roles (e.g. admin) review results read-only; only the institute
  // side may edit, and even then only before submission/verification.
  const locked = !canEdit || proforma?.status === 'Verified' || proforma?.status === 'Submitted';

  const sectionScore = useMemo(() => {
    const map = {};
    (proforma?.compliance?.sections || []).forEach((s) => { map[s.key] = s; });
    return map;
  }, [proforma]);

  function setField(sectionKey, fieldKey, value) {
    setDraft((d) => ({ ...d, [sectionKey]: { ...(d[sectionKey] || {}), [fieldKey]: value } }));
  }
  function setTableCell(sectionKey, tableKey, rowKey, value) {
    setDraft((d) => {
      const sec = { ...(d[sectionKey] || {}) };
      sec[tableKey] = { ...(sec[tableKey] || {}), [rowKey]: value };
      return { ...d, [sectionKey]: sec };
    });
  }

  async function saveSection(goNext = false) {
    if (!section || locked) return;
    setSaving(true); setError('');
    try {
      const updated = await saveProformaSection(proforma._id, section.key, draft[section.key] || {});
      setProforma(updated);
      setDraft(updated.data || {});
      if (goNext && active < sections.length - 1) setActive((i) => i + 1);
    } catch (e) { setError(e.message); }
    finally { setSaving(false); }
  }

  async function handleSubmit() {
    setSaving(true); setError('');
    try {
      // persist current section first, then submit
      await saveProformaSection(proforma._id, section.key, draft[section.key] || {});
      const submitted = await submitProforma(proforma._id);
      setProforma(submitted);
      setDraft(submitted.data || {});
    } catch (e) { setError(e.message); }
    finally { setSaving(false); }
  }

  // Demo only — fill every section with compliant values in one click.
  async function handleDemoFill() {
    setSaving(true); setError('');
    try {
      const filled = await demoFillProforma(proforma._id);
      setProforma(filled);
      setDraft(filled.data || {});
    } catch (e) { setError(e.message); }
    finally { setSaving(false); }
  }

  if (loading) return <Spinner label="Loading inspection proforma…" />;
  if (error && !spec) return <div className="dashboard-panel p-8 text-center text-coral-dark">{error}</div>;

  const compliance = proforma?.compliance || {};
  const score = compliance.score || 0;
  const verdict = compliance.verdict || 'Deficient';

  return (
    <div>
      <div className="mb-4 flex items-center gap-2">
        <button onClick={() => navigate('/dashboard/proforma')} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-50">
          <ArrowLeft className="h-3.5 w-3.5" /> All proformas
        </button>
        <span className="font-mono text-xs text-slate-400">{proforma?.proformaNo}</span>
        <StatusBadge status={proforma?.status} />
        {!canEdit && (
          <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-500">
            <ShieldCheck className="h-3 w-3" /> Read-only · results
          </span>
        )}
      </div>

      <PageTitle
        title="DCI Inspection Proforma"
        subtitle={canEdit ? spec?.title : `${spec?.title} — institute's filed declaration & compliance results`}
        action={
          !locked && (
            <div className="flex items-center gap-2">
              <button onClick={handleDemoFill} disabled={saving}
                title="Demo only — fills every section with compliant values"
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2.5 text-xs font-semibold text-amber-700 transition hover:bg-amber-100 disabled:opacity-60">
                {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />} Auto-fill (demo)
              </button>
              <button onClick={handleSubmit} disabled={saving}
                className="btn-sheen bg-gradient-to-r from-clinic to-azure-dark px-4 py-2.5 text-sm text-white shadow-[0_4px_14px_rgba(79, 70, 229,0.3)] disabled:opacity-60">
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} Submit proforma
              </button>
            </div>
          )
        }
      />

      {error && <div className="mb-4 flex items-center gap-2 rounded-xl border border-coral/30 bg-coral/10 px-3 py-2.5 text-sm text-coral-dark"><AlertTriangle className="h-4 w-4" />{error}</div>}

      {/* Compliance header */}
      <div className="dashboard-panel mb-5 grid items-center gap-4 p-5 sm:grid-cols-[150px_1fr]">
        <div className="relative mx-auto h-32 w-32">
          <ResponsiveContainer width="100%" height="100%">
            <RadialBarChart innerRadius="72%" outerRadius="100%" data={[{ value: score, fill: score >= 80 ? '#10B981' : score >= 50 ? '#FCD34D' : '#FB7185' }]} startAngle={90} endAngle={-270} barSize={10}>
              <PolarAngleAxis type="number" domain={[0, 100]} tick={false} />
              <RadialBar background={{ fill: '#EEF3F7' }} dataKey="value" cornerRadius={20} isAnimationActive animationDuration={900} />
            </RadialBarChart>
          </ResponsiveContainer>
          <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
            <div><p className="font-display text-2xl text-navy">{score}%</p><p className="text-[9px] uppercase tracking-wider text-slate-400">compliance</p></div>
          </div>
        </div>
        <div>
          <div className="mb-2 flex items-center gap-2">
            <StatusBadge status={verdict} />
            <span className="text-xs text-slate-500">{compliance.weightMet ?? 0}/{compliance.weightTotal ?? 0} weighted checks met · intake {proforma?.intake}</span>
          </div>
          <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
            <div className="h-full rounded-full transition-all duration-700" style={{ width: `${score}%`, background: 'linear-gradient(90deg,#4F46E5,#3B82F6,#7C6FF0)' }} />
          </div>
          <p className="mt-2 text-xs text-slate-500">
            {(compliance.deficiencies?.length || 0) === 0
              ? 'All statutory minimums met.'
              : <><span className="font-semibold text-coral-dark">{compliance.deficiencies.length}</span> item(s) below DCI minimums — see flags in each section.</>}
          </p>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[260px_1fr]">
        {/* Section nav */}
        <nav className="dashboard-panel h-max p-4">
          <p className="px-2 pb-2 text-[11px] font-bold uppercase tracking-[0.18em] text-slate-400">Sections</p>
          <div className="space-y-1.5">
            {sections.map((s, i) => {
              const sc = sectionScore[s.key];
              const Icon = Icons[s.icon] || Icons.Circle;
              const complete = sc && sc.met === sc.total && sc.total > 0;
              return (
                <button key={s.key} onClick={() => setActive(i)}
                  className={`flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs transition ${i === active ? 'bg-clinic-50 text-navy ring-2 ring-clinic-300 shadow-lift' : 'text-slate-600 hover:bg-slate-50 hover:shadow-lift'}`}>
                  <span className={`grid h-7 w-7 flex-shrink-0 place-items-center rounded-lg ${i === active ? 'bg-clinic text-white' : 'bg-slate-100 text-slate-500'}`}>
                    <Icon className="h-3.5 w-3.5" />
                  </span>
                  <span className="min-w-0 flex-1 truncate font-medium">{s.title}</span>
                  {sc && (complete
                    ? <CheckCircle2 className="h-4 w-4 flex-shrink-0 text-emerald-500" />
                    : <span className="flex-shrink-0 font-mono text-[10px] text-slate-400">{sc.met}/{sc.total}</span>)}
                </button>
              );
            })}
          </div>
        </nav>

        {/* Active section */}
        <div className="dashboard-panel p-5">
          <SectionForm
            section={section} draft={draft} setField={setField} setTableCell={setTableCell}
            intake={proforma?.intake} locked={locked} sectionScore={sectionScore[section.key]}
          />
          {!locked && (
            <div className="mt-6 flex items-center justify-between gap-3 border-t border-slate-200 pt-4">
              <button onClick={() => setActive((i) => Math.max(0, i - 1))} disabled={active === 0}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-4 py-2.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-40">
                <ArrowLeft className="h-3.5 w-3.5" /> Previous
              </button>
              <div className="flex gap-3">
                <button onClick={() => saveSection(false)} disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-clinic-200 bg-clinic-50 px-4 py-2.5 text-xs font-semibold text-clinic-700 transition hover:bg-clinic-100 disabled:opacity-60">
                  {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />} Save
                </button>
                {active < sections.length - 1 ? (
                  <button onClick={() => saveSection(true)} disabled={saving}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-clinic to-clinic-600 px-4 py-2.5 text-xs font-semibold text-white shadow-[0_4px_12px_rgba(79, 70, 229,0.3)] transition hover:-translate-y-0.5 disabled:opacity-60">
                    {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null} Save &amp; next <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                ) : (
                  // Last section — save it and submit the whole proforma.
                  <button onClick={handleSubmit} disabled={saving}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-clinic to-azure-dark px-4 py-2.5 text-xs font-semibold text-white shadow-[0_4px_12px_rgba(79, 70, 229,0.3)] transition hover:-translate-y-0.5 disabled:opacity-60">
                    {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />} Save &amp; submit proforma
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Section form (dynamic from spec) ────────────────────────────────────────
function SectionForm({ section, draft, setField, setTableCell, intake, locked }) {
  if (!section) return null;
  const sdata = draft[section.key] || {};
  const Icon = Icons[section.icon] || Icons.Circle;
  return (
    <div>
      <div className="mb-4 flex items-start gap-3">
        <span className="grid h-10 w-10 flex-shrink-0 place-items-center rounded-xl text-white" style={{ background: 'linear-gradient(135deg,#4F46E5,#3B82F6)' }}>
          <Icon className="h-5 w-5" />
        </span>
        <div>
          <h3 className="font-display text-lg text-navy">{section.title}</h3>
          {section.intro && <p className="mt-0.5 text-xs text-slate-500">{section.intro}</p>}
          {section.clause && <span className="mt-1 inline-block rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-500">{section.clause}</span>}
        </div>
      </div>

      {section.fields?.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2">
          {section.fields.map((f) => (
            <Field key={f.key} field={f} value={sdata[f.key]} intake={intake} locked={locked}
              onChange={(v) => setField(section.key, f.key, v)} />
          ))}
        </div>
      )}

      {section.tables?.map((t) => (
        <SpecTable key={t.key} table={t} data={sdata[t.key] || {}} intake={intake} locked={locked}
          onCell={(rowKey, v) => setTableCell(section.key, t.key, rowKey, v)} />
      ))}
    </div>
  );
}

function minOf(field, intake) {
  if (field.intakeMin) return field.intakeMin[intake] ?? field.intakeMin[100];
  return field.min;
}

function Field({ field, value, onChange, intake, locked }) {
  const min = minOf(field, intake);
  const num = Number(value) || 0;
  const below = (field.type === 'number' || field.type === 'area') && min != null && num < min;
  const boolBad = field.type === 'boolean' && (field.required || field.critical) && value !== true;
  const flag = below || boolBad;
  const base = `w-full rounded-lg border bg-white px-3 py-2 text-sm text-navy outline-none transition focus:ring-2 focus:ring-clinic/30 ${flag ? 'border-coral/50' : 'border-slate-300 focus:border-clinic-400'}`;
  const span = field.type === 'textarea' ? 'sm:col-span-2' : '';

  return (
    <label className={`block ${span}`}>
      <span className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-600">
        {field.label}
        {field.critical && <span className="rounded bg-coral/10 px-1 text-[9px] font-bold uppercase text-coral-dark">critical</span>}
        {min != null && <span className="font-mono text-[10px] text-slate-400">min {min}{field.type === 'area' ? ' sq.ft' : ''}</span>}
      </span>
      {field.type === 'enum' ? (
        <select disabled={locked} value={value || ''} onChange={(e) => onChange(e.target.value)} className={base}>
          <option value="">Select…</option>
          {field.options.map((o) => <option key={o} value={o}>{o}</option>)}
        </select>
      ) : field.type === 'boolean' ? (
        <div className="flex gap-2">
          {[['Yes', true], ['No', false]].map(([lbl, val]) => (
            <button type="button" key={lbl} disabled={locked} onClick={() => onChange(val)}
              className={`flex-1 rounded-lg border px-3 py-2 text-xs font-semibold transition ${value === val ? (val ? 'border-emerald-300 bg-emerald-50 text-emerald-700' : 'border-coral/40 bg-coral/10 text-coral-dark') : 'border-slate-200 bg-white text-slate-500 hover:bg-slate-50'}`}>
              {lbl}
            </button>
          ))}
        </div>
      ) : field.type === 'textarea' ? (
        <textarea disabled={locked} rows={2} value={value || ''} onChange={(e) => onChange(e.target.value)} className={base} />
      ) : (
        <input disabled={locked} type={field.type === 'number' || field.type === 'area' ? 'number' : field.type === 'email' ? 'email' : 'text'}
          value={value ?? ''} onChange={(e) => onChange(field.type === 'number' || field.type === 'area' ? e.target.value : e.target.value)} className={base} />
      )}
      {flag && <span className="mt-1 block text-[10px] font-medium text-coral-dark">Below DCI minimum{field.clause ? ` · ${field.clause}` : ''}</span>}
    </label>
  );
}

function SpecTable({ table, data, onCell, intake, locked }) {
  const reqOf = (row) => (row.req50 != null || row.req100 != null) ? (intake <= 50 ? row.req50 : row.req100) : row.required;
  return (
    <div className="mt-5">
      <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-navy">{table.title}
        {table.clause && <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-500">{table.clause}</span>}
      </p>
      <div className="overflow-hidden rounded-xl border border-slate-200">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-400">
            <tr><th className="px-3 py-2 text-left">Item</th><th className="px-3 py-2 w-24 text-center">Required</th><th className="px-3 py-2 w-28 text-center">Available</th><th className="px-3 py-2 w-16 text-center">OK</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {table.rows.map((row) => {
              const req = reqOf(row);
              const avail = Number(data[row.key]) || 0;
              const ok = avail >= req;
              return (
                <tr key={row.key} className="transition hover:bg-slate-50/60">
                  <td className="px-3 py-2 text-slate-600">{row.label}{row.critical && <span className="ml-1.5 rounded bg-coral/10 px-1 text-[9px] font-bold uppercase text-coral-dark">crit</span>}</td>
                  <td className="px-3 py-2 text-center font-mono text-slate-500">{req}</td>
                  <td className="px-3 py-2 text-center">
                    <input disabled={locked} type="number" min="0" value={data[row.key] ?? ''} onChange={(e) => onCell(row.key, e.target.value)}
                      className={`w-20 rounded-md border px-3 py-1.5 text-center text-sm outline-none focus:ring-2 focus:ring-clinic/30 ${ok ? 'border-slate-300 focus:border-clinic-400' : 'border-coral/50'}`} />
                  </td>
                  <td className="px-3 py-2 text-center">
                    {ok ? <CheckCircle2 className="mx-auto h-4 w-4 text-emerald-500" /> : <AlertTriangle className="mx-auto h-4 w-4 text-coral" />}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
