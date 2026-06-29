import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { FileText, Plus, Send, Loader2, RefreshCw, X, ChevronDown, ChevronUp, CreditCard, Upload, CheckCircle2, SearchCheck, ExternalLink, AlertTriangle, CalendarClock, Gavel, Eye, Sparkles, ArrowRight, Building2, LayoutList, GitBranch, Award, ClipboardList, Search, FileSignature, Stamp, BadgeCheck, Users, ScanLine } from 'lucide-react';
import { PageTitle } from './DashboardLayout.jsx';
import { StatusBadge, EmptyState, Spinner } from './ui.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { CAN_CREATE_APPLICATION } from '../../lib/roles.js';
import { ACTIONS, appAllows, canCreateApplication } from '../../lib/permissions.js';
import {
  listApplications,
  getApplication,
  getApplicationReadiness,
  getApplicationCertificate,
  recordApplicationPayment,
  submitApplication,
  updateApplicationStatus,
  raiseDeficiency,
  submitCommitteeReview,
  issueLoi,
  acceptLoi,
  issuePermission,
  saveMedicalAttachment,
  approveApplication,
  getLoiLetter,
  getPermissionLetter,
} from '../../api/applicationApi.js';
import { uploadApplicationDocument, bulkUploadApplicationDocuments, demoFillDocuments, verifyDocument } from '../../api/documentApi.js';
import { allocateInspection } from '../../api/inspectionApi.js';
import { getProformaByApplication, demoFillProforma, submitProforma } from '../../api/proformaApi.js';
import {
  DecisionBanner,
  SlaChip,
  GatePanel,
  DeficiencyPanel,
  CollegeHistoryPanel,
} from '../../components/dashboard/CaseFilePanels.jsx';
import { ApplicationFlow, CompactApplicationFlow, currentStageLabel, SubmissionToast } from '../../components/dashboard/ApplicationFlow.jsx';
import { ApplicationCardHeader } from '../../components/dashboard/ApplicationCard.jsx';
import { APPLICATION_FLOW, flowPosition } from '../../lib/applicationFlow.js';
import { WORKFLOWS } from '../../lib/data.js';
import { requiredBankGuaranteeLakh } from '../../lib/regulatory.js';
import AiReviewPanel from '../../components/dashboard/AiReviewPanel.jsx';
import MedicalDistanceMap from '../../components/dashboard/MedicalDistanceMap.jsx';
import SeatRequirementChecklist from '../../components/dashboard/SeatRequirementChecklist.jsx';
import ObserverAssignmentPanel from '../../components/dashboard/ObserverAssignmentPanel.jsx';
import { TeamBuilder } from '../../components/dashboard/TeamAssignment.jsx';

// Which workflow role the case is currently waiting on, per state. Drives the
// read-only "Pending with …" chip oversight roles (DCI Admin / Secretariat) see
// INSTEAD of role-specific work buttons (brief §2/§11). Never used to gate work.
const PENDING_OWNER = {
  'Draft': 'Applicant / College',
  'Submitted': 'Case Officer',
  'Under Scrutiny': 'Scrutiny Officer',
  'Inspection Scheduled': 'Case Officer',
  'AI Inspection': 'Assessor',
  'AI + Observer': 'Observer',
  'Assessor Review': 'Assessor',
  'EC Review': 'Expert Committee',
  'Deficiency': 'Applicant / Compliance Officer',
  'Government Decision': 'Government Authority',
  'Letter of Intent': 'Applicant / Government Authority',
  'Letter of Permission': 'Government Authority',
};

export default function Applications() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { applicationId: routeApplicationId } = useParams();
  const role = user?.role;
  // Whole-screen capabilities come from the role's ACTION ownership; per-card
  // action buttons are driven STRICTLY by each application's `allowedActions`
  // (computed server-side / by the demo engine) — never by the role name.
  const canCreate = canCreateApplication(user);
  // Oversight roles (DCI Admin / Secretariat) get a READ-ONLY view: a "Pending
  // with …" indicator instead of role-specific work buttons. They never get a
  // generic status mutation — status only changes through state-machine actions.
  const isOversight = ['dci', 'admin'].includes(role);

  const [apps, setApps] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [openDraftId, setOpenDraftId] = useState(null);
  const [openReviewId, setOpenReviewId] = useState(null);
  const [openCommitteeId, setOpenCommitteeId] = useState(null);
  const [openLoiId, setOpenLoiId] = useState(null);
  const [openAcceptLoiId, setOpenAcceptLoiId] = useState(null);
  const [openPermissionId, setOpenPermissionId] = useState(null);
  const [openTeamId, setOpenTeamId] = useState(null);
  const [openDetailId, setOpenDetailId] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [statusFilter, setStatusFilter] = useState('all'); // all | active | decided | drafts
  const [workflowFilter, setWorkflowFilter] = useState('all');
  const [view, setView] = useState('list'); // list | pipeline
  const [justSubmittedId, setJustSubmittedId] = useState(null); // app._id that was just submitted
  const [justSubmittedNo, setJustSubmittedNo] = useState('');   // applicationNo for the toast
  const [searchQuery, setSearchQuery] = useState('');

  async function refresh() {
    setLoading(true);
    try {
      const data = await listApplications();
      setApps(data || []);
    } catch (err) {
      setError(formatApiError(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    refresh();
  }, []);

  useEffect(() => {
    if (!routeApplicationId) return;
    setView('list');
    setError('');
    setOpenDraftId(null);
    setOpenReviewId(null);
    setOpenCommitteeId(null);
    setOpenDetailId(routeApplicationId);
  }, [routeApplicationId]);

  async function act(id, fn) {
    setBusyId(id);
    setError('');
    try {
      await fn();
      await refresh();
    } catch (err) {
      setError(formatApiError(err));
    } finally {
      setBusyId(null);
    }
  }

  const DECIDED_STATUSES = ['Approved', 'Rejected', 'Letter of Permission'];
  const distinctWorkflows = [...new Set(apps.map((a) => a.workflowKey).filter(Boolean))];
  const matchesStatusGroup = (a) => {
    if (statusFilter === 'drafts') return a.status === 'Draft';
    if (statusFilter === 'decided') return DECIDED_STATUSES.includes(a.status);
    if (statusFilter === 'active') return a.status !== 'Draft' && !DECIDED_STATUSES.includes(a.status);
    return true;
  };
  const matchesSearch = (a) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.trim().toLowerCase();
    const college = a.collegeId && typeof a.collegeId === 'object' ? a.collegeId : null;
    const haystack = [
      a.applicationNo,
      a.status,
      a.purpose,
      a.academicYear,
      a.workflowKey?.replace(/-/g, ' '),
      college?.name,
      college?.city,
      college?.state,
    ].filter(Boolean).join(' ').toLowerCase();
    return q.split(/\s+/).every((word) => haystack.includes(word));
  };
  const filteredApps = apps.filter(
    (a) => matchesStatusGroup(a) && (workflowFilter === 'all' || a.workflowKey === workflowFilter) && matchesSearch(a),
  );
  const routeAppInFilteredList = Boolean(routeApplicationId && filteredApps.some((a) => a._id === routeApplicationId));

  return (
    <div>
      <PageTitle
        title="Applications"
        subtitle="Form I schemes, seat increases, renewals, recognition & compliance."
        action={
          <div className="flex gap-2">
            <button onClick={refresh} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-600 transition hover:border-clinic-300 hover:bg-slate-50">
              <RefreshCw className="h-4 w-4" /> Refresh
            </button>
            {canCreate && (
              <button onClick={() => navigate('/dashboard/applications/new')} className="btn-sheen bg-gradient-to-r from-clinic to-azure-dark px-4 py-2 text-sm text-white">
                <Plus className="h-4 w-4" /> New application
              </button>
            )}
          </div>
        }
      />

      {error && <div className="mb-4 rounded-xl border border-coral/30 bg-coral/10 px-3 py-2.5 text-sm text-coral-dark flex items-center gap-2"><AlertTriangle className="h-4 w-4 flex-shrink-0" />{error}</div>}
      {notice && <div className="mb-4 rounded-xl border border-emerald-300/50 bg-emerald-50 px-3 py-2.5 text-sm text-emerald-700 flex items-center gap-2"><CheckCircle2 className="h-4 w-4 flex-shrink-0" />{notice}</div>}

      {/* Pipeline submission reaction toast */}
      <SubmissionToast
        visible={!!justSubmittedId}
        applicationNo={justSubmittedNo}
        onDismiss={() => { setJustSubmittedId(null); setJustSubmittedNo(''); }}
      />

      {loading ? (
        <Spinner />
      ) : apps.length === 0 ? (
        <EmptyState icon={FileText} title="No applications yet" hint={canCreate ? 'Create your first Form I scheme to get started.' : 'No applications are assigned to your queue.'} />
      ) : (
        <div className="space-y-3">
          {/* Summary stats bar */}
          <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <MiniStatPill label="Total" value={apps.length} accent="#4F46E5" />
            <MiniStatPill label="Active" value={apps.filter(a => !['Draft', 'Approved', 'Rejected'].includes(a.status)).length} accent="#3B82F6" />
            <MiniStatPill label="Approved" value={apps.filter(a => a.status === 'Approved').length} accent="#10B981" />
            <MiniStatPill label="Drafts" value={apps.filter(a => a.status === 'Draft').length} accent="#7C6FF0" />
          </div>

          {/* Your institutions context strip — hidden (not requested) */}
          {/* {['applicant', 'college'].includes(role) && <InstitutionStrip apps={apps} user={user} />} */}

          {/* Filter / sort control bar */}
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <div className="inline-flex flex-wrap items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] p-1">
              {[
                { key: 'all', label: 'All' },
                { key: 'active', label: 'Active' },
                { key: 'decided', label: 'Decided' },
                { key: 'drafts', label: 'Drafts' },
              ].map((g) => (
                <button
                  key={g.key}
                  onClick={() => setStatusFilter(g.key)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all duration-200 ${
                    statusFilter === g.key
                      ? 'bg-gradient-to-r from-clinic to-azure-dark text-white shadow-[0_2px_10px_rgba(79,70,229,0.35)]'
                      : 'text-slate-300 hover:bg-white/[0.08] hover:text-white'
                  }`}
                >
                  {g.label}
                </button>
              ))}
            </div>
            {distinctWorkflows.length > 1 && (
              <select
                value={workflowFilter}
                onChange={(e) => setWorkflowFilter(e.target.value)}
                className="rounded-xl border border-white/10 bg-white/[0.06] px-3 py-2 text-xs font-medium text-white/90 outline-none transition-all duration-200 focus:border-clinic/40 focus:ring-2 focus:ring-clinic/20"
              >
                <option value="all">All workflows</option>
                {distinctWorkflows.map((key) => (
                  <option key={key} value={key}>
                    {WORKFLOWS.find((w) => w.key === key)?.short || key.replace(/-/g, ' ')}
                  </option>
                ))}
              </select>
            )}

            {/* List ↔ Pipeline view toggle */}
            <div className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] p-1">
              {[
                { key: 'list', label: 'List', icon: LayoutList },
                { key: 'pipeline', label: 'Pipeline', icon: GitBranch },
              ].map((v) => (
                <button
                  key={v.key}
                  onClick={() => setView(v.key)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all duration-200 ${
                    view === v.key
                      ? 'bg-gradient-to-r from-clinic to-azure-dark text-white shadow-[0_2px_10px_rgba(79,70,229,0.35)]'
                      : 'text-slate-300 hover:bg-white/[0.08] hover:text-white'
                  }`}
                >
                  <v.icon className="h-3.5 w-3.5" /> {v.label}
                </button>
              ))}
            </div>

            {/* Search input */}
            <div className="relative min-w-[180px] max-w-xs flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-white/35" />
              <input
                id="app-search"
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by number, college, status…"
                className="w-full rounded-xl border border-white/10 bg-white/[0.06] py-2 pl-8 pr-8 text-xs font-medium text-white/90 outline-none transition-all duration-200 placeholder:text-white/30 focus:border-clinic/40 focus:ring-2 focus:ring-clinic/20 focus:bg-white/[0.08]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-0.5 text-white/35 transition hover:text-white/70"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <span className="ml-auto text-xs font-medium text-white/45">
              {filteredApps.length} of {apps.length}
            </span>
          </div>

          {filteredApps.length === 0 ? (
            <div className="rounded-2xl border border-white/10 bg-white/[0.04] px-6 py-10 text-center text-sm text-white/50">
              No applications match the current filters.
            </div>
          ) : null}
          {routeApplicationId && !routeAppInFilteredList && (
            <div className="glass-card p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-navy">Selected application</p>
                  <p className="mt-0.5 font-mono text-[10px] text-slate-400">{routeApplicationId}</p>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('/dashboard/applications')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50"
                >
                  Back to list
                </button>
              </div>
              <ApplicationDetails applicationId={routeApplicationId} justSubmittedId={justSubmittedId} onError={setError} />
            </div>
          )}
          {view === 'pipeline' && filteredApps.length > 0 && <PipelineBoard apps={filteredApps} />}
          {view === 'list' && filteredApps.map((a, idx) => (
            <div key={a._id} className="glass-card group relative overflow-hidden p-4 transition-all duration-300 hover:-translate-y-0.5" style={{ animationDelay: `${idx * 60}ms` }}>
              {/* Neon left accent bar tied to status */}
              <div className="absolute left-0 top-0 bottom-0 w-[3px] rounded-l-[1.5rem] transition-all duration-300 group-hover:w-[4px]" style={{ 
                background: a.status === 'Approved' ? '#10B981' : a.status === 'Rejected' ? '#FB7185' : a.status === 'Draft' ? '#7C6FF0' : '#4F46E5',
                boxShadow: `0 0 12px ${a.status === 'Approved' ? '#10B98140' : a.status === 'Rejected' ? '#FB718540' : a.status === 'Draft' ? '#7C6FF040' : '#4F46E540'}`,
              }} />
              <div className="flex flex-wrap items-start justify-between gap-3">
                <ApplicationCardHeader app={a} role={role} />

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={() => {
                      setError('');
                      setOpenDetailId((current) => current === a._id ? null : a._id);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.06] px-3 py-1.5 text-xs font-semibold text-slate-300 transition-all duration-200 hover:bg-white/[0.12] hover:border-white/20 hover:text-white hover:shadow-[0_0_12px_rgba(79, 70, 229,0.15)]"
                  >
                    <Eye className="h-3.5 w-3.5" /> View details
                    <ArrowRight className="h-3 w-3 opacity-0 transition-all duration-200 -ml-1 group-hover:opacity-60 group-hover:ml-0" />
                  </button>
                  {['Letter of Permission', 'Approved'].includes(a.status) && (
                    <button
                      onClick={async () => {
                        setError('');
                        const win = window.open('', '_blank');
                        try {
                          const { certificateUrl } = await getApplicationCertificate(a._id);
                          if (win) win.location = certificateUrl;
                          else window.location.assign(certificateUrl);
                        } catch (err) {
                          if (win) win.close();
                          setError(formatApiError(err));
                        }
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300/50 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 transition-all duration-200 hover:bg-emerald-100"
                    >
                      <Award className="h-3.5 w-3.5" /> Certificate
                    </button>
                  )}
                  {a.status === 'Draft' && CAN_CREATE_APPLICATION.includes(role) && (
                    <button
                      disabled={busyId === a._id}
                      onClick={() => {
                        setError('');
                        setOpenDraftId((current) => current === a._id ? null : a._id);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-clinic to-clinic-600 px-3 py-1.5 text-xs font-semibold text-white shadow-[0_4px_12px_rgba(79, 70, 229,0.3)] transition-all duration-200 hover:shadow-[0_6px_20px_rgba(79, 70, 229,0.45)] hover:-translate-y-0.5 disabled:opacity-60"
                    >
                      {openDraftId === a._id ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />} Complete draft
                    </button>
                  )}

                  {isOversight && PENDING_OWNER[a.status] && (
                    <span
                      title="Oversight view — DCI Secretariat monitors but does not perform role-specific actions."
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300/60 bg-slate-100/70 px-3 py-1.5 text-xs font-semibold text-slate-600"
                    >
                      <Eye className="h-3.5 w-3.5" /> Pending with {PENDING_OWNER[a.status]}
                    </span>
                  )}

                  {appAllows(a, ACTIONS.SCRUTINY_REVIEW) && (
                    <button
                      onClick={() => {
                        setError('');
                        setOpenReviewId((current) => current === a._id ? null : a._id);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-azure/20 bg-azure/10 px-3 py-1.5 text-xs font-semibold text-azure-dark"
                    >
                      <SearchCheck className="h-3.5 w-3.5" /> Review scrutiny
                    </button>
                  )}

                  {appAllows(a, ACTIONS.INSPECTION_ASSIGN_TEAM) && (
                    <button
                      onClick={() => {
                        setError('');
                        setOpenTeamId((cur) => cur === a._id ? null : a._id);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-clinic-200 bg-clinic-50 px-3 py-1.5 text-xs font-semibold text-clinic-700"
                    >
                      <Users className="h-3.5 w-3.5" /> Assign team &amp; schedule
                    </button>
                  )}
                  {!isOversight && appAllows(a, ACTIONS.INSPECTION_START) && a.status === 'Inspection Scheduled' && (
                    <button
                      disabled={busyId === a._id}
                      onClick={async () => {
                        setError('');
                        setBusyId(a._id);
                        try {
                          // Advance the constituted/scheduled case into AI Inspection
                          // (Inspection Scheduled → AI Inspection) so the pipeline moves on.
                          await updateApplicationStatus(a._id, { status: 'AI Inspection' });
                          setNotice('Inspection started — advanced to AI Inspection.');
                          setTimeout(() => setNotice(''), 4000);
                          refresh();
                        } catch (err) { setError(formatApiError(err)); }
                        finally { setBusyId(null); }
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-azure/20 bg-azure/10 px-3 py-1.5 text-xs font-semibold text-azure-dark disabled:opacity-50"
                    >
                      {busyId === a._id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ScanLine className="h-3.5 w-3.5" />} Start AI inspection
                    </button>
                  )}
                  {appAllows(a, ACTIONS.LOI_ISSUE) && a.status === 'Government Decision' && (
                    <button
                      onClick={() => {
                        setError('');
                        setOpenLoiId((cur) => cur === a._id ? null : a._id);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-clinic-200 bg-clinic-50 px-3 py-1.5 text-xs font-semibold text-clinic-700"
                    >
                      <FileSignature className="h-3.5 w-3.5" /> Issue LoI
                    </button>
                  )}
                  {appAllows(a, ACTIONS.LOI_ACCEPT) && a.status === 'Letter of Intent' && !a.loi?.accepted && (
                    <button
                      onClick={() => {
                        setError('');
                        setOpenAcceptLoiId((cur) => cur === a._id ? null : a._id);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-azure/20 bg-azure/10 px-3 py-1.5 text-xs font-semibold text-azure-dark"
                    >
                      <FileSignature className="h-3.5 w-3.5" /> Accept LoI & furnish guarantee
                    </button>
                  )}
                  {appAllows(a, ACTIONS.LOP_ISSUE) && a.status === 'Letter of Intent' && (
                    <button
                      disabled={busyId === a._id}
                      onClick={() => {
                        setError('');
                        setOpenPermissionId((cur) => cur === a._id ? null : a._id);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700"
                    >
                      <Stamp className="h-3.5 w-3.5" /> Issue Permission
                    </button>
                  )}
                  {a.loi?.issuedAt && (
                    <>
                      <span className="inline-flex items-center gap-1.5 rounded-lg border border-clinic-200 bg-clinic-50/50 px-3 py-1.5 text-[10px] font-semibold text-clinic-700">
                        LoI · ₹{a.loi.bankGuaranteeLakh || '—'}L
                      </span>
                      <button
                        disabled={busyId === a._id}
                        onClick={async () => {
                          setBusyId(a._id);
                          try {
                            const data = await getLoiLetter(a._id);
                            if (data?.loiUrl) window.open(data.loiUrl, '_blank');
                          } catch (err) { setError(formatApiError(err)); }
                          finally { setBusyId(null); }
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-clinic-200 bg-clinic-50 px-2.5 py-1 text-[10px] font-semibold text-clinic-700 transition hover:bg-clinic-100 disabled:opacity-50"
                      >
                        <ExternalLink className="h-3 w-3" /> View LoI Letter
                      </button>
                    </>
                  )}
                  {['Letter of Permission', 'Approved'].includes(a.status) && a.permission?.verificationId && (
                    <>
                      <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50/50 px-3 py-1.5 text-[10px] font-mono font-semibold text-emerald-700">
                        <BadgeCheck className="h-3.5 w-3.5" /> {a.permission.verificationId}
                      </span>
                      <button
                        disabled={busyId === a._id}
                        onClick={async () => {
                          setBusyId(a._id);
                          try {
                            const data = await getPermissionLetter(a._id);
                            if (data?.certificateUrl) window.open(data.certificateUrl, '_blank');
                          } catch (err) { setError(formatApiError(err)); }
                          finally { setBusyId(null); }
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[10px] font-semibold text-emerald-700 transition hover:bg-emerald-100 disabled:opacity-50"
                      >
                        <ExternalLink className="h-3 w-3" /> View LoP Letter
                      </button>
                    </>
                  )}
                  {appAllows(a, ACTIONS.LOP_ISSUE) && a.status === 'Letter of Permission' && (
                    <button
                      disabled={busyId === a._id}
                      onClick={() => act(a._id, () => approveApplication(a._id))}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-emerald-500 to-emerald-700 px-3 py-1.5 text-xs font-semibold text-white shadow disabled:opacity-60"
                    >
                      <BadgeCheck className="h-3.5 w-3.5" /> Final Approve
                    </button>
                  )}
                  {appAllows(a, ACTIONS.EC_DECISION_RECORD) && (
                    <button
                      onClick={() => {
                        setError('');
                        setOpenCommitteeId((current) => current === a._id ? null : a._id);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-gold/30 bg-gold/15 px-3 py-1.5 text-xs font-semibold text-amber-700"
                    >
                      <Gavel className="h-3.5 w-3.5" /> Record decision
                    </button>
                  )}
                  {['EC Review', 'Government Decision'].includes(a.status) && a.decision?.recommendation && (
                    <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700">
                      <CheckCircle2 className="h-3.5 w-3.5" /> EC: {a.decision.recommendation}
                      {a.decision.decidedAt ? ` · recorded ${new Date(a.decision.decidedAt).toLocaleDateString()}` : ''}
                    </span>
                  )}
                </div>
              </div>
              {openDraftId === a._id && a.status === 'Draft' && (
                <DraftCompletion
                  application={a}
                  onSubmitted={() => {
                    setOpenDraftId(null);
                    setJustSubmittedId(a._id);
                    setJustSubmittedNo(a.applicationNo || '');
                    setOpenDetailId(a._id);
                    refresh();
                  }}
                  onError={setError}
                />
              )}
              {openDetailId === a._id && (
                <ApplicationDetails applicationId={a._id} justSubmittedId={justSubmittedId} onError={setError} />
              )}
              {openReviewId === a._id && appAllows(a, ACTIONS.SCRUTINY_REVIEW) && (
                <ScrutinyReview
                  application={a}
                  onChanged={() => {
                    setOpenReviewId(null);
                    refresh();
                  }}
                  onError={setError}
                />
              )}
              {openCommitteeId === a._id && appAllows(a, ACTIONS.EC_DECISION_RECORD) && (
                <CommitteeReview
                  application={a}
                  onChanged={() => {
                    setOpenCommitteeId(null);
                    refresh();
                  }}
                  onSuccess={(msg) => {
                    setNotice(msg);
                    setTimeout(() => setNotice(''), 4000);
                  }}
                  onError={setError}
                />
              )}
              {openLoiId === a._id && appAllows(a, ACTIONS.LOI_ISSUE) && a.status === 'Government Decision' && (
                <LoiForm
                  application={a}
                  onChanged={() => {
                    setOpenLoiId(null);
                    refresh();
                  }}
                  onSuccess={(msg) => {
                    setNotice(msg);
                    setTimeout(() => setNotice(''), 4000);
                  }}
                  onError={setError}
                />
              )}
              {openAcceptLoiId === a._id && appAllows(a, ACTIONS.LOI_ACCEPT) && a.status === 'Letter of Intent' && (
                <AcceptLoiForm
                  application={a}
                  onChanged={() => {
                    setOpenAcceptLoiId(null);
                    refresh();
                  }}
                  onSuccess={(msg) => {
                    setNotice(msg);
                    setTimeout(() => setNotice(''), 4000);
                  }}
                  onError={setError}
                />
              )}
              {openPermissionId === a._id && appAllows(a, ACTIONS.LOP_ISSUE) && a.status === 'Letter of Intent' && (
                <PermissionForm
                  application={a}
                  onChanged={() => {
                    setOpenPermissionId(null);
                    refresh();
                  }}
                  onSuccess={(msg) => {
                    setNotice(msg);
                    setTimeout(() => setNotice(''), 4000);
                  }}
                  onError={setError}
                />
              )}
              {openTeamId === a._id && appAllows(a, ACTIONS.INSPECTION_ASSIGN_TEAM) && (
                <div className="mt-4 border-t border-slate-200/80 pt-4">
                  <TeamBuilder
                    app={a}
                    variant="light"
                    onAssigned={(msg) => {
                      setNotice(msg);
                      setTimeout(() => setNotice(''), 4000);
                      refresh();
                    }}
                  />
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function ApplicationDetails({ applicationId, justSubmittedId, onError }) {
  const { user } = useAuth();
  const role = user?.role;
  const isStaff = ['dci', 'admin'].includes(role);
  const isOwnerRole = ['applicant', 'college', 'admin', 'dci'].includes(role);
  const [detail, setDetail] = useState(null);

  function reload() {
    return getApplication(applicationId)
      .then((data) => setDetail(data))
      .catch((err) => onError(formatApiError(err)));
  }

  useEffect(() => {
    let cancelled = false;
    getApplication(applicationId)
      .then((data) => {
        if (!cancelled) setDetail(data);
      })
      .catch((err) => onError(formatApiError(err)));
    return () => {
      cancelled = true;
    };
  }, [applicationId]);

  if (!detail) {
    return <div className="mt-4 flex items-center gap-2 border-t border-slate-200/80 pt-4 text-sm text-slate-500"><Loader2 className="h-4 w-4 animate-spin" /> Loading application details...</div>;
  }

  const fields = [
    ['Application number', detail.applicationNo],
    ['Workflow', detail.workflowKey?.replace('-', ' ')],
    ['Purpose', detail.purpose],
    ['Academic year', detail.academicYear],
    ['Intake requested', detail.intakeRequested],
    ['Current intake', detail.currentIntake],
    ['Proposed intake', detail.proposedIntake],
    ['Submitted at', detail.submittedAt ? new Date(detail.submittedAt).toLocaleString() : 'Not submitted'],
    ['Payment', detail.fee?.status || 'Pending'],
    ['Committee decision', detail.decision?.recommendation || 'Not recorded'],
  ];

  return (
    <div className="mt-4 border-t border-slate-200/80 pt-4">
      <div className="mb-4 space-y-3">
        <ApplicationFlow status={detail.status} justSubmitted={justSubmittedId === applicationId} />
        {detail.sla && (
          <div className="flex flex-wrap items-center gap-2">
            <SlaChip sla={detail.sla} />
          </div>
        )}
        {detail.decisionOutcome && <DecisionBanner app={detail} />}
        {detail.gate && !detail.gate.ok && <GatePanel gate={detail.gate} />}
      </div>
      <div className="grid gap-4 lg:grid-cols-[1fr_1.2fr]">
        <section className="rounded-xl border border-slate-200 bg-white/70 p-4">
          <h4 className="mb-3 text-sm font-semibold text-navy">Application details</h4>
          <dl className="grid gap-2 sm:grid-cols-2">
            {fields.map(([label, value]) => (
              <div key={label} className="rounded-lg bg-slate-50 px-3 py-2">
                <dt className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">{label}</dt>
                <dd className="mt-0.5 text-xs font-medium capitalize text-slate-700">{value ?? 'Not provided'}</dd>
              </div>
            ))}
          </dl>
          {detail.scrutiny?.remarks && <p className="mt-3 rounded-lg bg-gold/10 px-3 py-2 text-xs text-amber-800"><strong>Scrutiny:</strong> {detail.scrutiny.remarks}</p>}
          {detail.decision?.remarks && <p className="mt-2 rounded-lg bg-clinic-50 px-3 py-2 text-xs text-clinic-800"><strong>Decision:</strong> {detail.decision.remarks}</p>}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white/70 p-4">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h4 className="text-sm font-semibold text-navy">Documents</h4>
            <span className="text-xs font-semibold text-slate-500">{detail.documents?.length || 0} files</span>
          </div>
          {detail.documents?.length ? (
            <div className="grid max-h-80 gap-2 overflow-y-auto pr-1">
              {detail.documents.map((document) => (
                <div key={document._id} className="flex items-center gap-3 rounded-lg border border-slate-200 bg-white px-3 py-2">
                  <FileText className="h-4 w-4 flex-shrink-0 text-clinic" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-slate-700">{document.documentTypeId?.name || document.originalName}</p>
                    <p className="truncate text-[10px] text-slate-400">{document.familyId?.family || 'Other'} · {document.originalName}</p>
                  </div>
                  <StatusBadge status={document.status} />
                  <a href={document.fileUrl} target="_blank" rel="noreferrer" className="text-[11px] font-semibold text-azure-dark hover:underline">View</a>
                </div>
              ))}
            </div>
          ) : (
            <p className="rounded-lg bg-slate-50 px-3 py-6 text-center text-xs text-slate-500">No documents uploaded.</p>
          )}
        </section>
      </div>

      <DeficiencyPanel deficiencies={detail.deficiencies} />

      {/* ── Dynamic end-to-end workflow panels ─────────────────────────────── */}
      <div className="mt-4 space-y-4">
        <div className="grid gap-4 lg:grid-cols-2">
          {/* Task 3 — AI pre-review (DCI/admin can run it; everyone sees the outcome) */}
          <AiReviewPanel
            applicationId={detail._id}
            aiReview={detail.aiReview}
            canRun={isStaff}
            onReviewed={() => reload()}
          />
          {/* Observer assignment for on-site AI inspection, gated on AI review passing */}
          {isStaff && (
            <ObserverAssignmentPanel
              applicationId={detail._id}
              aiReview={detail.aiReview}
              onAssigned={() => reload()}
            />
          )}
        </div>

        {/* Task 2 — Medical college / hospital distance + map */}
        <MedicalDistanceMap
          applicationId={detail._id}
          attachment={detail.medicalAttachment}
          editable={isOwnerRole}
          onSaved={() => reload()}
        />

        {/* Task 1 — Dynamic 50 / 100-seat statutory requirements */}
        <SeatRequirementChecklist intake={detail.proposedIntake || detail.intakeRequested || 100} />
      </div>

      <CollegeHistoryPanel app={detail} />
    </div>
  );
}

function CommitteeReview({ application, onChanged, onSuccess, onError }) {
  const [remarks, setRemarks] = useState('');
  const [outcome, setOutcome] = useState('');
  const [restrainedSeats, setRestrainedSeats] = useState('');
  const [busy, setBusy] = useState(false);

  const EC_OUTCOMES = [
    { value: 'APPROVE', label: 'No Deficiency — clean approve', color: 'text-emerald-700', bg: 'bg-emerald-50' },
    { value: 'APPROVE_ON_UNDERTAKING', label: 'Approve on Undertaking — minor, conditional + undertaking', color: 'text-blue-700', bg: 'bg-blue-50' },
    { value: 'ASK_COMPLIANCE', label: 'Ask Compliance — moderate, deficiency letter → re-verify', color: 'text-amber-700', bg: 'bg-amber-50' },
    { value: 'NOT_GRANTED_TILL_DEFICIENCIES_RECTIFIED', label: 'Not Granted Till Rectified — major, hold + re-verify', color: 'text-orange-700', bg: 'bg-orange-50' },
    { value: 'PARTIAL_APPROVAL_OR_RESTRAIN_CAPACITY', label: 'Restrained to Lower Seats — gross (partial), restrain capacity', color: 'text-purple-700', bg: 'bg-purple-50' },
    { value: 'REFUSE', label: 'Not Considered — gross, refuse', color: 'text-red-700', bg: 'bg-red-50' },
    { value: 'WITHDRAW_OR_STOP_ADMISSION', label: 'Stoppage / Withdrawal — adverse §16A (recognised colleges)', color: 'text-red-800', bg: 'bg-red-100' },
  ];

  async function submit() {
    if (!outcome) { onError('Please select an EC outcome.'); return; }
    if (outcome === 'PARTIAL_APPROVAL_OR_RESTRAIN_CAPACITY' && (!restrainedSeats || Number(restrainedSeats) <= 0)) {
      onError('Please specify the restrained seat count.'); return;
    }
    setBusy(true);
    onError('');
    try {
      await submitCommitteeReview(application._id, {
        decision: outcome,
        rationale: remarks.trim() || undefined,
        restrainedToSeats: outcome === 'PARTIAL_APPROVAL_OR_RESTRAIN_CAPACITY' ? Number(restrainedSeats) : undefined,
      });
      const label = EC_OUTCOMES.find((o) => o.value === outcome)?.label || outcome;
      onSuccess?.(`EC decision recorded: ${label}.`);
      onChanged();
    } catch (err) {
      onError(formatApiError(err));
    } finally {
      setBusy(false);
    }
  }

  const selected = EC_OUTCOMES.find((o) => o.value === outcome);

  return (
    <div className="mt-4 border-t border-slate-200/80 pt-4">
      <div className="rounded-xl border border-gold/30 bg-gold/10 p-4">
        <div className="mb-3 flex items-center gap-2">
          <Gavel className="h-4 w-4 text-amber-700" />
          <div>
            <h4 className="text-sm font-semibold text-navy">Executive Committee decision</h4>
            <p className="mt-0.5 text-xs text-slate-500">Select the outcome from the 7-point approval matrix (doc 03 §7).</p>
          </div>
        </div>

        {/* Outcome selector */}
        <label className="block">
          <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">EC Outcome</span>
          <select
            value={outcome}
            onChange={(e) => setOutcome(e.target.value)}
            className={`${smallInputClass} ${selected ? selected.bg : ''}`}
          >
            <option value="">Select an outcome…</option>
            {EC_OUTCOMES.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </label>

        {/* Restrained seats input — only for 'Restrained to Lower Seats' */}
        {outcome === 'PARTIAL_APPROVAL_OR_RESTRAIN_CAPACITY' && (
          <label className="mt-3 block">
            <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">Restrained to seats</span>
            <input
              type="number"
              min="1"
              value={restrainedSeats}
              onChange={(e) => setRestrainedSeats(e.target.value)}
              placeholder="e.g. 50"
              className={smallInputClass}
            />
          </label>
        )}

        <textarea
          value={remarks}
          onChange={(e) => setRemarks(e.target.value)}
          placeholder="Committee observations and recommendation remarks"
          className={`${smallInputClass} mt-3 min-h-24`}
        />

        {/* Selected outcome preview */}
        {selected && (
          <div className={`mt-3 flex items-center gap-2 rounded-lg px-3 py-2 ${selected.bg}`}>
            <Gavel className={`h-3.5 w-3.5 ${selected.color}`} />
            <span className={`text-xs font-semibold ${selected.color}`}>{selected.value}</span>
          </div>
        )}

        <div className="mt-3 flex flex-wrap gap-2">
          <button
            disabled={busy || !outcome}
            onClick={submit}
            className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-clinic to-azure-dark px-4 py-2 text-xs font-semibold text-white shadow disabled:opacity-50"
          >
            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />} Record EC Decision
          </button>
        </div>
      </div>
    </div>
  );
}

function LoiForm({ application, onChanged, onSuccess, onError }) {
  const requiredLakh = requiredBankGuaranteeLakh(application);
  const [bankGuaranteeLakh, setBankGuaranteeLakh] = useState(() => (requiredLakh ? String(requiredLakh) : ''));
  const [bankGuaranteeRef, setBankGuaranteeRef] = useState('');
  const [validTill, setValidTill] = useState(() => new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]);
  const [remarks, setRemarks] = useState('');
  const [busy, setBusy] = useState(false);

  const shortfall = requiredLakh > 0 && Number(bankGuaranteeLakh) < requiredLakh;
  const expired = validTill && new Date(validTill) <= new Date();

  async function submit() {
    if (!bankGuaranteeLakh || Number(bankGuaranteeLakh) <= 0) {
      onError('Please enter the bank guarantee amount (₹ in Lakh).'); return;
    }
    if (shortfall) {
      onError(`The performance bank guarantee must be at least ₹${requiredLakh} Lakh for this workflow.`); return;
    }
    if (expired) {
      onError('The bank-guarantee validity date must be in the future.'); return;
    }
    setBusy(true);
    onError('');
    try {
      await issueLoi(application._id, {
        decision: 'ISSUE_LOI',
        bankGuaranteeLakh: Number(bankGuaranteeLakh),
        bankGuaranteeRef: bankGuaranteeRef.trim() || undefined,
        bankGuaranteeValidTill: validTill ? new Date(validTill).toISOString() : undefined,
        remarks: remarks.trim() || 'Letter of Intent issued — performance bank guarantee required before permission.',
      });
      onSuccess?.(`Letter of Intent issued with ₹${bankGuaranteeLakh}L bank guarantee.`);
      onChanged();
    } catch (err) {
      onError(formatApiError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-4 border-t border-slate-200/80 pt-4">
      <div className="rounded-xl border border-clinic/30 bg-clinic/[0.06] p-4">
        <div className="mb-3 flex items-center gap-2">
          <FileSignature className="h-4 w-4 text-clinic-700" />
          <div>
            <h4 className="text-sm font-semibold text-navy">Issue Letter of Intent</h4>
            <p className="mt-0.5 text-xs text-slate-500">Capture the performance bank guarantee before issuing the LoI.</p>
          </div>
        </div>
        {requiredLakh > 0 && (
          <div className="mb-3 flex items-center gap-2 rounded-lg bg-clinic-50 px-3 py-2 text-xs font-semibold text-clinic-700">
            <AlertTriangle className="h-3.5 w-3.5" />
            Required performance bank guarantee for this workflow: ₹{requiredLakh} Lakh (Reg 10/17/23).
          </div>
        )}
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">Bank Guarantee (₹ Lakh)</span>
            <input
              type="number"
              min="1"
              value={bankGuaranteeLakh}
              onChange={(e) => setBankGuaranteeLakh(e.target.value)}
              placeholder={requiredLakh ? `min ₹${requiredLakh}` : 'e.g. 50'}
              className={`w-full rounded-lg border bg-white px-3 py-2 text-xs text-slate-800 outline-none transition focus:ring-2 placeholder:text-slate-400 ${shortfall ? 'border-rose-300 focus:border-rose-400 focus:ring-rose-200' : 'border-slate-200 focus:border-clinic/40 focus:ring-clinic/20'}`}
            />
            {shortfall && <span className="mt-1 block text-[11px] font-medium text-rose-600">Below the ₹{requiredLakh} Lakh minimum.</span>}
          </label>
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">Guarantee Ref / BG No.</span>
            <input
              type="text"
              value={bankGuaranteeRef}
              onChange={(e) => setBankGuaranteeRef(e.target.value)}
              placeholder="e.g. BG-2026-001234"
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 outline-none transition focus:border-clinic/40 focus:ring-2 focus:ring-clinic/20 placeholder:text-slate-400"
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">Guarantee Valid Till</span>
            <input
              type="date"
              value={validTill}
              onChange={(e) => setValidTill(e.target.value)}
              className={`w-full rounded-lg border bg-white px-3 py-2 text-xs text-slate-800 outline-none transition focus:ring-2 ${expired ? 'border-rose-300 focus:border-rose-400 focus:ring-rose-200' : 'border-slate-200 focus:border-clinic/40 focus:ring-clinic/20'}`}
            />
            {expired && <span className="mt-1 block text-[11px] font-medium text-rose-600">Validity must be a future date.</span>}
          </label>
        </div>
        <textarea
          value={remarks}
          onChange={(e) => setRemarks(e.target.value)}
          placeholder="Remarks (optional)"
          className="mt-3 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 outline-none transition focus:border-clinic/40 focus:ring-2 focus:ring-clinic/20 placeholder:text-slate-400 min-h-16"
        />
        <div className="mt-3">
          <button
            disabled={busy || !bankGuaranteeLakh || shortfall || expired}
            onClick={submit}
            className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-clinic to-azure-dark px-4 py-2 text-xs font-semibold text-white shadow disabled:opacity-50"
          >
            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileSignature className="h-3.5 w-3.5" />} Issue Letter of Intent
          </button>
        </div>
      </div>
    </div>
  );
}

function AcceptLoiForm({ application, onChanged, onSuccess, onError }) {
  const requiredLakh = application.loi?.requiredBankGuaranteeLakh ?? requiredBankGuaranteeLakh(application);
  const [bankGuaranteeLakh, setBankGuaranteeLakh] = useState(() => (requiredLakh ? String(requiredLakh) : ''));
  const [bankGuaranteeRef, setBankGuaranteeRef] = useState('');
  const [validTill, setValidTill] = useState(() => new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]);
  const [busy, setBusy] = useState(false);

  const shortfall = requiredLakh > 0 && Number(bankGuaranteeLakh) < requiredLakh;
  const expired = validTill && new Date(validTill) <= new Date();

  async function submit() {
    if (!bankGuaranteeLakh || Number(bankGuaranteeLakh) <= 0) {
      onError('Please enter the bank guarantee amount (₹ in Lakh).'); return;
    }
    if (!bankGuaranteeRef.trim()) {
      onError('Please enter the bank-guarantee reference / BG number.'); return;
    }
    if (shortfall) {
      onError(`The performance bank guarantee must be at least ₹${requiredLakh} Lakh for this workflow.`); return;
    }
    if (expired) {
      onError('The bank-guarantee validity date must be in the future.'); return;
    }
    setBusy(true);
    onError('');
    try {
      await acceptLoi(application._id, {
        bankGuaranteeLakh: Number(bankGuaranteeLakh),
        bankGuaranteeRef: bankGuaranteeRef.trim(),
        bankGuaranteeValidTill: validTill ? new Date(validTill).toISOString() : undefined,
      });
      onSuccess?.(`Letter of Intent accepted — ₹${bankGuaranteeLakh}L bank guarantee furnished. The Government may now issue the LoP.`);
      onChanged();
    } catch (err) {
      onError(formatApiError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-4 border-t border-slate-200/80 pt-4">
      <div className="rounded-xl border border-azure/30 bg-azure/[0.06] p-4">
        <div className="mb-3 flex items-center gap-2">
          <FileSignature className="h-4 w-4 text-azure-dark" />
          <div>
            <h4 className="text-sm font-semibold text-navy">Accept Letter of Intent</h4>
            <p className="mt-0.5 text-xs text-slate-500">Furnish the performance bank guarantee to accept the LoI before permission is issued.</p>
          </div>
        </div>
        {requiredLakh > 0 && (
          <div className="mb-3 flex items-center gap-2 rounded-lg bg-clinic-50 px-3 py-2">
            <AlertTriangle className="h-3.5 w-3.5 text-clinic-700" />
            <span className="text-xs font-semibold text-clinic-700">Required performance bank guarantee: ₹{requiredLakh} Lakh.</span>
          </div>
        )}
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">Bank Guarantee (₹ Lakh)</span>
            <input
              type="number"
              min="0"
              value={bankGuaranteeLakh}
              onChange={(e) => setBankGuaranteeLakh(e.target.value)}
              className={`w-full rounded-lg border bg-white px-3 py-2 text-xs text-slate-800 outline-none transition focus:ring-2 ${shortfall ? 'border-rose-300 focus:border-rose-400 focus:ring-rose-200' : 'border-slate-200 focus:border-azure/40 focus:ring-azure/20'}`}
            />
            {shortfall && <span className="mt-1 block text-[11px] font-medium text-rose-600">Below the ₹{requiredLakh} Lakh minimum.</span>}
          </label>
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">Guarantee Ref / BG No.</span>
            <input
              type="text"
              value={bankGuaranteeRef}
              onChange={(e) => setBankGuaranteeRef(e.target.value)}
              placeholder="e.g. BG-2026-001234"
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 outline-none transition focus:border-azure/40 focus:ring-2 focus:ring-azure/20 placeholder:text-slate-400"
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">Guarantee Valid Till</span>
            <input
              type="date"
              value={validTill}
              onChange={(e) => setValidTill(e.target.value)}
              className={`w-full rounded-lg border bg-white px-3 py-2 text-xs text-slate-800 outline-none transition focus:ring-2 ${expired ? 'border-rose-300 focus:border-rose-400 focus:ring-rose-200' : 'border-slate-200 focus:border-azure/40 focus:ring-azure/20'}`}
            />
            {expired && <span className="mt-1 block text-[11px] font-medium text-rose-600">Validity must be a future date.</span>}
          </label>
        </div>
        <div className="mt-3">
          <button
            disabled={busy || !bankGuaranteeLakh || shortfall || expired}
            onClick={submit}
            className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-azure to-azure-dark px-4 py-2 text-xs font-semibold text-white shadow disabled:opacity-50"
          >
            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />} Accept LoI & furnish guarantee
          </button>
        </div>
      </div>
    </div>
  );
}

function PermissionForm({ application, onChanged, onSuccess, onError }) {
  const defaultValidTill = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
  const [validTill, setValidTill] = useState(defaultValidTill);
  const [remarks, setRemarks] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (!validTill) { onError('Please enter the validity date.'); return; }
    setBusy(true);
    onError('');
    try {
      const result = await issuePermission(application._id, {
        validTill: new Date(validTill).toISOString(),
        remarks: remarks.trim() || 'Letter of Permission granted.',
      });
      const vId = result?.permission?.verificationId || 'generated';
      onSuccess?.(`Letter of Permission issued — Verification ID: ${vId}`);
      onChanged();
    } catch (err) {
      onError(formatApiError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-4 border-t border-slate-200/80 pt-4">
      <div className="rounded-xl border border-emerald-300/40 bg-emerald-50/50 p-4">
        <div className="mb-3 flex items-center gap-2">
          <Stamp className="h-4 w-4 text-emerald-700" />
          <div>
            <h4 className="text-sm font-semibold text-navy">Issue Letter of Permission</h4>
            <p className="mt-0.5 text-xs text-slate-500">A unique verification ID will be auto-generated.</p>
          </div>
        </div>
        {application.loi?.bankGuaranteeLakh && (
          <div className="mb-3 flex items-center gap-2 rounded-lg bg-clinic-50 px-3 py-2">
            <FileSignature className="h-3.5 w-3.5 text-clinic-700" />
            <span className="text-xs font-semibold text-clinic-700">
              Bank Guarantee: ₹{application.loi.bankGuaranteeLakh}L
              {application.loi.bankGuaranteeRef ? ` · Ref: ${application.loi.bankGuaranteeRef}` : ''}
              {application.loi.bankGuaranteeValidTill ? ` · valid till ${new Date(application.loi.bankGuaranteeValidTill).toLocaleDateString()}` : ''}
            </span>
          </div>
        )}
        <label className="block">
          <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">Valid Till</span>
          <input
            type="date"
            value={validTill}
            onChange={(e) => setValidTill(e.target.value)}
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 outline-none transition focus:border-emerald-400 focus:ring-2 focus:ring-emerald-200 placeholder:text-slate-400 max-w-xs"
          />
        </label>
        <textarea
          value={remarks}
          onChange={(e) => setRemarks(e.target.value)}
          placeholder="Remarks (optional)"
          className="mt-3 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 outline-none transition focus:border-emerald-400 focus:ring-2 focus:ring-emerald-200 placeholder:text-slate-400 min-h-16"
        />
        <div className="mt-3">
          <button
            disabled={busy || !validTill}
            onClick={submit}
            className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-emerald-500 to-emerald-700 px-4 py-2 text-xs font-semibold text-white shadow disabled:opacity-50"
          >
            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Stamp className="h-3.5 w-3.5" />} Issue Letter of Permission
          </button>
        </div>
      </div>
    </div>
  );
}

function ScrutinyReview({ application, onChanged, onError }) {
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState('');
  const [deficiency, setDeficiency] = useState({ code: '', clause: '', description: '' });
  const [scheduledAt, setScheduledAt] = useState('');

  async function loadDetail() {
    setLoading(true);
    try {
      onError('');
      setDetail(await getApplication(application._id));
    } catch (err) {
      onError(formatApiError(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDetail();
  }, [application._id]);

  async function reviewDocument(documentId, status) {
    setBusy(documentId);
    onError('');
    try {
      await verifyDocument(documentId, { status });
      await loadDetail();
    } catch (err) {
      onError(formatApiError(err));
    } finally {
      setBusy('');
    }
  }

  async function submitDeficiency(e) {
    e.preventDefault();
    setBusy('deficiency');
    onError('');
    try {
      await raiseDeficiency(application._id, {
        code: deficiency.code.trim() || undefined,
        clause: deficiency.clause.trim() || undefined,
        description: deficiency.description.trim(),
      });
      onChanged();
    } catch (err) {
      onError(formatApiError(err));
    } finally {
      setBusy('');
    }
  }

  const [inspectionError, setInspectionError] = useState('');
  const [inspectionSuccess, setInspectionSuccess] = useState('');

  async function passScrutiny(e) {
    e.preventDefault();
    setBusy('inspection');
    onError('');
    setInspectionError('');
    setInspectionSuccess('');
    try {
      // Scrutiny PASS forwards the case to Inspection Scheduled. Team
      // constitution + scheduling is the Case Officer's job from there.
      await updateApplicationStatus(application._id, { status: 'Inspection Scheduled' });
      setInspectionSuccess('Scrutiny passed — forwarded to Inspection Scheduled for team assignment.');
      setTimeout(() => onChanged(), 1200);
    } catch (err) {
      setInspectionError(formatApiError(err));
    } finally {
      setBusy('');
    }
  }

  const documents = detail?.documents || [];
  const verifiedCount = documents.filter((document) => document.status === 'Verified').length;
  // Allow scheduling when there are no documents at all (nothing to verify),
  // or when every existing document is verified.
  const allVerified = documents.length === 0 || verifiedCount === documents.length;
  const hasUnverified = documents.length > 0 && verifiedCount < documents.length;

  return (
    <div className="mt-4 border-t border-slate-200/80 pt-4">
      {loading && !detail ? (
        <div className="flex items-center gap-2 text-sm text-slate-500"><Loader2 className="h-4 w-4 animate-spin" /> Loading scrutiny documents...</div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-navy">Technical scrutiny</p>
              <p className="mt-0.5 text-xs text-slate-500">Review every submitted document before scheduling the inspection.</p>
            </div>
            {documents.length > 0 && (
              <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${allVerified ? 'bg-emerald-50 text-emerald-700' : 'bg-gold/15 text-amber-700'}`}>
                {verifiedCount} of {documents.length} verified
              </span>
            )}
          </div>

          <section className="rounded-xl border border-slate-200 bg-white/70 p-4">
            <div className="mb-3 flex items-center justify-between gap-3">
              <h4 className="text-sm font-semibold text-navy">Submitted documents</h4>
              {documents.length > 0 && (
                allVerified ? (
                  <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
                    <CheckCircle2 className="h-3.5 w-3.5" /> All verified
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={Boolean(busy)}
                    onClick={async () => {
                      setBusy('verify-all');
                      onError('');
                      try {
                        const unverified = documents.filter((d) => d.status !== 'Verified');
                        for (const doc of unverified) {
                          await verifyDocument(doc._id, { status: 'Verified' });
                        }
                        await loadDetail();
                      } catch (err) {
                        onError(formatApiError(err));
                      } finally {
                        setBusy('');
                      }
                    }}
                    title="Demo only — marks every document as Verified in one click"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-700 transition hover:bg-amber-100 disabled:opacity-50"
                  >
                    {busy === 'verify-all' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />} Verify all (demo)
                  </button>
                )
              )}
            </div>
            {documents.length === 0 ? (
              <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-3 text-xs text-slate-500">
                No submitted documents found. You can still schedule the AI inspection.
              </div>
            ) : (
              <div className="grid max-h-96 gap-2 overflow-y-auto pr-1">
                {documents.map((document) => (
                  <div key={document._id} className="flex flex-wrap items-center gap-3 rounded-lg border border-slate-200 bg-white px-3 py-2.5">
                    <FileText className="h-4 w-4 flex-shrink-0 text-clinic" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold text-slate-700">{document.documentTypeId?.name || document.originalName}</p>
                      <p className="mt-0.5 truncate text-[10px] text-slate-400">
                        {document.familyId?.family ? `${document.familyId.family} · ` : ''}{document.originalName} · {document.documentTypeId?.clause || 'No clause'}
                      </p>
                      <p className="mt-0.5 text-[10px] text-slate-400">SHA-256: {document.sha256?.slice(0, 16)}... · Validation: {document.validationStatus}</p>
                    </div>
                    <StatusBadge status={document.status} />
                    <a href={document.fileUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[11px] font-semibold text-azure-dark hover:underline">
                      <ExternalLink className="h-3 w-3" /> View
                    </a>
                    <button
                      disabled={Boolean(busy)}
                      onClick={() => reviewDocument(document._id, 'Verified')}
                      className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-700 disabled:opacity-50"
                    >
                      {busy === document._id ? <Loader2 className="h-3 w-3 animate-spin" /> : 'Verify'}
                    </button>
                    <button
                      disabled={Boolean(busy)}
                      onClick={() => reviewDocument(document._id, 'ReuploadRequired')}
                      className="rounded-lg border border-coral/20 bg-coral/10 px-2.5 py-1.5 text-[11px] font-semibold text-coral-dark disabled:opacity-50"
                    >
                      Reupload required
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          <div className="grid gap-4 xl:grid-cols-2">
            {application.status === 'Under Scrutiny' && appAllows(application, ACTIONS.SCRUTINY_REVIEW) && (
              <form onSubmit={submitDeficiency} className="rounded-xl border border-coral/20 bg-coral/5 p-4">
                <div className="mb-3 flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 text-coral" />
                  <h4 className="text-sm font-semibold text-navy">Raise deficiency</h4>
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  <input value={deficiency.code} onChange={(e) => setDeficiency((d) => ({ ...d, code: e.target.value }))} placeholder="Code, e.g. LAND-001" className={smallInputClass} />
                  <input value={deficiency.clause} onChange={(e) => setDeficiency((d) => ({ ...d, clause: e.target.value }))} placeholder="Clause, e.g. Reg. 6(2)(c)" className={smallInputClass} />
                </div>
                <textarea required value={deficiency.description} onChange={(e) => setDeficiency((d) => ({ ...d, description: e.target.value }))} placeholder="Describe the deficiency" className={`${smallInputClass} mt-2 min-h-20`} />
                <button disabled={busy === 'deficiency'} className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-coral px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">
                  {busy === 'deficiency' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <AlertTriangle className="h-3.5 w-3.5" />} Raise deficiency
                </button>
              </form>
            )}

            {/* Scrutiny PASS — the Scrutiny Officer's exit. Passing forwards the
                case to INSPECTION_SCHEDULED, where the CASE OFFICER (not the
                scrutiny officer) constitutes ≥2 assessors + 1 observer and
                schedules the on-site AI-assisted inspection (doc 03 §2.3/§2.4). */}
            {appAllows(application, ACTIONS.SCRUTINY_PASS) && (
            <form onSubmit={passScrutiny} className="rounded-xl border border-clinic-200 bg-clinic-50 p-4">
              <div className="mb-3 flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-clinic-700" />
                <h4 className="text-sm font-semibold text-navy">Pass scrutiny</h4>
              </div>
              <p className="mb-3 text-xs text-slate-500">Clears technical scrutiny and forwards the case to <span className="font-semibold">Inspection Scheduled</span>. The Case Officer then assigns the assessor/observer team and schedules the inspection.</p>

              {hasUnverified && (
                <div className="mb-3 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 flex-shrink-0" />
                  <span>Verify all {documents.length} document(s) before passing. {documents.length - verifiedCount} remaining.</span>
                </div>
              )}

              {inspectionSuccess && (
                <div className="mb-3 flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 flex-shrink-0" />
                  <span>{inspectionSuccess}</span>
                </div>
              )}

              {inspectionError && (
                <div className="mb-3 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 flex-shrink-0" />
                  <span>{inspectionError}</span>
                </div>
              )}

              <button
                disabled={!allVerified || busy === 'inspection'}
                title={hasUnverified ? `${documents.length - verifiedCount} document(s) still need verification` : ''}
                className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-clinic px-3 py-2 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:opacity-40"
              >
                {busy === 'inspection' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />} Pass scrutiny → schedule
              </button>
            </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function DraftCompletion({ application, onSubmitted, onError }) {
  const navigate = useNavigate();
  const [readiness, setReadiness] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState('');
  const [payment, setPayment] = useState({
    amount: '300000',
    paymentMode: 'Demand Draft',
    transactionId: '',
  });

  async function loadReadiness() {
    setLoading(true);
    try {
      onError('');
      setReadiness(await getApplicationReadiness(application._id));
    } catch (err) {
      onError(formatApiError(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadReadiness();
  }, [application._id]);

  const paymentError = readiness?.errors?.find((item) => item.field === 'fee.status');
  const documentError = readiness?.errors?.find((item) => item.field === 'documents');
  const medicalError = readiness?.errors?.find((item) => item.field === 'medicalAttachment');
  const medicalRequired = ['WORKFLOW_1_NEW_COLLEGE_FIRST_PG', 'WORKFLOW_2_INCREASE_BDS_MDS_SEATS', 'WORKFLOW_5_PRE_PG_INSPECTION', 'WORKFLOW_4_RECOGNITION_BDS_MDS'].includes(application.workflowKey);
  const proformaError = readiness?.errors?.find((item) => item.field === 'proforma');
  const otherErrors = readiness?.errors?.filter((item) => !['fee.status', 'documents', 'medicalAttachment', 'proforma'].includes(item.field)) || [];
  const gateBlocked = Boolean(application.gate && !application.gate.ok);

  async function savePayment(e) {
    e.preventDefault();
    setBusy('payment');
    onError('');
    try {
      await recordApplicationPayment(application._id, {
        amount: Number(payment.amount),
        paymentMode: payment.paymentMode,
        transactionId: payment.transactionId.trim(),
      });
      await loadReadiness();
    } catch (err) {
      onError(formatApiError(err));
    } finally {
      setBusy('');
    }
  }

  async function uploadDocument(documentTypeId, file) {
    if (!file) return;
    setBusy(documentTypeId);
    onError('');
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('documentTypeId', documentTypeId);
      await uploadApplicationDocument(application._id, formData);
      await loadReadiness();
    } catch (err) {
      onError(formatApiError(err));
    } finally {
      setBusy('');
    }
  }

  async function demoFillAll() {
    setBusy('demo-docs');
    onError('');
    try {
      await demoFillDocuments(application._id);
      await loadReadiness();
    } catch (err) {
      onError(formatApiError(err));
    } finally {
      setBusy('');
    }
  }

  async function submitDraft() {
    setBusy('submit');
    onError('');
    try {
      await submitApplication(application._id);
      onSubmitted();
    } catch (err) {
      onError(formatApiError(err));
      await loadReadiness();
    } finally {
      setBusy('');
    }
  }

  return (
    <div className="mt-4 border-t border-slate-200/80 pt-4">
      {loading && !readiness ? (
        <div className="flex items-center gap-2 text-sm text-slate-500"><Loader2 className="h-4 w-4 animate-spin" /> Checking submission requirements...</div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-navy">Submission checklist</p>
              <p className="mt-0.5 text-xs text-slate-500">
                {readiness?.ready ? 'All requirements are complete. This draft can be submitted.' : 'Complete the items below before submitting.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={busy === 'autofill-mock'}
                onClick={async () => {
                  setBusy('autofill-mock');
                  onError('');
                  try {
                    // 1. Record mock payment
                    if (paymentError) {
                      await recordApplicationPayment(application._id, {
                        amount: 300000,
                        paymentMode: 'Demand Draft',
                        transactionId: `DD-MOCK-${Date.now().toString(36).toUpperCase()}`,
                      });
                    }
                    // 2. Demo-fill all missing documents
                    await demoFillDocuments(application._id);
                    // 3. Save mock medical college / hospital distance data
                    //    Nagpur dental college ↔ nearby medical college (~7 km, within 10 km)
                    if (medicalError) {
                      await saveMedicalAttachment(application._id, {
                        dentalCollege: { name: 'Sunrise Dental College & Hospital, Nagpur', lat: 21.1458, lng: 79.0882 },
                        medical: { name: 'Government Medical College, Nagpur', lat: 21.1535, lng: 79.1192 },
                        distanceSource: 'Google Maps',
                        mouSigned: true,
                        hospitalBeds: 120,
                        ownCampus100BedHospital: true,
                      });
                    }
                    // 4. Demo-fill and submit the inspection proforma
                    if (proformaError) {
                      try {
                        const pf = await getProformaByApplication(application._id);
                        if (pf?._id && pf.status !== 'Submitted' && pf.status !== 'Verified') {
                          const filled = await demoFillProforma(pf._id);
                          if (filled?._id) await submitProforma(filled._id);
                        }
                      } catch { /* proforma fill is best-effort */ }
                    }
                    // 5. Reload readiness to update all sections
                    await loadReadiness();
                  } catch (err) {
                    onError(formatApiError(err));
                  } finally {
                    setBusy('');
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-gradient-to-r from-amber-50 to-yellow-50 px-3 py-2 text-xs font-semibold text-amber-800 shadow-sm transition-all duration-200 hover:shadow-md hover:border-amber-400 hover:-translate-y-0.5 disabled:opacity-50"
              >
                {busy === 'autofill-mock' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />} Autofill Mock
              </button>
              <div className="flex flex-col items-end gap-1">
                <button
                  type="button"
                  disabled={gateBlocked || !readiness?.ready || busy === 'submit'}
                  onClick={submitDraft}
                  title={gateBlocked ? `Blocked by eligibility gate — ${application.gate.rule || 'qualifying criteria not met'}` : undefined}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-clinic px-4 py-2 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {busy === 'submit' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />} Submit application
                </button>
                {gateBlocked && <span className="text-[10px] font-semibold text-amber-700">Blocked by eligibility gate</span>}
              </div>
            </div>
          </div>

          {gateBlocked && <GatePanel gate={application.gate} />}

          {otherErrors.map((item) => (
            <div key={item.field} className="rounded-xl border border-coral/20 bg-coral/5 px-3 py-2 text-xs text-coral-dark">{item.message}</div>
          ))}

          <section className="rounded-xl border border-slate-200 bg-white/70 p-4">
            <div className="mb-3 flex items-center gap-2">
              {paymentError ? <CreditCard className="h-4 w-4 text-coral" /> : <CheckCircle2 className="h-4 w-4 text-emerald-500" />}
              <h4 className="text-sm font-semibold text-navy">Application fee</h4>
              <span className={`ml-auto rounded-full px-2 py-0.5 text-[10px] font-semibold ${paymentError ? 'bg-coral/10 text-coral-dark' : 'bg-emerald-50 text-emerald-700'}`}>
                {paymentError ? 'Required' : 'Paid'}
              </span>
            </div>
            {paymentError && (
              <form onSubmit={savePayment} className="grid gap-3 md:grid-cols-4 md:items-end">
                <SmallField label="Amount">
                  <input required type="number" min="1" value={payment.amount} onChange={(e) => setPayment((p) => ({ ...p, amount: e.target.value }))} className={smallInputClass} />
                </SmallField>
                <SmallField label="Payment mode">
                  <select value={payment.paymentMode} onChange={(e) => setPayment((p) => ({ ...p, paymentMode: e.target.value }))} className={smallInputClass}>
                    <option>Demand Draft</option>
                    <option>Bank Transfer</option>
                    <option>Online</option>
                  </select>
                </SmallField>
                <SmallField label="Transaction / DD number">
                  <input required value={payment.transactionId} onChange={(e) => setPayment((p) => ({ ...p, transactionId: e.target.value }))} placeholder="Enter reference number" className={smallInputClass} />
                </SmallField>
                <button disabled={busy === 'payment'} className="inline-flex justify-center gap-1.5 rounded-lg bg-navy px-3 py-2.5 text-xs font-semibold text-white disabled:opacity-50">
                  {busy === 'payment' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CreditCard className="h-3.5 w-3.5" />} Record payment
                </button>
              </form>
            )}
          </section>

          <section className="rounded-xl border border-slate-200 bg-white/70 p-4">
            <div className="mb-3 flex items-center gap-2">
              {documentError ? <Upload className="h-4 w-4 text-coral" /> : <CheckCircle2 className="h-4 w-4 text-emerald-500" />}
              <h4 className="text-sm font-semibold text-navy">Mandatory documents</h4>
              {documentError && (
                <button
                  type="button"
                  onClick={demoFillAll}
                  disabled={Boolean(busy)}
                  title="Demo only — generates placeholder PDFs for every missing document"
                  className="ml-auto inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-700 transition hover:bg-amber-100 disabled:opacity-50"
                >
                  {busy === 'demo-docs' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />} Auto-fill all (demo)
                </button>
              )}
              <span className={`${documentError ? '' : 'ml-auto'} rounded-full px-2 py-0.5 text-[10px] font-semibold ${documentError ? 'bg-coral/10 text-coral-dark' : 'bg-emerald-50 text-emerald-700'}`}>
                {documentError ? `${documentError.missingDocuments?.length || 0} missing` : 'Complete'}
              </span>
            </div>
            {documentError && (
              <BulkDocUpload
                applicationId={application._id}
                missing={documentError.missingDocuments || []}
                disabled={Boolean(busy)}
                onError={onError}
                onDone={loadReadiness}
              />
            )}
            {documentError && (
              <>
              <p className="mb-2 mt-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">Or upload one at a time</p>
              <div className="grid max-h-80 gap-2 overflow-y-auto pr-1 md:grid-cols-2">
                {(documentError.missingDocuments || []).map((document) => (
                  <label key={document.documentTypeId} className="flex cursor-pointer items-center gap-3 rounded-lg border border-slate-200 bg-white px-3 py-2.5 hover:border-clinic-300">
                    {busy === document.documentTypeId ? <Loader2 className="h-4 w-4 flex-shrink-0 animate-spin text-clinic" /> : <Upload className="h-4 w-4 flex-shrink-0 text-clinic" />}
                    <span className="min-w-0 flex-1 truncate text-xs font-medium text-slate-700">{document.name}</span>
                    <span className="text-[10px] font-semibold text-clinic-700">Choose file</span>
                    <input
                      type="file"
                      accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
                      disabled={Boolean(busy)}
                      onChange={(e) => uploadDocument(document.documentTypeId, e.target.files?.[0])}
                      className="sr-only"
                    />
                  </label>
                ))}
              </div>
              </>
            )}
          </section>

          {/* Medical college / hospital distance (Reg 6(2)(h)) — AFTER documents;
              submission is gated on this being compliant. */}
          {medicalRequired && (
            <section className="rounded-xl border border-slate-200 bg-white/70 p-4">
              <div className="mb-3 flex items-center gap-2">
                {medicalError ? <AlertTriangle className="h-4 w-4 text-coral" /> : <CheckCircle2 className="h-4 w-4 text-emerald-500" />}
                <h4 className="text-sm font-semibold text-navy">Medical college / hospital distance</h4>
                <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-500">Reg 6(2)(h)</span>
                <span className={`ml-auto rounded-full px-2 py-0.5 text-[10px] font-semibold ${medicalError ? 'bg-coral/10 text-coral-dark' : 'bg-emerald-50 text-emerald-700'}`}>
                  {medicalError ? (medicalError.complianceStatus || 'Required') : 'Compliant'}
                </span>
              </div>
              {medicalError && <p className="mb-3 text-xs text-coral-dark">{medicalError.message}</p>}
              <MedicalDistanceMap
                applicationId={application._id}
                attachment={application.medicalAttachment}
                editable
                onSaved={loadReadiness}
              />
            </section>
          )}

          {/* Inspection proforma — gated AFTER the medical distance. Must be
              filled & submitted on its own page before the application submits. */}
          <section className="rounded-xl border border-slate-200 bg-white/70 p-4">
            <div className="mb-2 flex items-center gap-2">
              {proformaError ? <ClipboardList className="h-4 w-4 text-coral" /> : <CheckCircle2 className="h-4 w-4 text-emerald-500" />}
              <h4 className="text-sm font-semibold text-navy">Inspection proforma</h4>
              <span className={`ml-auto rounded-full px-2 py-0.5 text-[10px] font-semibold ${proformaError ? 'bg-coral/10 text-coral-dark' : 'bg-emerald-50 text-emerald-700'}`}>
                {proformaError ? (proformaError.proformaStatus || 'Required') : 'Submitted'}
              </span>
            </div>
            {proformaError ? (
              <>
                <p className="mb-3 text-xs text-slate-500">{proformaError.message}</p>
                <button
                  type="button"
                  onClick={() => navigate(`/dashboard/proforma/${application._id}`)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-navy px-4 py-2 text-xs font-semibold text-white"
                >
                  <ClipboardList className="h-3.5 w-3.5" /> Fill inspection proforma
                </button>
              </>
            ) : (
              <p className="text-xs text-slate-500">Statutory inspection proforma submitted. <button type="button" onClick={() => navigate(`/dashboard/proforma/${application._id}`)} className="font-semibold text-clinic underline">Review</button></p>
            )}
          </section>
        </div>
      )}
    </div>
  );
}

// ── Bulk document uploader ──────────────────────────────────────────────────
// Drop or select MANY files at once; each is auto-matched to a missing document
// type by filename, the matches are shown for review/correction, then all are
// uploaded in a single batched request. Eliminates 39 one-by-one file pickers.
function normalize(s) {
  return String(s || '').toLowerCase().replace(/\.[a-z0-9]+$/, '').replace(/[^a-z0-9]+/g, ' ').trim();
}
const STOP = new Set(['the', 'of', 'and', 'for', 'form', 'no', 'a', 'an', 'to', 'certificate', 'document', 'copy']);
function bestMatch(fileName, missing) {
  const fileTokens = new Set(normalize(fileName).split(' ').filter((t) => t && !STOP.has(t)));
  let best = null;
  let bestScore = 0;
  for (const m of missing) {
    const typeTokens = normalize(m.name).split(' ').filter((t) => t && !STOP.has(t));
    if (!typeTokens.length) continue;
    const hits = typeTokens.filter((t) => fileTokens.has(t)).length;
    const score = hits / typeTokens.length; // fraction of type words present in the filename
    if (score > bestScore) { bestScore = score; best = m; }
  }
  return bestScore >= 0.5 ? best?.documentTypeId : '';
}

function BulkDocUpload({ applicationId, missing, disabled, onError, onDone }) {
  const [rows, setRows] = useState([]); // [{ id, file, documentTypeId }]
  const [busy, setBusy] = useState(false);
  const [drag, setDrag] = useState(false);

  function addFiles(fileList) {
    const files = Array.from(fileList || []);
    if (!files.length) return;
    setRows((prev) => [
      ...prev,
      ...files.map((file, i) => ({ id: `${Date.now()}-${i}-${file.name}`, file, documentTypeId: bestMatch(file.name, missing) })),
    ]);
  }

  const assigned = rows.filter((r) => r.documentTypeId).length;
  const matchedCount = rows.length;

  async function uploadAll() {
    const ready = rows.filter((r) => r.documentTypeId);
    if (!ready.length) { onError('Assign a document type to at least one file first.'); return; }
    setBusy(true);
    onError('');
    try {
      const fd = new FormData();
      ready.forEach((r) => fd.append('files', r.file));
      fd.append('mappings', JSON.stringify(ready.map((r) => ({ documentTypeId: r.documentTypeId }))));
      const res = await bulkUploadApplicationDocuments(applicationId, fd);
      if (res?.failedCount) onError(`${res.uploadedCount} uploaded, ${res.failedCount} failed — check file types and retry.`);
      setRows([]);
      await onDone?.();
    } catch (err) {
      onError(err?.message || 'Bulk upload failed.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
      onDragLeave={() => setDrag(false)}
      onDrop={(e) => { e.preventDefault(); setDrag(false); addFiles(e.dataTransfer.files); }}
      className={`rounded-xl border-2 border-dashed p-4 transition ${drag ? 'border-clinic bg-clinic/5' : 'border-slate-300 bg-slate-50/60'}`}
    >
      <div className="flex flex-col items-center gap-1.5 text-center">
        <Upload className="h-6 w-6 text-clinic" />
        <p className="text-xs font-semibold text-navy">Drag &amp; drop all your documents here, or</p>
        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-clinic px-3 py-1.5 text-xs font-semibold text-white">
          <Plus className="h-3.5 w-3.5" /> Select files
          <input type="file" multiple accept=".pdf,.doc,.docx,.jpg,.jpeg,.png" className="sr-only" disabled={disabled || busy}
            onChange={(e) => { addFiles(e.target.files); e.target.value = ''; }} />
        </label>
        <p className="text-[11px] text-slate-400">Files are auto-matched to the {missing.length} required document types by name — review and adjust below.</p>
      </div>

      {rows.length > 0 && (
        <div className="mt-3 space-y-1.5">
          <div className="flex items-center justify-between px-1 text-[11px] text-slate-500">
            <span>{matchedCount} file(s) · {assigned} auto-matched</span>
            <button type="button" onClick={() => setRows([])} className="text-slate-400 hover:text-coral">Clear all</button>
          </div>
          <div className="max-h-64 space-y-1.5 overflow-y-auto pr-1">
            {rows.map((r) => (
              <div key={r.id} className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5">
                <FileText className="h-4 w-4 flex-shrink-0 text-slate-400" />
                <span className="w-32 flex-shrink-0 truncate text-[11px] font-medium text-slate-600" title={r.file.name}>{r.file.name}</span>
                <ArrowRight className="h-3.5 w-3.5 flex-shrink-0 text-slate-300" />
                <select
                  value={r.documentTypeId}
                  onChange={(e) => setRows((prev) => prev.map((x) => (x.id === r.id ? { ...x, documentTypeId: e.target.value } : x)))}
                  className={`min-w-0 flex-1 rounded-md border px-2 py-1 text-[11px] ${r.documentTypeId ? 'border-slate-200 text-navy' : 'border-amber-300 bg-amber-50 text-amber-700'}`}
                >
                  <option value="">— Select document type —</option>
                  {missing.map((m) => (<option key={m.documentTypeId} value={m.documentTypeId}>{m.name}</option>))}
                </select>
                <button type="button" onClick={() => setRows((prev) => prev.filter((x) => x.id !== r.id))} className="flex-shrink-0 text-slate-300 hover:text-coral"><X className="h-3.5 w-3.5" /></button>
              </div>
            ))}
          </div>
          <button type="button" onClick={uploadAll} disabled={busy || !assigned}
            className="mt-1 inline-flex items-center gap-1.5 rounded-lg bg-clinic px-4 py-2 text-xs font-semibold text-white disabled:opacity-50">
            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />} Upload {assigned} document{assigned === 1 ? '' : 's'}
          </button>
        </div>
      )}
    </div>
  );
}

const smallInputClass = 'w-full rounded-lg border border-white/10 bg-white/[0.06] px-3 py-2 text-xs text-white/90 outline-none transition-all duration-200 focus:border-clinic/40 focus:ring-2 focus:ring-clinic/20 focus:bg-white/[0.08] placeholder:text-white/30';

function SmallField({ label, children }) {
  return (
    <label className="block">
      <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-slate-500">{label}</span>
      {children}
    </label>
  );
}

function formatApiError(err) {
  const details = err?.payload?.errors?.map((item) => item.message).filter(Boolean) || [];
  return details.length ? `${err.message}: ${details.join('; ')}` : err.message;
}

function InstitutionStrip({ apps, user }) {
  const byId = new Map();
  for (const a of apps || []) {
    const college = a?.collegeId;
    if (!college || typeof college !== 'object' || !college.name) continue;
    const id = college._id || college.id || college.name;
    const entry = byId.get(id) || { id, college, count: 0 };
    entry.count += 1;
    byId.set(id, entry);
  }
  const institutions = [...byId.values()];
  if (institutions.length === 0) return null;

  return (
    <div className="mb-4">
      <div className="mb-2 flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
        <span className="eyebrow bg-white/10 text-white/80">Your institutions</span>
        <span className="text-xs text-white/45">Schemes filed by {user?.name}</span>
      </div>
      <div className="flex flex-wrap gap-2.5">
        {institutions.map(({ id, college, count }) => {
          const status = college.status || 'Proposed';
          const isProposed = status === 'Proposed';
          const place = [college.city, college.state].filter(Boolean).join(', ');
          return (
            <div key={id} className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2.5">
              <Building2 className="h-4 w-4 flex-shrink-0 text-clinic" />
              <div className="min-w-0">
                <p className="font-display text-sm font-semibold leading-tight text-white">{college.name}</p>
                {place && <p className="text-[11px] text-white/45">{place}</p>}
              </div>
              <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${isProposed ? 'bg-iris/10 text-iris-light' : 'bg-emerald-500/10 text-emerald-300'}`}>
                {status}
              </span>
              <span className="text-[11px] font-medium text-white/45">{count} case{count === 1 ? '' : 's'}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function MiniStatPill({ label, value, accent }) {
  return (
    <div className="dashboard-stat-card group flex items-center gap-3 p-3 transition-all duration-200 hover:-translate-y-0.5" style={{ '--stat-accent': accent }}>
      <div className="absolute inset-x-0 top-0 h-[1.5px] opacity-60" style={{ background: `linear-gradient(90deg, transparent, ${accent}, transparent)` }} />
      <span className="relative flex h-2.5 w-2.5 flex-shrink-0">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-40" style={{ background: accent, animationDuration: '2.5s' }} />
        <span className="relative inline-flex h-2.5 w-2.5 rounded-full" style={{ background: accent, boxShadow: `0 0 8px ${accent}60` }} />
      </span>
      <div className="min-w-0">
        <p className="font-display text-lg font-bold leading-tight text-white">{value}</p>
        <p className="text-[10px] font-semibold uppercase tracking-wider text-white/45">{label}</p>
      </div>
    </div>
  );
}

// ── Pipeline board ──────────────────────────────────────────────────
// "All applications + which step each is at." A stage-distribution summary
// followed by one compact canonical stepper per application, with its current
// stage called out explicitly.
function PipelineBoard({ apps }) {
  const stageCounts = {};
  let rejected = 0;
  apps.forEach((a) => {
    const { index, rejected: rej } = flowPosition(a.status);
    if (rej) { rejected += 1; return; }
    const node = APPLICATION_FLOW[index] || APPLICATION_FLOW[0];
    stageCounts[node.key] = (stageCounts[node.key] || 0) + 1;
  });

  return (
    <div className="space-y-3">
      {/* Stage distribution summary */}
      <div className="glass-card p-4">
        <p className="mb-3 text-[11px] font-bold uppercase tracking-[0.16em] text-slate-400">Where every application sits right now</p>
        <div className="flex flex-wrap gap-2">
          {APPLICATION_FLOW.map((node) => {
            const c = stageCounts[node.key] || 0;
            return (
              <span key={node.key} className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${c ? 'border-clinic-200 bg-clinic-50 text-clinic-700' : 'border-slate-200 bg-slate-50 text-slate-300'}`}>
                {node.label}
                <span className={`rounded-full px-1.5 ${c ? 'bg-clinic text-white' : 'bg-slate-200 text-slate-400'}`}>{c}</span>
              </span>
            );
          })}
          {rejected > 0 && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-coral/30 bg-coral/10 px-2.5 py-1 text-[11px] font-semibold text-coral-dark">
              Rejected <span className="rounded-full bg-coral px-1.5 text-white">{rejected}</span>
            </span>
          )}
        </div>
      </div>

      {/* Per-application steppers */}
      {apps.map((a, idx) => {
        const pos = flowPosition(a.status);
        const college = a.collegeId && typeof a.collegeId === 'object' ? a.collegeId : null;
        const wf = WORKFLOWS.find((w) => w.key === a.workflowKey);
        const chipTone = pos.rejected
          ? 'border-red-200 bg-red-50 text-red-600'
          : pos.approved
            ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
            : 'border-clinic-200 bg-clinic-50 text-clinic-700';
        return (
          <div key={a._id} className="glass-card relative overflow-hidden p-4" style={{ animationDelay: `${idx * 40}ms` }}>
            <div
              className="absolute left-0 top-0 bottom-0 w-[3px] rounded-l-[1.5rem]"
              style={{ background: pos.rejected ? '#FB7185' : pos.approved ? '#10B981' : '#4F46E5' }}
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex min-w-0 flex-wrap items-center gap-2">
                <span className="font-mono text-sm font-semibold text-navy">{a.applicationNo || '—'}</span>
                <StatusBadge status={a.status} />
                {college?.name && <span className="max-w-[16rem] truncate text-xs font-medium text-slate-600">{college.name}</span>}
                {wf && (
                  <span className="inline-flex items-center rounded-full bg-clinic-50 px-2 py-0.5 text-[10px] font-semibold text-clinic-700">
                    {wf.short}
                  </span>
                )}
              </div>
              <span className={`inline-flex flex-shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold ${chipTone}`}>
                Currently at: {currentStageLabel(a.status)}
              </span>
            </div>
            <div className="mt-3 rounded-xl border border-slate-200 bg-white/70 p-3">
              <CompactApplicationFlow status={a.status} />
            </div>
          </div>
        );
      })}
    </div>
  );
}
