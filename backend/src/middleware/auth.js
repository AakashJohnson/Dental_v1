import jwt from 'jsonwebtoken';
import env from '../config/env.js';
import User from '../models/User.js';
import asyncHandler from '../utils/asyncHandler.js';
import { unauthorized } from '../utils/ApiError.js';

function getToken(req) {
  const header = req.headers.authorization || '';
  if (header.startsWith('Bearer ')) return header.slice(7).trim();
  return null;
}

// Requires a valid JWT; attaches req.user.
export const requireAuth = asyncHandler(async (req, res, next) => {
  const token = getToken(req);
  if (!token) throw unauthorized('Authentication required');
  const payload = jwt.verify(token, env.jwtSecret);
  const user = await User.findById(payload.sub).select('-passwordHash');
  if (!user || !user.isActive) throw unauthorized('Account inactive or not found');
  req.user = user;
  next();
});

// Attaches req.user if a token is present, but never blocks.
export const optionalAuth = asyncHandler(async (req, res, next) => {
  const token = getToken(req);
  if (!token) return next();
  try {
    const payload = jwt.verify(token, env.jwtSecret);
    const user = await User.findById(payload.sub).select('-passwordHash');
    if (user && user.isActive) req.user = user;
  } catch {
    /* ignore invalid token for optional auth */
  }
  next();
});

export function signToken(user) {
  return jwt.sign({ sub: user._id.toString(), role: user.role }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn,
  });
}
