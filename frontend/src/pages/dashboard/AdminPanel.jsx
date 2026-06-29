import { useEffect, useState } from 'react';
import { Users, ScrollText, Loader2, Power, Shield, Activity, Eye, Trash2, AlertTriangle, CheckCircle2, UserCheck } from 'lucide-react';
import { PageTitle } from './DashboardLayout.jsx';
import { Spinner } from './ui.jsx';
import { roleLabel } from '../../lib/roles.js';
import { listUsers, setUserStatus, getAuditLogs, cleanupAllData } from '../../api/adminApi.js';
import ObserverAssignment from '../../components/dashboard/ObserverAssignment.jsx';
import TeamAssignment from '../../components/dashboard/TeamAssignment.jsx';

export default function AdminPanel() {
  const [tab, setTab] = useState('users');
  return (
    <div>
      <PageTitle title="Admin command centre" subtitle="User management, virtual-observer allocation & immutable audit trail." />
      <div className="mb-5 inline-flex rounded-2xl border border-white/10 bg-white/[0.04] p-1 backdrop-blur-sm">
        <TabBtn active={tab === 'users'} onClick={() => setTab('users')} icon={Users} label="Users" />
        <TabBtn active={tab === 'teams'} onClick={() => setTab('teams')} icon={UserCheck} label="Inspection teams" />
        <TabBtn active={tab === 'observers'} onClick={() => setTab('observers')} icon={Eye} label="Observers" />
        <TabBtn active={tab === 'audit'} onClick={() => setTab('audit')} icon={ScrollText} label="Audit logs" />
        <TabBtn active={tab === 'reset'} onClick={() => setTab('reset')} icon={Trash2} label="Reset data" />
      </div>
      {tab === 'users' && <UsersTab />}
      {tab === 'teams' && <TeamAssignment />}
      {tab === 'observers' && <ObserverAssignment />}
      {tab === 'audit' && <AuditTab />}
      {tab === 'reset' && <ResetTab />}
    </div>
  );
}

function TabBtn({ active, onClick, icon: Icon, label }) {
  return (
    <button
      onClick={onClick}
      className={
        'inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-medium transition-all duration-200 ' +
        (active
          ? 'bg-gradient-to-r from-clinic/20 to-azure/15 text-clinic-400 shadow-[0_0_12px_rgba(79, 70, 229,0.15)] border border-clinic/20'
          : 'text-white/45 hover:text-white/70 hover:bg-white/[0.06] border border-transparent')
      }
    >
      <Icon className="h-4 w-4" /> {label}
    </button>
  );
}

function UsersTab() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState('');

  async function refresh() {
    setLoading(true);
    try {
      const data = await listUsers({ limit: 50 });
      setUsers(data?.items || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => { refresh(); }, []);

  async function toggle(u) {
    setBusyId(u._id);
    try {
      await setUserStatus(u._id, !u.isActive);
      await refresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  }

  if (loading) return <Spinner />;
  return (
    <div className="glass-card overflow-hidden">
      {error && <div className="border-b border-coral/20 bg-coral/10 px-4 py-2.5 text-sm text-coral-dark">{error}</div>}
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-white/10 text-left text-[11px] uppercase tracking-wider text-white/40">
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Email</th>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u._id} className="border-b border-white/[0.06] last:border-0 transition-all duration-200 hover:bg-white/[0.04]">
                <td className="px-4 py-3 font-medium text-white">{u.name}</td>
                <td className="px-4 py-3 text-white/60">{u.email}</td>
                <td className="px-4 py-3">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.06] px-2.5 py-0.5 text-[11px] font-semibold text-white/70">
                    <Shield className="h-3 w-3" />
                    {roleLabel(u.role)}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${u.isActive ? 'bg-emerald-500/15 text-emerald-400' : 'bg-white/[0.06] text-white/40'}`}>
                    <span className="relative flex h-1.5 w-1.5">
                      {u.isActive && <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-50" />}
                      <span className={`relative inline-flex h-1.5 w-1.5 rounded-full ${u.isActive ? 'bg-emerald-400' : 'bg-white/30'}`} />
                    </span>
                    {u.isActive ? 'Active' : 'Inactive'}
                  </span>
                </td>
                <td className="px-4 py-3 text-right">
                  <button onClick={() => toggle(u)} disabled={busyId === u._id} className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1.5 text-xs font-semibold text-white/60 transition-all duration-200 hover:bg-white/[0.08] hover:border-white/20 hover:text-white disabled:opacity-60">
                    {busyId === u._id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Power className="h-3.5 w-3.5" />}
                    {u.isActive ? 'Deactivate' : 'Activate'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function AuditTab() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getAuditLogs({ limit: 60 })
      .then((d) => setLogs(d?.items || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <Spinner />;
  if (logs.length === 0) return <p className="glass-card px-5 py-8 text-center text-sm text-slate-500">No audit entries yet.</p>;

  return (
    <div className="glass-card overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-white/10 text-left text-[11px] uppercase tracking-wider text-white/40">
              <th className="px-4 py-3">When</th>
              <th className="px-4 py-3">Action</th>
              <th className="px-4 py-3">Entity</th>
              <th className="px-4 py-3">Actor role</th>
            </tr>
          </thead>
          <tbody>
            {logs.map((l) => (
              <tr key={l._id} className="border-b border-white/[0.06] last:border-0 transition-all duration-200 hover:bg-white/[0.04]">
                <td className="px-4 py-3 font-mono text-xs text-white/50">{new Date(l.createdAt).toLocaleString()}</td>
                <td className="px-4 py-3">
                  <span className="inline-flex items-center gap-1.5 rounded-lg bg-white/[0.06] px-2 py-0.5 font-mono text-xs text-clinic-400">
                    <Activity className="h-3 w-3" />
                    {l.action}
                  </span>
                </td>
                <td className="px-4 py-3 text-white/60">{l.entityType}</td>
                <td className="px-4 py-3">
                  <span className="inline-flex items-center gap-1 rounded-full bg-white/[0.06] px-2 py-0.5 text-[11px] font-semibold text-white/60">
                    <Shield className="h-3 w-3" />
                    {l.actorRole ? roleLabel(l.actorRole) : '—'}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ── Reset data tab ────────────────────────────────────────────────────────
function ResetTab() {
  const [busy, setBusy] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [results, setResults] = useState(null);
  const [error, setError] = useState('');

  async function handleReset() {
    setBusy(true);
    setError('');
    try {
      const data = await cleanupAllData();
      setResults(data);
      setConfirmed(false);
    } catch (err) {
      setError(err.message || 'Cleanup failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="max-w-xl">
      <div className="glass-card p-6">
        <div className="mb-4 flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-red-500/20 text-red-400">
            <Trash2 className="h-5 w-5" />
          </span>
          <div>
            <h3 className="font-display text-lg text-white">Reset all application data</h3>
            <p className="text-xs text-white/50">Delete all applications, documents, inspections, proformas, and counters from MongoDB.</p>
          </div>
        </div>

        <div className="mb-4 rounded-xl border border-amber-500/20 bg-amber-500/10 p-3">
          <p className="flex items-start gap-2 text-xs text-amber-300">
            <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0" />
            <span>
              <strong>This action is irreversible.</strong> It will permanently delete all applications, uploaded documents,
              inspection sessions, proformas, video analyses, audit logs, and sequence counters.
              <br /><br />
              <strong>Preserved:</strong> Users, colleges, document types, workflows, regulations, and all master/reference data.
            </span>
          </p>
        </div>

        {results && (
          <div className="mb-4 rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-3">
            <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-emerald-400">
              <CheckCircle2 className="h-4 w-4" /> Cleanup complete
            </p>
            <div className="grid grid-cols-2 gap-1 text-xs">
              {Object.entries(results).map(([key, count]) => (
                <div key={key} className="flex items-center justify-between rounded-lg bg-white/[0.04] px-2.5 py-1.5">
                  <span className="text-white/60">{key}</span>
                  <span className="font-mono font-semibold text-emerald-400">{count} deleted</span>
                </div>
              ))}
            </div>
            <p className="mt-2 text-[11px] text-white/40">Refresh the page or navigate to Applications / Inspections to see the clean state.</p>
          </div>
        )}

        {error && (
          <div className="mb-4 rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-xs text-red-400">
            <AlertTriangle className="mr-1.5 inline h-3.5 w-3.5" /> {error}
          </div>
        )}

        {!confirmed ? (
          <button
            type="button"
            onClick={() => setConfirmed(true)}
            className="inline-flex items-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-5 py-3 text-sm font-semibold text-red-400 transition-all duration-200 hover:bg-red-500/20 hover:border-red-500/50"
          >
            <Trash2 className="h-4 w-4" /> Reset all data
          </button>
        ) : (
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleReset}
              disabled={busy}
              className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-red-600/30 transition-all duration-200 hover:bg-red-700 disabled:opacity-60"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
              {busy ? 'Deleting…' : 'Yes, delete everything'}
            </button>
            <button
              type="button"
              onClick={() => setConfirmed(false)}
              disabled={busy}
              className="rounded-xl border border-white/10 px-4 py-3 text-sm font-medium text-white/60 transition hover:bg-white/[0.06]"
            >
              Cancel
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

