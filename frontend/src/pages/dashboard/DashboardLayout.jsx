import { Link, NavLink, Outlet, useNavigate, useLocation } from 'react-router-dom';
import * as Icons from '../../lib/icons.js';
import {
  LogOut, Home, ChevronRight, Stethoscope, ShieldCheck, ClipboardList,
  Activity, Microscope, HeartPulse, Syringe, Cross, Sparkles,
} from 'lucide-react';
import { useState, useMemo, useCallback } from 'react';
import { ToothIcon } from '../../components/icons/Tooth.jsx';
import Threads from '../../components/Threads.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { navForRole, roleLabel, roleColor } from '../../lib/roles.js';
import { cn } from '../../lib/cn.js';
import { CommandPalette, useCommandK } from '../../design-system/index.js';

export default function DashboardLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileNav, setMobileNav] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const items = navForRole(user?.role);
  const accent = roleColor(user?.role);
  const openCmd = useCallback(() => setCmdOpen(true), []);
  useCommandK(openCmd);

  const greeting = useMemo(() => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
  }, []);

  function handleLogout() {
    logout();
    navigate('/login', { replace: true });
  }

  return (
    <div className="dashboard-shell h-screen overflow-hidden" style={{ '--role-accent': accent }}>
      <div className="dashboard-backdrop" aria-hidden="true">
        <span className="dashboard-aurora" />
        <span className="dashboard-orb dashboard-orb-one" />
        <span className="dashboard-orb dashboard-orb-two" />
        <span className="dashboard-orb dashboard-orb-three" />
        <div className="dashboard-threads">
          <Threads
            color={[0.08235294117647059, 0.7215686274509804, 0.6509803921568628]}
            amplitude={2.4}
            distance={0}
            enableMouseInteraction={false}
          />
        </div>
        <span className="dashboard-light-wave" />
        <span className="dashboard-accent-ring" />
        <span className="dashboard-dental-visual" />
        {/* Floating dental vector icons */}
        <span className="dashboard-float-icon dashboard-float-icon-1"><ToothIcon className="h-full w-full" /></span>
        <span className="dashboard-float-icon dashboard-float-icon-2"><Stethoscope className="h-full w-full" /></span>
        <span className="dashboard-float-icon dashboard-float-icon-3"><ShieldCheck className="h-full w-full" /></span>
        <span className="dashboard-float-icon dashboard-float-icon-4"><ClipboardList className="h-full w-full" /></span>
        <span className="dashboard-float-icon dashboard-float-icon-5"><Activity className="h-full w-full" /></span>
        <span className="dashboard-float-icon dashboard-float-icon-6"><Microscope className="h-full w-full" /></span>
        <span className="dashboard-float-icon dashboard-float-icon-7"><HeartPulse className="h-full w-full" /></span>
        <span className="dashboard-float-icon dashboard-float-icon-8"><Syringe className="h-full w-full" /></span>
        <span className="dashboard-float-icon dashboard-float-icon-9"><Cross className="h-full w-full" /></span>
        {/* Floating sparkle particles */}
        <span className="dashboard-sparkle" />
        <span className="dashboard-sparkle" />
        <span className="dashboard-sparkle" />
        <span className="dashboard-sparkle" />
        <span className="dashboard-sparkle" />
        <span className="dashboard-sparkle" />
      </div>
      {/* ── Sidebar ── */}
      <aside
        className={cn(
          'dashboard-sidebar fixed inset-y-0 left-0 z-40 w-64 transform transition-transform lg:translate-x-0',
          mobileNav ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        <div className="flex h-full flex-col">
          <Link to="/" className="dashboard-brand flex items-center gap-3 px-5 py-5">
            <span className="dashboard-brand-icon grid h-10 w-10 place-items-center rounded-2xl">
              <ToothIcon className="h-5 w-5 text-white" />
            </span>
            <span className="leading-none">
              <span className="block font-display text-lg text-navy">DCI portal</span>
              <span className="mt-1 block text-[9px] font-semibold uppercase tracking-[0.22em] text-slate-400">Command center</span>
            </span>
          </Link>

          <div className="mx-5 border-t border-clinic-100 pt-4">
            <img src="/anuvadini.webp" alt="Anuvadini — AI with Human in Loop" width="786" height="317" className="h-9 w-auto" />
          </div>

          <div className="mx-4 mt-4 rounded-2xl border border-clinic-100 bg-clinic-50/50 p-3 backdrop-blur-sm">
            <div className="flex items-center gap-2">
              <span className="relative flex h-2.5 w-2.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-clinic-400 opacity-60" />
                <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-clinic-500" />
              </span>
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500">System operational</p>
            </div>
            <p className="mt-2 truncate text-xs font-semibold text-navy">
              <Sparkles className="inline h-3 w-3 mr-1" style={{ color: accent }} />
              {roleLabel(user?.role)} workspace
            </p>
          </div>

          <nav className="min-h-0 flex-1 space-y-1.5 overflow-y-auto px-3 py-5">
            {items.map((item) => {
              const Icon = Icons[item.icon] || Icons.Circle;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={() => setMobileNav(false)}
                  className={({ isActive }) =>
                    cn(
                      'dashboard-nav-link flex items-center gap-3 rounded-2xl px-3 py-3 text-sm font-medium transition',
                      isActive ? 'is-active text-navy' : 'text-slate-500 hover:bg-clinic-50 hover:text-navy'
                    )
                  }
                >
                  <span className="dashboard-nav-icon grid h-8 w-8 place-items-center rounded-xl"><Icon className="h-4 w-4" /></span>
                  {item.label}
                </NavLink>
              );
            })}
          </nav>

          <div className="flex-shrink-0 border-t border-clinic-100 px-3 py-3">
            <Link to="/" className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-500 transition hover:bg-clinic-50 hover:text-navy">
              <Home className="h-4 w-4" /> Back to site
            </Link>
            <button
              onClick={handleLogout}
              className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-500 transition hover:bg-coral/10 hover:text-coral-dark"
            >
              <LogOut className="h-4 w-4" /> Logout
            </button>
          </div>
        </div>
      </aside>

      {mobileNav && <div className="fixed inset-0 z-30 bg-navy/30 lg:hidden" onClick={() => setMobileNav(false)} />}

      {/* ── Main ── */}
      <div className="relative z-10 flex h-screen min-w-0 flex-col lg:ml-64">
        <header className="dashboard-header relative flex items-center gap-3 px-4 py-3 sm:px-6">
          <div className="absolute inset-x-0 bottom-0 h-px" style={{ background: `linear-gradient(90deg, transparent, color-mix(in srgb, ${accent} 40%, transparent), transparent)` }} />
          <button className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 lg:hidden" onClick={() => setMobileNav((v) => !v)} aria-label="menu">
            <Icons.Menu className="h-5 w-5" />
          </button>
          <div className="min-w-0">
            <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-slate-400">
              <span className="relative flex h-1.5 w-1.5 inline-flex mr-1.5 align-middle">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-500 opacity-75" />
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-red-500" />
              </span>
              Live operations workspace
            </p>
            <p className="truncate font-display text-lg text-navy">{greeting}, <span style={{ color: `color-mix(in srgb, ${accent} 80%, #1E1B4B)` }}>{user?.name}</span></p>
          </div>
          <div className="ml-auto flex items-center gap-2 sm:gap-3">
            {/* Command palette trigger (⌘K) */}
            <button
              type="button"
              onClick={openCmd}
              className="hidden items-center gap-2 rounded-xl border border-slate-200 bg-white/70 px-3 py-2 text-xs text-slate-400 transition hover:border-clinic-300 hover:bg-white hover:text-slate-600 md:flex"
            >
              <Icons.Search className="h-3.5 w-3.5" />
              <span>Search anything…</span>
              <kbd className="ml-4 rounded border border-slate-200 bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-500">⌘K</kbd>
            </button>
            <button type="button" className="relative grid h-9 w-9 place-items-center rounded-xl border border-slate-200 bg-white/70 text-slate-500 transition hover:border-clinic-300 hover:bg-white hover:text-navy" aria-label="notifications">
              <Icons.Bell className="h-4 w-4" />
              <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-coral shadow-[0_0_8px_rgba(251,113,133,0.8)]" />
            </button>
            <span
              className="dashboard-role-badge inline-flex max-w-[9rem] items-center gap-2 rounded-full px-2.5 py-1.5 text-xs font-semibold text-white sm:max-w-none sm:px-3"
              style={{ background: `linear-gradient(135deg, ${accent}, ${accent}cc)` }}
            >
              <span className="relative flex h-1.5 w-1.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-white opacity-60" />
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-white" />
              </span>
              <span className="truncate">{roleLabel(user?.role)}</span>
            </span>
          </div>
        </header>

        <main className="dashboard-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-6 sm:px-6 lg:px-8">
          <div className="dashboard-content mx-auto max-w-[1600px]" key={location.pathname}>
            <Outlet />
          </div>
        </main>
      </div>

      <CommandPalette open={cmdOpen} onClose={() => setCmdOpen(false)} user={user} />
    </div>
  );
}

// Small shared breadcrumb-style page heading used by dashboard pages.
export function PageTitle({ title, subtitle, action }) {
  return (
    <div className="dashboard-page-title mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="relative pl-5">
        <span className="absolute inset-y-0 left-0 w-1 rounded-full bg-[var(--role-accent)] shadow-[0_0_18px_var(--role-accent),0_0_6px_var(--role-accent)]" />
        <div className="mb-1.5 flex items-center gap-2">
          <span className="relative flex h-1.5 w-1.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[var(--role-accent)] opacity-70" />
            <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-[var(--role-accent)]" />
          </span>
          <p className="text-[9px] font-bold uppercase tracking-[0.22em] text-slate-400">Live command view</p>
        </div>
        <h1 className="font-display text-2xl text-navy sm:text-3xl">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export { ChevronRight };
