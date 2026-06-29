// Small shared presentational helpers for dashboard pages.

const STATUS_TONES = {
  // applications (canonical doc-03 13-state machine)
  Draft: 'bg-slate-100 text-slate-600',
  Submitted: 'bg-azure/10 text-azure-dark',
  'Under Scrutiny': 'bg-gold/15 text-amber-700',
  'Inspection Scheduled': 'bg-clinic-50 text-clinic-700',
  'AI Inspection': 'bg-clinic-50 text-clinic-700',
  'AI + Observer': 'bg-clinic-50 text-clinic-700',
  'Assessor Review': 'bg-gold/15 text-amber-700',
  'EC Review': 'bg-gold/15 text-amber-700',
  Deficiency: 'bg-coral/15 text-coral-dark',
  'Government Decision': 'bg-azure/10 text-azure-dark',
  'Letter of Intent': 'bg-clinic-50 text-clinic-700',
  'Letter of Permission': 'bg-emerald-50 text-emerald-700',
  Approved: 'bg-emerald-50 text-emerald-700',
  Rejected: 'bg-coral/15 text-coral-dark',
  Withdrawn: 'bg-coral/15 text-coral-dark',
  Stopped: 'bg-coral/15 text-coral-dark',
  // inspections / verdicts
  Scheduled: 'bg-slate-100 text-slate-600',
  Started: 'bg-azure/10 text-azure-dark',
  Completed: 'bg-clinic-50 text-clinic-700',
  Reviewed: 'bg-clinic-50 text-clinic-700',
  Accepted: 'bg-emerald-50 text-emerald-700',
  Recommended: 'bg-emerald-50 text-emerald-700',
  Conditional: 'bg-gold/15 text-amber-700',
  Deficient: 'bg-coral/15 text-coral-dark',
};

export function StatusBadge({ status }) {
  if (!status) return null;
  const tone = STATUS_TONES[status] || 'bg-slate-100 text-slate-600';
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition-all duration-200 hover:scale-105 ${tone}`}>
      <span className="relative flex h-1.5 w-1.5 flex-shrink-0">
        <span className="absolute inline-flex h-full w-full rounded-full animate-ping" style={{ background: 'currentColor', opacity: 0.5, animationDuration: '2.2s' }} />
        <span className="relative inline-flex h-1.5 w-1.5 rounded-full" style={{ background: 'currentColor', opacity: 0.7 }} />
      </span>
      {status}
    </span>
  );
}

export function EmptyState({ icon: Icon, title, hint }) {
  return (
    <div className="glass-card flex flex-col items-center justify-center px-8 py-14 text-center">
      <div className="mb-3 grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-clinic-50 to-slate-100 shadow-inner">
        {Icon && <Icon className="h-7 w-7 text-clinic-500" />}
      </div>
      <h3 className="font-display text-lg text-navy">{title}</h3>
      {hint && <p className="mt-1 max-w-sm text-sm text-slate-500">{hint}</p>}
    </div>
  );
}

export function Spinner({ label = 'Loading…' }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-16">
      <div className="relative h-11 w-11">
        <span className="absolute inset-0 rounded-full border-2 border-clinic-100" />
        <span className="absolute inset-0 animate-spin rounded-full border-2 border-transparent border-t-clinic-500" />
        <span className="absolute inset-[5px] animate-spin rounded-full border-2 border-transparent border-t-azure/60" style={{ animationDirection: 'reverse', animationDuration: '0.9s' }} />
      </div>
      <span className="text-sm font-medium text-slate-500" style={{ animation: 'pulse 2s ease-in-out infinite' }}>{label}</span>
    </div>
  );
}

