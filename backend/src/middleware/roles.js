import { forbidden } from '../utils/ApiError.js';
import { canPerformAction, isExplicitAdminOverride } from '../constants/permissions.js';

// Restrict a route to one or more roles. Use after requireAuth.
export function requireRole(...roles) {
  const allowed = roles.flat();
  return (req, res, next) => {
    if (!req.user) return next(forbidden('Authentication required'));
    if (!allowed.includes(req.user.role)) {
      return next(forbidden(`Requires role: ${allowed.join(', ')}`));
    }
    next();
  };
}

// ── Capability matrix (B5 · doc 04 §2 role-permission matrix) ────────────────
// Maps a capability → the roles permitted to perform it. Drives requireCapability
// so route guards express intent ("who may decide?") rather than enumerating
// roles ad-hoc. Segregation of duties is encoded here (capture ≠ verify,
// recommend ≠ decide, config ≠ case-decisions).
//
// DCI admin / Secretariat (dci, admin) get OVERSIGHT only — they are NOT
// auto-granted role-work capabilities. They appear here ONLY on the two
// override-able decision endpoints (ec:decide, inspection:schedule) so the
// request can REACH the controller, where canPerformAction() then rejects them
// unless they pass an explicit, reasoned admin override (brief §1/§2/§5).
// Statutory work actions must NOT be reachable just because a user is DCI Admin.
export const CAPABILITIES = {
  'application:create': ['applicant', 'college', 'consultant'],
  'application:submit': ['applicant', 'college', 'consultant'],
  'scrutiny:perform': ['scrutiny_officer'],
  'inspection:schedule': ['case_officer', 'dci', 'admin'],
  'inspection:capture': ['inspector', 'assessor'],
  'inspection:verify': ['observer'],
  'assessment:sign': ['assessor'],
  'ec:decide': ['committee', 'dci', 'admin'],
  'deficiency:raise': ['scrutiny_officer', 'committee'],
  'compliance:respond': ['applicant', 'college', 'consultant'],
  'compliance:verify': ['compliance_officer'],
  'govt:decide': ['govt'],
  'masterdata:manage': ['admin'],
};

export function can(role, capability) {
  // DCI Secretariat / Super Admin operate as a full super-role — they may reach
  // every capability-gated endpoint (the in-controller canPerformAction +
  // workflow state-machine still enforce that each action is legal in context).
  if (role === 'dci' || role === 'admin') return true;
  const allowed = CAPABILITIES[capability];
  return Array.isArray(allowed) && allowed.includes(role);
}

// In-controller action gate (status- & ownership-aware). Use this AFTER the
// application is loaded so the workflow-state guard can run. Reads an optional
// admin override (adminOverride + overrideReason) from the request body so a
// DCI admin can act on a role-work endpoint ONLY with an explicit, audited
// reason — never automatically.
export function assertAction(req, action, application) {
  const ctx = {
    adminOverride: !!req.body?.adminOverride,
    overrideReason: req.body?.overrideReason,
  };
  if (!canPerformAction(req.user, action, application, ctx)) {
    throw forbidden(`Not permitted to perform ${action} as ${req.user?.role}`);
  }
  return isExplicitAdminOverride(action, ctx); // true when an override was used
}

// Guard a route by capability rather than by explicit role list.
export function requireCapability(capability) {
  return (req, res, next) => {
    if (!req.user) return next(forbidden('Authentication required'));
    if (!can(req.user.role, capability)) {
      return next(forbidden(`Requires capability: ${capability}`));
    }
    next();
  };
}

export default requireRole;
