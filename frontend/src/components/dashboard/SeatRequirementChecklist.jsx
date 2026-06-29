// ──────────────────────────────────────────────────────────────────────────
// SeatRequirementChecklist — Task 1 dynamic 50 / 100-seat requirements.
//
// Fetches the statutory proforma spec from the backend (/proforma/spec) and
// renders the requirements that apply for the SELECTED intake. Per-intake
// minimums (intakeMin / req50 / req100) update automatically when the intake
// toggles — the requirement set is backend-driven, not hard-coded in the UI.
// ──────────────────────────────────────────────────────────────────────────
import { useEffect, useMemo, useState } from 'react';
import { ClipboardCheck, Loader2, Star } from 'lucide-react';
import { getProformaSpec } from '../../api/proformaApi.js';

// Resolve a field's statutory minimum for the chosen intake (defensive).
function fieldMin(field, intake) {
  if (field.intakeMin) return field.intakeMin[intake] ?? field.intakeMin[100] ?? field.intakeMin[50];
  return field.min;
}
function rowReq(row, intake) {
  if (row.req50 != null || row.req100 != null) return intake <= 50 ? row.req50 : row.req100;
  return row.required;
}

function Requirement({ label, value, critical, clause, mandatory }) {
  return (
    <div className="flex items-start gap-2 border-b border-slate-100 py-2 last:border-0">
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1.5 text-xs font-medium text-navy">
          {critical && <Star className="h-3 w-3 flex-shrink-0 fill-amber-400 text-amber-400" />}
          {label}
        </p>
        {clause && <p className="text-[10px] text-slate-400">{clause}</p>}
      </div>
      {value != null && value !== '' && (
        <span className="rounded-md bg-clinic-50 px-2 py-0.5 font-mono text-[11px] font-bold text-clinic-700">{value}</span>
      )}
      <span className={`rounded-full px-1.5 py-0.5 text-[9px] font-bold uppercase ${mandatory ? 'bg-red-50 text-red-500' : 'bg-slate-100 text-slate-400'}`}>
        {mandatory ? 'Mandatory' : 'Optional'}
      </span>
    </div>
  );
}

export default function SeatRequirementChecklist({ intake = 100, defaultOpenKeys }) {
  const [spec, setSpec] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const seatType = Number(intake) <= 50 ? 50 : 100;

  useEffect(() => {
    let alive = true;
    setLoading(true);
    getProformaSpec()
      .then((s) => { if (alive) setSpec(s); })
      .catch((e) => { if (alive) setError(e?.message || 'Could not load statutory requirements.'); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, []);

  // Build the intake-specific requirement list per section.
  const sections = useMemo(() => {
    if (!spec?.sections) return [];
    return spec.sections.map((section) => {
      const items = [];
      for (const f of section.fields || []) {
        const min = fieldMin(f, seatType);
        const isBoolReq = f.type === 'boolean' && (f.required || f.critical);
        const isNumReq = (f.type === 'number' || f.type === 'area') && min != null;
        if (!isBoolReq && !isNumReq && !f.required) continue;
        items.push({
          key: f.key,
          label: f.label,
          value: isNumReq ? `≥ ${min}` : isBoolReq ? 'Required' : '—',
          critical: !!f.critical,
          clause: f.clause || section.clause,
          mandatory: !!(f.required || f.critical),
        });
      }
      for (const t of section.tables || []) {
        for (const r of t.rows || []) {
          items.push({
            key: `${t.key}.${r.key}`,
            label: `${t.title} · ${r.label}`,
            value: `≥ ${rowReq(r, seatType)}`,
            critical: !!r.critical,
            clause: t.clause || section.clause,
            mandatory: !!r.critical,
          });
        }
      }
      return { key: section.key, title: section.title, clause: section.clause, items };
    }).filter((s) => s.items.length);
  }, [spec, seatType]);

  if (loading) {
    return (
      <section className="rounded-xl border border-slate-200 bg-white/70 p-4">
        <div className="flex items-center gap-2 text-sm text-slate-500"><Loader2 className="h-4 w-4 animate-spin" /> Loading {seatType}-seat requirements…</div>
      </section>
    );
  }
  if (error) {
    return <section className="rounded-xl border border-coral/20 bg-coral/5 p-4 text-xs text-coral-dark">{error}</section>;
  }

  return (
    <section className="rounded-xl border border-slate-200 bg-white/70 p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h4 className="flex items-center gap-2 text-sm font-semibold text-navy">
          <ClipboardCheck className="h-4 w-4 text-clinic-600" /> Statutory requirements
        </h4>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-clinic-600 px-3 py-1 text-xs font-bold text-white">
          {seatType} seats
        </span>
      </div>
      <p className="mb-3 text-[11px] text-slate-400">
        Minimums shown are for the selected intake — they change automatically between 50 and 100 seats (source: DCI inspection proforma).
      </p>
      <div className="grid max-h-[28rem] gap-3 overflow-y-auto pr-1">
        {sections.map((section) => {
          const open = !defaultOpenKeys || defaultOpenKeys.includes(section.key);
          return (
            <details key={section.key} open={open} className="rounded-lg border border-slate-100 bg-slate-50/60">
              <summary className="cursor-pointer select-none px-3 py-2 text-xs font-semibold text-navy">
                {section.title}
                <span className="ml-2 rounded-full bg-white px-1.5 py-0.5 text-[10px] font-normal text-slate-400">{section.items.length}</span>
              </summary>
              <div className="px-3 pb-2">
                {section.items.map((it) => <Requirement key={it.key} {...it} />)}
              </div>
            </details>
          );
        })}
      </div>
    </section>
  );
}
