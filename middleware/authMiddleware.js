import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { UserModel } from '../models/userModel.js';

const runtimeJwtSecret = process.env.JWT_SECRET && process.env.JWT_SECRET.trim()
  ? process.env.JWT_SECRET.trim()
  : crypto.randomBytes(32).toString('hex');

export function signToken(user) {
  return jwt.sign(
    { id: user.id, role: user.role },
    runtimeJwtSecret,
    { expiresIn: '7d' }
  );
}

export function setAuthCookie(res, req, token) {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  const maxAge = 7 * 24 * 60 * 60;
  if (isHttps) {
    // Partitioned + SameSite=None + Secure ensures cookies work inside cross-origin HTTPS iframes
    res.setHeader(
      'Set-Cookie',
      `token=${encodeURIComponent(token)}; Path=/; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=None; Partitioned`
    );
  } else {
    res.cookie('token', token, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: maxAge * 1000,
    });
  }
}

export function clearAuthCookie(res, req) {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  if (isHttps) {
    res.setHeader(
      'Set-Cookie',
      'token=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=None; Partitioned'
    );
  } else {
    res.clearCookie('token', { httpOnly: true, sameSite: 'lax', path: '/' });
  }
}

function isMutatingMethod(method) {
  return ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method.toUpperCase());
}

function verifyCsrfForCookieAuth(req) {
  if (!isMutatingMethod(req.method)) return true;
  if (req.headers['x-requested-with'] === 'XMLHttpRequest') return true;
  const origin = req.headers.origin;
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      return originHost === host;
    } catch {
      return false;
    }
  }
  return false;
}

export function protect(req, res, next) {
  let token = null;
  let authSource = null;

  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer ')) {
    token = req.headers.authorization.split(' ')[1];
    authSource = 'bearer';
  } else if (req.cookies && req.cookies.token) {
    token = req.cookies.token;
    authSource = 'cookie';
  }

  if (!token) {
    return res.status(401).json({ message: 'Authentication required. Please sign in.' });
  }

  if (authSource === 'cookie' && !verifyCsrfForCookieAuth(req)) {
    return res.status(403).json({ message: 'Request rejected by CSRF origin check.' });
  }

  try {
    const decoded = jwt.verify(token, runtimeJwtSecret);
    const user = UserModel.findById(decoded.id);
    if (!user) {
      return res.status(401).json({ message: 'User account no longer exists.' });
    }
    req.user = user;
    next();
  } catch {
    return res.status(401).json({ message: 'Session expired or invalid. Please sign in again.' });
  }
}

export function adminOnly(req, res, next) {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({ message: 'Admin privileges required for this action.' });
  }
  next();
}
