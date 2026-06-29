import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, MapPin, Armchair, BedDouble, GraduationCap, Filter, SearchX, History } from 'lucide-react';
import { PageHero } from '../components/public/PageHero.jsx';
import { Stagger, StaggerItem } from '../components/public/Reveal.jsx';
import { COLLEGES } from '../lib/data.js';
import { getColleges } from '../api/collegeApi.js';
import { useApiData } from '../hooks/useApiData.js';
import { cn } from '../lib/cn.js';

const GRADE_COLOR = { A: '#10B981', B: '#F59E0B', C: '#F97316', D: '#64748B' };
const STATUSES = ['All', 'Recognised', 'Permitted', 'Under Inspection'];

// Build the same { items, counts } shape the API returns, from static data —
// used as a fallback so the directory works even if the backend is offline.
function staticResult(q, status) {
  const items = COLLEGES.filter((c) => {
    const matchesQ = `${c.name} ${c.city} ${c.state}`.toLowerCase().includes(q.toLowerCase());
    const matchesS = status === 'All' || c.status === status;
    return matchesQ && matchesS;
  });
  const base = COLLEGES.filter((c) =>
    `${c.name} ${c.city} ${c.state}`.toLowerCase().includes(q.toLowerCase())
  );
  const counts = { All: base.length };
  STATUSES.forEach((s) => {
    if (s !== 'All') counts[s] = base.filter((c) => c.status === s).length;
  });
  return { items, counts };
}

export default function Colleges() {
  const [q, setQ] = useState('');
  const [debouncedQ, setDebouncedQ] = useState('');
  const [status, setStatus] = useState('All');

  // Debounce the search box so we don't hit the API on every keystroke.
  useEffect(() => {
    const t = setTimeout(() => setDebouncedQ(q), 300);
    return () => clearTimeout(t);
  }, [q]);

  const { data } = useApiData(
    () => getColleges({ search: debouncedQ, status, limit: 60 }),
    staticResult(debouncedQ, status),
    [debouncedQ, status]
  );

  const filtered = data?.items || [];
  const statusCounts = useMemo(() => {
    const counts = data?.counts || {};
    return { All: 0, Recognised: 0, Permitted: 0, 'Under Inspection': 0, ...counts };
  }, [data]);

  return (
    <div>
      <PageHero eyebrow="Directory" title="Find a dental college"
        imageSrc="/images/dental-hospital.webp"
        imageAlt="Modern dental college and teaching hospital"
        description="Browse dental colleges across India with their intake, dental-chair count, attached hospital beds and current DCI status.">
        <div className="mt-8 flex flex-col sm:flex-row gap-3 max-w-2xl">
          <div className="relative flex-1">
            <Search className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name, city or state…"
              className="search-glow-focus w-full rounded-2xl border border-white/20 bg-white/10 py-3.5 pl-11 pr-4 text-white shadow-glass backdrop-blur placeholder:text-white/50 focus:outline-none focus:ring-2 focus:ring-gold focus:bg-white/15 transition" />
          </div>
        </div>
      </PageHero>

      <section className="section-glow-border edge-glow-top relative overflow-hidden surface-mesh py-12">
        <div className="absolute inset-0 grid-light pointer-events-none" />
        <div className="absolute inset-0 tooth-bg opacity-15" />
        <div className="pointer-events-none absolute top-10 left-1/4 h-72 w-72 rounded-full bg-clinic/8 blur-xl float-slow" />
        <div className="pointer-events-none absolute bottom-10 right-10 h-56 w-56 rounded-full bg-azure/8 blur-xl float-slower" />

        <div className="relative max-w-7xl mx-auto px-6">
          <div className="flex items-center gap-2 mb-6 flex-wrap">
            <Filter className="w-4 h-4 text-slate-400" />
            {STATUSES.map((s) => (
              <button key={s} onClick={() => setStatus(s)}
                className={cn('rounded-full px-4 py-1.5 text-sm font-medium transition-all duration-300',
                  status === s
                    ? 'bg-clinic text-white shadow-[0_10px_22px_rgba(79, 70, 229,0.3)]'
                    : 'border border-white/70 bg-white/80 text-slate-600 shadow-lift backdrop-blur hover:bg-white hover:-translate-y-0.5')}>
                {s}
                <span className={cn('ml-1.5 text-[10px] rounded-full px-1.5 py-0.5 font-bold',
                  status === s ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-500')}>
                  {statusCounts[s]}
                </span>
              </button>
            ))}
            <span className="ml-auto text-sm text-slate-500">{filtered.length} college{filtered.length !== 1 && 's'}</span>
          </div>

          {filtered.length === 0 ? (
            <div className="glass-card flex flex-col items-center justify-center py-16 px-8 text-center">
              <div className="h-16 w-16 rounded-2xl bg-slate-100 flex items-center justify-center mb-4">
                <SearchX className="h-8 w-8 text-slate-400" />
              </div>
              <h3 className="font-display text-xl text-navy mb-2">No colleges found</h3>
              <p className="text-sm text-slate-500 max-w-md">Try adjusting your search or filter criteria to find matching dental colleges.</p>
            </div>
          ) : (
            <Stagger className="grid md:grid-cols-2 lg:grid-cols-3 gap-6" stagger={0.05} key={`${q}-${status}`}>
              {filtered.map((c) => {
                const accent = GRADE_COLOR[c.grade];
                return (
                  <StaggerItem key={c.id} className="group glow-card overflow-hidden relative">
                    <Link to={`/colleges/${c.id}`} className="absolute inset-0 z-10" aria-label={`Open ${c.name} — College 360° history`} />
                    {/* neon accent bar on hover */}
                    <div className="public-accent-bar" style={{ background: accent }} />
                    {/* animated accent line */}
                    <div className="h-1.5 relative overflow-hidden" style={{ background: accent }}>
                      <div className="absolute inset-0" style={{
                        background: `linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.4) 50%, transparent 100%)`,
                        animation: 'shimmer 2.5s linear infinite',
                        backgroundSize: '200% 100%',
                      }} />
                    </div>
                    <div className="p-5">
                      <div className="mb-3 flex items-start justify-between gap-3">
                        <h3 className="font-display text-lg leading-snug text-navy group-hover:text-clinic-700 transition-colors">{c.name}</h3>
                        <span className="icon-tile icon-anim h-10 w-10 flex-shrink-0 font-bold text-white shadow-md" style={{ background: `linear-gradient(135deg, ${accent}, ${accent}cc)` }}>
                          {c.grade}
                        </span>
                      </div>
                      <div className="mb-4 flex items-center gap-1.5 text-sm text-slate-500">
                        <MapPin className="h-3.5 w-3.5" /> {c.city}, {c.state} · est. {c.established}
                      </div>
                      <div className="mb-4 grid grid-cols-3 gap-2">
                        {[{ icon: GraduationCap, v: c.intake, l: 'Intake' }, { icon: Armchair, v: c.chairs, l: 'Chairs' }, { icon: BedDouble, v: c.beds, l: 'Beds' }].map((m) => (
                          <div key={m.l} className="rounded-xl bg-gradient-to-br from-clinic-50/60 to-clinic-50/20 p-2.5 text-center border border-clinic-100/40 transition hover:border-clinic-200">
                            <m.icon className="mx-auto mb-1 h-4 w-4 text-clinic-600" />
                            <p className="font-display text-lg text-navy stat-pulse">{m.v}</p>
                            <p className="text-[10px] uppercase tracking-wider text-slate-500">{m.l}</p>
                          </div>
                        ))}
                      </div>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5">
                          {c.programs.map((p) => (
                            <span key={p} className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-azure/10 text-azure-dark">{p}</span>
                          ))}
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-clinic-600 opacity-0 group-hover:opacity-100 transition-opacity">
                            <History className="h-3 w-3" /> 360° history
                          </span>
                        </div>
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-clinic-700">
                          <span className="relative flex h-2 w-2">
                            <span className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-75" style={{ background: accent }} />
                            <span className="relative inline-flex h-2 w-2 rounded-full" style={{ background: accent }} />
                          </span>
                          {c.status}
                        </span>
                      </div>
                    </div>
                  </StaggerItem>
                );
              })}
            </Stagger>
          )}
        </div>
      </section>
    </div>
  );
}
