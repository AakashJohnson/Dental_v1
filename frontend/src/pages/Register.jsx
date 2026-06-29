import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { User, Mail, Lock, Building2, UserPlus, Loader2, ArrowRight, ShieldCheck } from 'lucide-react';
import { ToothIcon } from '../components/icons/Tooth.jsx';
import { Atmosphere } from '../components/public/Atmosphere.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { FloatingSparkles } from '../components/public/FloatingSparkles.jsx';

// Self-registration is limited to applicant / college roles (backend enforces this).
const ROLES = [
  { value: 'applicant', label: 'Applicant / Trust' },
  { value: 'college', label: 'Dental College' },
];

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    organizationName: '',
    role: 'applicant',
  });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    if (form.password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    setSubmitting(true);
    try {
      await register({ ...form, name: form.name.trim(), email: form.email.trim() });
      navigate('/', { replace: true });
    } catch (err) {
      setError(err.message || 'Registration failed.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="relative flex min-h-[calc(100vh-3rem)] items-center justify-center overflow-hidden surface-mesh px-6 py-16">
      <div className="absolute inset-0 grid-light pointer-events-none" />
      <div className="absolute inset-0 tooth-bg opacity-15" />
      <Atmosphere variant="light" />
      <div className="pointer-events-none absolute top-10 left-1/4 h-72 w-72 rounded-full bg-clinic/10 blur-xl float-slow" />
      <div className="pointer-events-none absolute bottom-10 right-10 h-56 w-56 rounded-full bg-azure/8 blur-xl float-slower" />
      <FloatingSparkles count={8} dotCount={4} />

      <div className="relative w-full max-w-md">
        <div className="mb-6 flex flex-col items-center text-center">
          <span className="mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-clinic to-azure shadow-lift transition-transform duration-300 hover:scale-110 hover:rotate-3">
            <ToothIcon className="h-6 w-6 text-white" />
          </span>
          <h1 className="font-display text-2xl text-navy">Create your account</h1>
          <p className="mt-1 text-sm text-slate-500">Register to file applications &amp; track approvals.</p>
        </div>

        <form onSubmit={handleSubmit} className="glass-card space-y-4 p-6">
          {error && (
            <div className="rounded-xl border border-coral/30 bg-coral/10 px-3 py-2.5 text-sm text-coral-dark">
              {error}
            </div>
          )}

          <Field icon={User} label="Full name">
            <input
              required
              value={form.name}
              onChange={set('name')}
              placeholder="Dr. Aakash Sharma"
              className="w-full bg-transparent text-sm text-navy placeholder:text-slate-400 focus:outline-none"
            />
          </Field>

          <Field icon={Building2} label="Organisation (optional)">
            <input
              value={form.organizationName}
              onChange={set('organizationName')}
              placeholder="Bharat Dental Trust"
              className="w-full bg-transparent text-sm text-navy placeholder:text-slate-400 focus:outline-none"
            />
          </Field>

          <div>
            <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">Register as</span>
            <div className="grid grid-cols-2 gap-2">
              {ROLES.map((r) => (
                <button
                  type="button"
                  key={r.value}
                  onClick={() => setForm((f) => ({ ...f, role: r.value }))}
                  className={
                    'rounded-xl border px-3 py-2.5 text-sm font-medium transition-all duration-300 ' +
                    (form.role === r.value
                      ? 'role-btn-active border-clinic-300 bg-clinic-50 text-clinic-700 shadow-[inset_0_0_0_1px_rgba(79, 70, 229,0.2)]'
                      : 'border-white/70 bg-white/70 text-slate-600 hover:bg-white hover:-translate-y-0.5')
                  }
                >
                  {r.label}
                </button>
              ))}
            </div>
          </div>

          <Field icon={Mail} label="Email">
            <input
              type="email"
              required
              value={form.email}
              onChange={set('email')}
              placeholder="you@example.com"
              className="w-full bg-transparent text-sm text-navy placeholder:text-slate-400 focus:outline-none"
            />
          </Field>

          <Field icon={Lock} label="Password">
            <input
              type="password"
              required
              value={form.password}
              onChange={set('password')}
              placeholder="At least 6 characters"
              className="w-full bg-transparent text-sm text-navy placeholder:text-slate-400 focus:outline-none"
            />
          </Field>

          <button
            type="submit"
            disabled={submitting}
            className="btn-sheen btn-sheen-animated w-full justify-center bg-gradient-to-r from-clinic to-azure-dark px-5 py-3 text-white shadow-[0_14px_30px_rgba(79, 70, 229,0.3)] disabled:opacity-70"
          >
            {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}
            {submitting ? 'Creating account…' : 'Create account'}
          </button>

          <p className="text-center text-sm text-slate-500">
            Already registered?{' '}
            <Link to="/login" className="font-semibold text-clinic-700 hover:text-clinic-600">
              Sign in <ArrowRight className="inline h-3.5 w-3.5" />
            </Link>
          </p>
        </form>

        <p className="mt-4 flex items-center justify-center gap-1.5 text-center text-xs text-slate-400">
          <ShieldCheck className="h-3.5 w-3.5 text-clinic-500" /> Your data is protected under the DPDP Act 2023
        </p>
      </div>
    </section>
  );
}

function Field({ icon: Icon, label, children }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">{label}</span>
      <span className="register-field flex items-center gap-2.5 rounded-xl border border-white/70 bg-white/70 px-3.5 py-3 shadow-sm transition focus-within:border-clinic-300 focus-within:ring-2 focus-within:ring-clinic/20">
        <Icon className="register-field-icon h-4 w-4 flex-shrink-0 text-clinic-500 transition-all duration-250" />
        {children}
      </span>
    </label>
  );
}
