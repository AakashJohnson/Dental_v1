// ──────────────────────────────────────────────────────────────────
// InspectionCalendar — a premium month-grid command calendar for the
// dashboards. Folds statutory milestones + per-application SLA deadlines
// + inspection windows into a single dated view (via orgData helpers),
// renders a 7-column month grid with colored event dots, prev/next month
// navigation, a clickable day → agenda list, and a kind legend.
//
// Self-contained: feed it the already role-scoped applications + inspections.
// Defensive throughout — never renders undefined/NaN.
// ──────────────────────────────────────────────────────────────────
import { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  CalendarDays, ChevronLeft, ChevronRight, DoorOpen, Flag, Timer,
  ScanEye, Gavel, Scale, CalendarClock,
} from 'lucide-react';
import { buildCalendarEvents, eventsByDay, eventHex } from '../../lib/orgData.js';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

// Per-kind presentation — icon + human label for the legend & chips.
const KIND_META = {
  window: { label: 'Window', tone: 'clinic', icon: DoorOpen },
  deadline: { label: 'Deadline', tone: 'amber', icon: Timer },
  compliance: { label: 'Compliance', tone: 'coral', icon: Flag },
  inspection: { label: 'Inspection', tone: 'azure', icon: ScanEye },
  board: { label: 'Board', tone: 'iris', icon: Gavel },
  hearing: { label: 'Hearing', tone: 'coral', icon: Scale },
};
const kindMeta = (k) => KIND_META[k] || { label: k || 'Event', tone: 'slate', icon: CalendarClock };

// Local date helpers (avoid timezone drift — all keys are local Y-M-D).
const pad2 = (n) => String(n).padStart(2, '0');
const ymdOf = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
const startOfMonth = (y, m) => new Date(y, m, 1);
const sameDay = (a, b) =>
  a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

function parseYmd(key) {
  if (!key || typeof key !== 'string') return null;
  const [y, m, d] = key.split('-').map(Number);
  if (!y || !m || !d) return null;
  const dt = new Date(y, m - 1, d);
  return Number.isNaN(dt.getTime()) ? null : dt;
}

const fmtDay = (d) =>
  d ? d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : '—';
const fmtFull = (d) =>
  d ? d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' }) : '—';

// ── Legend ──────────────────────────────────────────────────────────
function Legend() {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
      {Object.entries(KIND_META).map(([key, meta]) => (
        <span key={key} className="inline-flex items-center gap-1 text-[10px] font-medium text-slate-500">
          <span className="h-2 w-2 rounded-full" style={{ background: eventHex(meta.tone) }} />
          {meta.label}
        </span>
      ))}
    </div>
  );
}

// ── Kind chip ───────────────────────────────────────────────────────
function KindChip({ kind }) {
  const meta = kindMeta(kind);
  const hex = eventHex(meta.tone);
  const Icon = meta.icon;
  return (
    <span
      className="inline-flex flex-shrink-0 items-center gap-1 rounded-full border px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide"
      style={{ borderColor: `${hex}40`, background: `${hex}14`, color: hex }}
    >
      <Icon className="h-2.5 w-2.5" />
      {meta.label}
    </span>
  );
}

// ── One agenda row ──────────────────────────────────────────────────
function AgendaRow({ event }) {
  const meta = kindMeta(event?.kind);
  const hex = eventHex(event?.tone || meta.tone);
  const date = parseYmd(event?.date);
  return (
    <div className="relative flex items-start gap-2.5 rounded-lg border border-slate-100 bg-white/70 py-2 pl-3 pr-2.5">
      <span className="absolute bottom-1.5 left-0 top-1.5 w-1 rounded-full" style={{ background: hex }} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-[10px] font-bold text-slate-400">{fmtDay(date)}</span>
          <KindChip kind={event?.kind} />
        </div>
        <p className="mt-0.5 truncate text-xs font-semibold text-navy" title={event?.title}>
          {event?.title || 'Untitled event'}
        </p>
        {event?.detail && (
          <p className="mt-0.5 truncate text-[11px] text-slate-500" title={event.detail}>
            {event.detail}
          </p>
        )}
      </div>
    </div>
  );
}

export default function InspectionCalendar({ applications = [], inspections = [], months = 1, title, statutory = true }) {
  // Flat, dated, sorted events from the shared builder. `statutory` toggles the
  // fixed national milestones — off for personal schedules so they're purely
  // driven by the real applications + inspections.
  const events = useMemo(
    () => buildCalendarEvents(applications || [], inspections || [], { statutory }),
    [applications, inspections, statutory],
  );
  const byDay = useMemo(() => eventsByDay(events), [events]);

  const today = useMemo(() => new Date(), []);
  const todayKey = ymdOf(today);

  // Next upcoming event (>= today) anchors the default displayed month.
  const upcoming = useMemo(
    () => events.filter((e) => e.date >= todayKey),
    [events, todayKey],
  );
  const anchor = useMemo(() => {
    const first = upcoming[0] ? parseYmd(upcoming[0].date) : null;
    const base = first || today;
    return { y: base.getFullYear(), m: base.getMonth() };
  }, [upcoming, today]);

  const [cursor, setCursor] = useState(anchor); // { y, m } of displayed month
  const [selectedKey, setSelectedKey] = useState(null);

  const monthStart = startOfMonth(cursor.y, cursor.m);
  const leadingBlanks = monthStart.getDay(); // 0 (Sun) … 6 (Sat)
  const daysInMonth = new Date(cursor.y, cursor.m + 1, 0).getDate();
  const totalCells = Math.ceil((leadingBlanks + daysInMonth) / 7) * 7;

  const cells = [];
  for (let i = 0; i < totalCells; i += 1) {
    const dayNo = i - leadingBlanks + 1;
    if (dayNo < 1 || dayNo > daysInMonth) {
      cells.push(null);
    } else {
      const date = new Date(cursor.y, cursor.m, dayNo);
      const key = ymdOf(date);
      cells.push({ date, key, dayNo, events: byDay[key] || [] });
    }
  }

  const goMonth = (delta) => {
    setSelectedKey(null);
    setCursor((c) => {
      const d = new Date(c.y, c.m + delta, 1);
      return { y: d.getFullYear(), m: d.getMonth() };
    });
  };
  const goToday = () => {
    setSelectedKey(null);
    setCursor({ y: today.getFullYear(), m: today.getMonth() });
  };

  // Agenda: selected day's events, else next ~6 upcoming.
  const selectedDate = parseYmd(selectedKey);
  const agenda = selectedKey ? (byDay[selectedKey] || []) : upcoming.slice(0, 6);
  const agendaLabel = selectedKey
    ? fmtFull(selectedDate)
    : upcoming.length
      ? 'Next up'
      : 'Agenda';

  const monthsHint = Math.max(1, Number(months) || 1);

  return (
    <motion.section
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: 'easeOut' }}
      className="glass-card overflow-hidden"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100/80 px-5 py-4">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-clinic-50 text-clinic-700">
            <CalendarDays className="h-[18px] w-[18px]" />
          </span>
          <div>
            <h3 className="font-display text-base font-bold text-navy">{title || 'Statutory calendar'}</h3>
            <p className="text-[11px] text-slate-500">
              {events.length} dated event{events.length === 1 ? '' : 's'}
              {monthsHint > 1 ? ` · ${monthsHint}-month horizon` : ''}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={goToday}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600 transition hover:bg-slate-50"
          >
            Today
          </button>
          <button
            type="button"
            onClick={() => goMonth(-1)}
            aria-label="Previous month"
            className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="min-w-[120px] text-center font-display text-sm font-semibold text-navy">
            {MONTHS[cursor.m]} {cursor.y}
          </span>
          <button
            type="button"
            onClick={() => goMonth(1)}
            aria-label="Next month"
            className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="grid min-w-0 gap-0 lg:grid-cols-[minmax(0,1.45fr)_minmax(18rem,0.85fr)] lg:divide-x lg:divide-slate-100/80">
        {/* Calendar grid */}
        <div className="min-w-0 px-4 py-4">
          <div className="mb-1.5 grid grid-cols-7">
            {WEEKDAYS.map((w) => (
              <div key={w} className="pb-1 text-center text-[10px] font-bold uppercase tracking-wider text-slate-400">
                {w}
              </div>
            ))}
          </div>
          <AnimatePresence mode="wait">
            <motion.div
              key={`${cursor.y}-${cursor.m}`}
              initial={{ opacity: 0, scale: 0.985 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="grid grid-cols-7 gap-1"
            >
              {cells.map((cell, i) => {
                if (!cell) return <div key={`b-${i}`} className="aspect-square" />;
                const isToday = cell.key === todayKey;
                const isSelected = cell.key === selectedKey;
                const has = cell.events.length > 0;
                const dots = cell.events.slice(0, 3);
                const extra = cell.events.length - dots.length;
                return (
                  <button
                    key={cell.key}
                    type="button"
                    disabled={!has}
                    onClick={() => has && setSelectedKey(isSelected ? null : cell.key)}
                    title={has ? `${cell.events.length} event${cell.events.length === 1 ? '' : 's'}` : undefined}
                    className={`relative flex aspect-square flex-col items-center justify-start rounded-lg border p-1 text-center transition ${
                      isSelected
                        ? 'border-clinic-300 bg-clinic-50 shadow-sm'
                        : has
                          ? 'border-slate-200 bg-white hover:border-clinic-200 hover:bg-clinic-50/40'
                          : 'border-transparent bg-slate-50/40'
                    } ${has ? 'cursor-pointer' : 'cursor-default'}`}
                  >
                    <span
                      className={`mt-0.5 flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-semibold ${
                        isToday
                          ? 'bg-navy text-white'
                          : has
                            ? 'text-navy'
                            : 'text-slate-400'
                      }`}
                    >
                      {cell.dayNo}
                    </span>
                    {has && (
                      <span className="mt-auto mb-0.5 flex flex-wrap items-center justify-center gap-0.5">
                        {dots.map((ev, di) => (
                          <span
                            key={di}
                            className="h-1.5 w-1.5 rounded-full"
                            style={{ background: eventHex(ev?.tone || kindMeta(ev?.kind).tone) }}
                          />
                        ))}
                        {extra > 0 && (
                          <span className="text-[8px] font-bold leading-none text-slate-400">+{extra}</span>
                        )}
                      </span>
                    )}
                  </button>
                );
              })}
            </motion.div>
          </AnimatePresence>
          <div className="mt-3 border-t border-slate-100 pt-3">
            <Legend />
          </div>
        </div>

        {/* Agenda */}
        <div className="flex min-w-0 flex-col px-4 py-4">
          <div className="mb-2 flex items-center justify-between gap-2">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">{agendaLabel}</p>
            {selectedKey && (
              <button
                type="button"
                onClick={() => setSelectedKey(null)}
                className="text-[10px] font-semibold text-clinic-700 transition hover:text-clinic-800"
              >
                Clear
              </button>
            )}
          </div>
          <div className="max-h-[25rem] space-y-2 overflow-y-auto pr-1">
            {agenda.length ? (
              agenda.map((ev, i) => <AgendaRow key={`${ev?.date}-${ev?.ref || ev?.title || i}`} event={ev} />)
            ) : (
              <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50/50 px-3 py-6 text-center">
                <CalendarClock className="mx-auto h-5 w-5 text-slate-300" />
                <p className="mt-1.5 text-[11px] text-slate-400">
                  {selectedKey ? 'No events on this day.' : 'No upcoming events scheduled.'}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </motion.section>
  );
}
