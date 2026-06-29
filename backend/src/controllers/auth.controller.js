import User, { ROLES } from '../models/User.js';
import asyncHandler from '../utils/asyncHandler.js';
import { ok, created } from '../utils/apiResponse.js';
import { badRequest, unauthorized, conflict } from '../utils/ApiError.js';
import { signToken } from '../middleware/auth.js';
import { logAudit } from '../services/audit.service.js';

// Public self-registration is limited to applicant/college roles.
const SELF_REGISTER_ROLES = ['applicant', 'college'];

export const register = asyncHandler(async (req, res) => {
  const { name, email, password, mobile, role, organizationName, designation, state, district } = req.body;
  if (!name || !email || !password) throw badRequest('name, email and password are required');
  if (password.length < 6) throw badRequest('Password must be at least 6 characters');

  const requestedRole = role && SELF_REGISTER_ROLES.includes(role) ? role : 'applicant';

  const exists = await User.findOne({ email: email.toLowerCase() });
  if (exists) throw conflict('Email already registered');

  const user = new User({
    name,
    email,
    mobile,
    role: requestedRole,
    organizationName,
    designation,
    state,
    district,
  });
  await user.setPassword(password);
  await user.save();

  await logAudit(req, { action: 'auth.register', entityType: 'User', entityId: user._id });

  const token = signToken(user);
  return created(res, { token, user: user.toSafeJSON() }, 'Registration successful');
});

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) throw badRequest('email and password are required');

  const user = await User.findOne({ email: email.toLowerCase() }).select('+passwordHash');
  if (!user) throw unauthorized('Invalid credentials');
  if (!user.isActive) throw unauthorized('Account is deactivated');

  const valid = await user.comparePassword(password);
  if (!valid) throw unauthorized('Invalid credentials');

  user.lastLoginAt = new Date();
  await user.save();

  const token = signToken(user);
  return ok(res, { token, user: user.toSafeJSON() }, 'Login successful');
});

export const me = asyncHandler(async (req, res) => {
  return ok(res, { user: req.user });
});

export const logout = asyncHandler(async (req, res) => {
  // Stateless JWT — client discards the token. Endpoint kept for parity
  // and future token-blacklist support.
  return ok(res, null, 'Logged out');
});

export const roles = asyncHandler(async (req, res) => ok(res, ROLES));
