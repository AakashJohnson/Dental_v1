// Role metadata + dashboard navigation config shared across the app.
import { PERSONAS } from './data.js';

export const ROLE_META = Object.fromEntries(PERSONAS.map((p) => [p.key, p]));

// Labels for the spec roles added in B5 that aren't marketing personas.
const EXTRA_ROLE_LABELS = {
  consultant: 'Consultant',
  case_officer: 'Case Officer',
  scrutiny_officer: 'Scrutiny Officer',
  compliance_officer: 'Compliance Officer',
};

export function roleLabel(key) {
  return ROLE_META[key]?.name || EXTRA_ROLE_LABELS[key] || key;
}
export function roleColor(key) {
  return ROLE_META[key]?.color || '#4F46E5';
}

// Which roles can do what — drives both the sidebar and route guards.
export const APPLICATION_ROLES = ['applicant', 'college', 'consultant', 'inspector', 'assessor', 'observer', 'case_officer', 'scrutiny_officer', 'compliance_officer', 'dci', 'committee', 'govt', 'university', 'admin'];
export const INSPECTION_ROLES = ['inspector', 'assessor', 'observer', 'case_officer', 'dci', 'committee', 'admin'];
export const ADMIN_ROLES = ['admin'];
// Staff who work the deficiency / compliance backlog (WF7).
export const COMPLIANCE_ROLES = ['compliance_officer', 'dci', 'admin'];
export const SCRUTINY_ROLES = ['scrutiny_officer', 'dci', 'admin'];

// Roles that can open the dedicated drill-down Reports / BI screen.
export const REPORT_ROLES = ['dci', 'committee', 'govt', 'admin'];

// Roles permitted to create a new application from the dashboard.
export const CAN_CREATE_APPLICATION = ['applicant', 'college', 'admin'];
// Roles permitted to create/schedule an inspection.
export const CAN_CREATE_INSPECTION = ['inspector', 'dci', 'admin'];
// Roles that act as DCI-style reviewers on applications.
export const CAN_REVIEW_APPLICATION = ['dci', 'admin'];

// Roles that can SEE the inspection proforma in the sidebar. The institute side
// (applicant/college) fills it; oversight (admin) reviews the results read-only.
export const PROFORMA_ROLES = ['applicant', 'college', 'admin'];
// Roles that may actually EDIT/fill the statutory proforma (institute side only).
// Everyone else gets a read-only results view.
export const PROFORMA_EDIT_ROLES = ['applicant', 'college'];
// Roles that act as remote observers reviewing AI walkthroughs. DCI Secretariat
// operates as oversight here — it reviews the AI report on the Inspections page
// rather than performing observer sign-off, so it is NOT in the Observer Review
// nav (admin retained as technical super-user).
export const OBSERVER_ROLES = ['observer', 'assessor', 'admin'];
// Who can VIEW an inspection's result/report — staff + institute (so an
// institute can still see the AI report filed for its own application).
export const INSPECTION_VIEW_ROLES = Array.from(new Set([...INSPECTION_ROLES, 'applicant', 'college']));
// Who can OPEN the operational inspection screens (Inspections list + AI
// Show-List). The institute side no longer manages inspections — a virtual
// observer drives the walkthrough — so these are staff-only.
export const INSPECTION_MANAGE_ROLES = INSPECTION_ROLES;

// Dashboard sidebar items, each visible to a set of roles.
export const DASHBOARD_NAV = [
  { to: '/dashboard', label: 'Overview', icon: 'LayoutDashboard', end: true, roles: null },
  { to: '/dashboard/applications', label: 'Applications', icon: 'FileText', roles: APPLICATION_ROLES },
  { to: '/dashboard/proforma', label: 'Inspection Proforma', icon: 'ClipboardList', roles: PROFORMA_ROLES },
  { to: '/dashboard/inspections', label: 'Inspections', icon: 'ScanEye', roles: INSPECTION_MANAGE_ROLES },
  { to: '/dashboard/showlist', label: 'AI Show-List', icon: 'ListChecks', roles: INSPECTION_MANAGE_ROLES },
  { to: '/dashboard/observer', label: 'Observer Review', icon: 'Eye', roles: OBSERVER_ROLES },
  { to: '/dashboard/reports', label: 'Reports', icon: 'BarChart3', roles: REPORT_ROLES },
  { to: '/dashboard/admin', label: 'Admin', icon: 'ShieldCheck', roles: ADMIN_ROLES },
];

export function navForRole(role) {
  return DASHBOARD_NAV.filter((item) => !item.roles || item.roles.includes(role));
}
