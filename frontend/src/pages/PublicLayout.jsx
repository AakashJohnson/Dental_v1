import { Link, NavLink, Outlet, useNavigate, useLocation } from 'react-router-dom';
import {
  ScanEye, Menu, X, ArrowUpRight, LogIn, LogOut, UserCircle2, Sparkles, MapPin,
  Building2, Workflow, ListChecks, Library, ScrollText, BrainCircuit, ClipboardCheck,
  UserPlus, Languages, Compass,
} from 'lucide-react';
import { useState, useEffect } from 'react';
import { cn } from '../lib/cn.js';
import { ToothIcon } from '../components/icons/Tooth.jsx';
import { AuroraBackground } from '../components/public/AuroraBackground.jsx';
import { AnimatedDentalBackdrop } from '../components/public/AnimatedDentalBackdrop.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { FloatingSparkles } from '../components/public/FloatingSparkles.jsx';

const NAV = [
  { to: '/', label: 'Home', end: true },
  { to: '/colleges', label: 'Colleges' },
  { to: '/workflows', label: 'Workflows' },
  { to: '/process', label: 'Process' },
  { to: '/documents', label: 'Documents' },
  { to: '/inspection', label: 'AI Inspection' },
  { to: '/regulations', label: 'Regulations' },
  { to: '/about', label: 'About' },
];

const FOOTER_DISCOVER = [
  { to: '/colleges', label: 'Find a College', icon: Building2 },
  { to: '/workflows', label: '7 Approval Workflows', icon: Workflow },
  { to: '/process', label: 'Approval Process', icon: ListChecks },
  { to: '/documents', label: 'Document Library', icon: Library },
  { to: '/regulations', label: 'DCI Regulations 2006', icon: ScrollText },
];

const FOOTER_INSPECTION = [
  { to: '/inspection', label: 'DantaDrishti Live', icon: ScanEye },
  { to: '/about', label: 'How Detection Works', icon: BrainCircuit },
  { to: '/process', label: 'Inspection Phase', icon: ClipboardCheck },
  { to: '/login', label: 'Officer Portal', icon: LogIn },
  { to: '/register', label: 'Register College', icon: UserPlus },
];

export default function PublicLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const firstName = user?.name?.split(' ')[0] || 'Account';

  // Compact header on scroll
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  function handleLogout() {
    logout();
    setMobileOpen(false);
    navigate('/login', { replace: true });
  }

  return (
    <div className="public-shell relative flex min-h-screen flex-col tooth-bg">
      <AuroraBackground />
      <AnimatedDentalBackdrop />
      <div className="grain-overlay" aria-hidden="true" />
      <header className="sticky top-0 z-30">
        {/* tricolor hairline */}
        <div className="tricolor-bar h-1" />

        {/* GoI utility strip — Government identity + Digital India */}
        <div className="bg-navy text-white text-[11px]">
          <div className="mx-auto flex max-w-[1800px] items-center justify-between gap-3 px-4 py-1.5">
            <div className="flex min-w-0 items-center gap-2">
              <span className="font-devanagari font-medium tracking-wide">भारत सरकार</span>
              <span className="hidden text-white/40 sm:inline">·</span>
              <span className="hidden sm:inline font-medium">Government of India</span>
              <span className="hidden text-white/30 lg:inline">|</span>
              <span className="hidden truncate text-white/65 lg:inline">
                Ministry of Health &amp; Family Welfare · Ministry of Education
              </span>
            </div>
            <div className="flex flex-shrink-0 items-center gap-3">
              <span className="hidden items-center gap-1.5 md:inline-flex">
                <span className="grid h-4 w-4 place-items-center rounded-sm bg-white/90">
                  <span className="grid grid-cols-2 gap-px">
                    <span className="h-1 w-1 rounded-[0.5px] bg-[#ff9933]" />
                    <span className="h-1 w-1 rounded-[0.5px] bg-[#3B82F6]" />
                    <span className="h-1 w-1 rounded-[0.5px] bg-[#138808]" />
                    <span className="h-1 w-1 rounded-[0.5px] bg-gold" />
                  </span>
                </span>
                <span className="leading-none">
                  <span className="block font-bold tracking-wide">Digital India</span>
                  <span className="block text-[8px] uppercase tracking-[0.16em] text-white/55">Power To Empower</span>
                </span>
              </span>
              <span className="hidden text-white/30 lg:inline">|</span>
              <span className="hidden items-center gap-1 rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-semibold lg:inline-flex">
                <span className="font-display text-gold">AI</span> for a New India
              </span>
            </div>
          </div>
        </div>

        {/* Main header — frosted glass bar with gradient border */}
        <div className={cn('relative border-b border-white/60 bg-white/85 shadow-glass backdrop-blur-md header-gradient-border transition-all duration-300', scrolled && 'header-scrolled')}>
          <div className="mx-auto flex max-w-[1800px] items-center gap-3 px-4 py-2 xl:gap-4">
            <Link to="/" className="flex flex-shrink-0 items-center gap-3" aria-label="Home">
              <img src="/moa.webp" alt="Government of India" width="600" height="204" className="h-11 w-auto" />
              <span className="hidden h-8 w-px bg-slate-200 md:block" aria-hidden />
              <img src="/anuvadini.webp" alt="Anuvadini — AI with Human in Loop" width="786" height="317" className="hidden h-9 w-auto sm:block" />
              <span className="hidden h-8 w-px bg-slate-200 md:block" aria-hidden />
              <span className="flex items-center gap-2">
                {/* Logo with glow effect */}
                <span className="header-logo-icon relative grid h-10 w-10 place-items-center rounded-xl shadow-lg transition-transform duration-300 hover:scale-110 hover:rotate-3" style={{ background: 'linear-gradient(135deg, #4F46E5, #3B82F6)' }}>
                  <ToothIcon className="h-5 w-5 text-white" />
                  <span className="absolute inset-0 rounded-xl opacity-0 transition-opacity duration-300 hover:opacity-100" style={{ boxShadow: '0 0 20px rgba(79, 70, 229,0.6), inset 0 0 10px rgba(255,255,255,0.2)' }} />
                </span>
                <span className="hidden leading-none sm:block">
                  <span className="block font-display text-lg text-navy">DCI portal</span>
                  <span className="block text-[10px] uppercase tracking-[0.18em] text-clinic-600">DCI Approval Portal</span>
                </span>
              </span>
            </Link>

            <nav className="hidden min-w-0 flex-1 items-center justify-center gap-0.5 lg:flex">
              {NAV.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    cn(
                      'nav-link-animated relative whitespace-nowrap rounded-full px-3 py-1.5 text-[13px] font-medium transition-all xl:text-sm',
                      isActive
                        ? 'bg-gradient-to-r from-clinic-50 to-azure/10 font-bold text-clinic-700 shadow-[inset_0_0_0_1px_rgba(79, 70, 229,0.25)]'
                        : 'text-slate-600 hover:bg-slate-100/80 hover:text-navy'
                    )
                  }
                >
                  {item.label}
                </NavLink>
              ))}
            </nav>

            <div className="ml-auto flex flex-shrink-0 items-center gap-2 lg:ml-0">
              {user ? (
                <div className="hidden items-center gap-2 md:flex">
                  <Link
                    to="/dashboard"
                    className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-clinic-50 to-azure/10 px-3 py-1.5 text-sm font-semibold text-clinic-700 shadow-sm transition hover:shadow-md hover:-translate-y-0.5"
                  >
                    <UserCircle2 className="h-4 w-4" /> {firstName}
                  </Link>
                  <button
                    onClick={handleLogout}
                    className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white/80 px-3 py-1.5 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-navy hover:-translate-y-0.5"
                  >
                    <LogOut className="h-4 w-4" /> Logout
                  </button>
                </div>
              ) : (
                <Link
                  to="/login"
                  className="hidden items-center gap-1.5 rounded-full border border-clinic-200/70 bg-white/80 px-4 py-2 text-sm font-semibold text-clinic-700 shadow-sm transition hover:-translate-y-0.5 hover:bg-clinic-50 hover:shadow-md md:inline-flex"
                >
                  <LogIn className="h-4 w-4" /> Login
                </Link>
              )}
              <Link
                to="/inspection"
                className="btn-sheen btn-sheen-animated btn-glow-pulse hidden bg-gradient-to-r from-coral to-coral-dark px-4 py-2 text-sm text-white shadow-[0_8px_24px_rgba(251,113,133,0.35)] transition hover:shadow-[0_14px_32px_rgba(251,113,133,0.45)] md:inline-flex"
                style={{ '--btn-glow-color': 'rgba(251,113,133,0.3)' }}
              >
                <ScanEye className="h-4 w-4" /> Launch DantaDrishti
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
              <button
                className="rounded-xl p-2 text-navy hover:bg-slate-100 lg:hidden"
                onClick={() => setMobileOpen((v) => !v)}
                aria-label="menu"
              >
                {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
              </button>
            </div>
          </div>

          {mobileOpen && (
            <div className="mobile-menu-enter max-h-[calc(100dvh-7rem)] overflow-y-auto border-t border-slate-100 bg-white/95 px-4 py-2 backdrop-blur lg:hidden">
              {NAV.map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  className="block rounded-xl px-3 py-2 text-sm text-slate-600 transition hover:bg-clinic-50 hover:text-clinic-700"
                  onClick={() => setMobileOpen(false)}
                >
                  {item.label}
                </Link>
              ))}
              <Link
                to="/inspection"
                onClick={() => setMobileOpen(false)}
                className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-coral to-coral-dark px-4 py-2.5 text-sm font-semibold text-white"
              >
                <ScanEye className="h-4 w-4" /> Launch DantaDrishti
              </Link>
              {user ? (
                <div className="mt-2 flex items-center justify-between gap-2 rounded-xl bg-clinic-50 px-3 py-2.5">
                  <Link to="/dashboard" onClick={() => setMobileOpen(false)} className="inline-flex items-center gap-1.5 text-sm font-semibold text-clinic-700">
                    <UserCircle2 className="h-4 w-4" /> {firstName}
                  </Link>
                  <button
                    onClick={handleLogout}
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-navy"
                  >
                    <LogOut className="h-4 w-4" /> Logout
                  </button>
                </div>
              ) : (
                <Link
                  to="/login"
                  onClick={() => setMobileOpen(false)}
                  className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-clinic-200 bg-white px-4 py-2.5 text-sm font-semibold text-clinic-700"
                >
                  <LogIn className="h-4 w-4" /> Login
                </Link>
              )}
            </div>
          )}
        </div>
      </header>

      <main className="relative flex-1 public-page-enter" key={location.pathname}>
        <Outlet />
      </main>

      {/* ── Footer ── */}
      <footer className="relative z-10 mt-16 overflow-hidden text-white" style={{ background: 'linear-gradient(160deg, #071428 0%, #0A2E2B 40%, #0D1E38 100%)' }}>
        {/* Decorative elements */}
        <div className="absolute inset-0 dot-grid opacity-35" />
        <div className="absolute inset-0 neural-bg opacity-12" />
        <FloatingSparkles count={8} dotCount={4} />
        <div className="pointer-events-none absolute -left-20 top-0 h-80 w-80 rounded-full bg-clinic/18 blur-xl" />
        <div className="pointer-events-none absolute -right-16 bottom-0 h-80 w-80 rounded-full bg-azure/15 blur-xl" />
        <div className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-96 w-96 rounded-full bg-iris/8 blur-xl" />

        {/* Top glowing border */}
        <div className="absolute inset-x-0 top-0 h-px" style={{ background: 'linear-gradient(90deg, transparent, rgba(79, 70, 229,0.5), rgba(59, 130, 246,0.3), rgba(79, 70, 229,0.5), transparent)' }} />

        <div className="relative mx-auto max-w-7xl px-6 py-14">
          <div className="grid gap-10 sm:grid-cols-2 md:grid-cols-4">
            {/* Brand column */}
            <div className="md:col-span-1">
              <div className="mb-5 flex items-center gap-3">
                <span
                  className="relative grid h-10 w-10 place-items-center rounded-xl shadow-lg"
                  style={{ background: 'linear-gradient(135deg, #4F46E5, #3B82F6)', boxShadow: '0 8px 24px rgba(79, 70, 229,0.4)' }}
                >
                  <ToothIcon className="h-5 w-5 text-white" />
                </span>
                <span>
                  <span className="block font-display text-xl text-white">DCI portal</span>
                  <span className="block text-[10px] uppercase tracking-widest text-clinic-300">DCI Portal</span>
                </span>
              </div>
              <p className="mb-5 text-xs leading-relaxed text-slate-400">
                Dental Council of India — Digital Approval &amp; AI-Inspection Portal, Ministry of Health &amp; Family Welfare, Government of India.
              </p>
              {/* Tricolor accent */}
              <div className="flex items-center gap-1.5">
                <span className="h-1.5 w-8 rounded-full" style={{ background: '#FF9933' }} />
                <span className="h-1.5 w-8 rounded-full bg-white/70" />
                <span className="h-1.5 w-8 rounded-full" style={{ background: '#138808' }} />
              </div>
              {/* Live badge */}
              <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-clinic/25 bg-clinic/10 px-3 py-1.5">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-clinic-400" />
                <span className="text-[10px] font-bold uppercase tracking-widest text-clinic-300">System Live</span>
              </div>
            </div>

            {/* Discover */}
            <div>
              <p className="mb-4 flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.2em] text-clinic-400">
                <Compass className="h-3.5 w-3.5" /> Discover
              </p>
              <ul className="space-y-2.5">
                {FOOTER_DISCOVER.map((l) => {
                  const Icon = l.icon;
                  return (
                  <li key={l.to}>
                    <Link
                      to={l.to}
                      className="footer-link-glow group inline-flex items-center gap-2 text-sm text-slate-400 transition-all hover:text-gold"
                      data-tone="teal"
                    >
                      <Icon className="h-4 w-4 text-clinic-500/70 transition-all duration-200 group-hover:text-gold group-hover:scale-110" />
                      {l.label}
                    </Link>
                  </li>
                  );
                })}
              </ul>
            </div>

            {/* AI Inspection */}
            <div>
              <p className="mb-4 flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.2em] text-coral/70">
                <ScanEye className="h-3.5 w-3.5" /> AI Inspection
              </p>
              <ul className="space-y-2.5">
                {FOOTER_INSPECTION.map((l) => {
                  const Icon = l.icon;
                  return (
                  <li key={l.to}>
                    <Link
                      to={l.to}
                      className="footer-link-glow group inline-flex items-center gap-2 text-sm text-slate-400 transition-all hover:text-coral"
                      data-tone="coral"
                    >
                      <Icon className="h-4 w-4 text-coral/50 transition-all duration-200 group-hover:text-coral group-hover:scale-110" />
                      {l.label}
                    </Link>
                  </li>
                  );
                })}
              </ul>
            </div>

            {/* Languages + Contact */}
            <div>
              <p className="mb-4 flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.2em] text-gold/70">
                <Languages className="h-3.5 w-3.5" /> Languages
              </p>
              <div className="mb-5 grid grid-cols-3 gap-1.5">
                {['हिन्दी', 'தமிழ்', 'తెలుగు', 'ಕನ್ನಡ', 'मराठी', 'বাংলা', 'ગુજરાતી', 'മലയാളം', 'English'].map((lang) => (
                  <span key={lang} className="rounded-lg border border-white/8 bg-white/5 px-1.5 py-1 text-center text-[11px] text-white/60 transition-all hover:bg-white/10 hover:text-white/85 cursor-default">
                    {lang}
                  </span>
                ))}
              </div>
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <Sparkles className="h-3.5 w-3.5 text-clinic-500" />
                  <span>AI for a New India</span>
                </div>
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <MapPin className="h-3.5 w-3.5 text-coral/60" />
                  <span>New Delhi, India</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom bar */}
        <div className="relative border-t border-white/8">
          <div className="absolute inset-x-0 top-0 h-px" style={{ background: 'linear-gradient(90deg, transparent, rgba(79, 70, 229,0.2), transparent)' }} />
          <div className="mx-auto max-w-7xl px-6 py-5">
            <div className="flex flex-col items-center justify-between gap-3 sm:flex-row">
              <p className="font-devanagari text-sm text-gold/80">
                दन्तः स्वास्थ्यस्य मूलम् — <span className="text-white/50 text-xs">Healthy teeth, healthy life.</span>
              </p>
              <p className="text-xs text-slate-500 text-center sm:text-right">
                © {new Date().getFullYear()} Dental Council of India · Ministry of Health &amp; Family Welfare · Government of India
              </p>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
