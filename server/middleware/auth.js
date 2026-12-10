import jwt from 'jsonwebtoken';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { TRACKING_CONFIG } from '../config/trackingConfig.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const adminJsonPath = path.resolve(__dirname, '../data/admin.json');

export const ADMIN_COOKIE_NAME = 'bakersden_admin_token';
export const TOKEN_TTL_SECONDS = 8 * 60 * 60; // 8 hours

export function parseCookies(cookieHeader = '') {
  const cookies = {};
  if (!cookieHeader) return cookies;
  cookieHeader.split(';').forEach((pair) => {
    const idx = pair.indexOf('=');
    if (idx > -1) {
      const key = pair.slice(0, idx).trim();
      const val = pair.slice(idx + 1).trim();
      cookies[key] = decodeURIComponent(val);
    }
  });
  return cookies;
}

export function getConfiguredAdminCredentials() {
  // Check server/data/admin.json first (written by npm run create-admin), then process.env
  if (fs.existsSync(adminJsonPath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(adminJsonPath, 'utf8'));
      if (parsed.email && parsed.passwordHash) {
        return {
          email: String(parsed.email).trim().toLowerCase(),
          passwordHash: String(parsed.passwordHash).trim(),
        };
      }
    } catch {
      // fall through to env
    }
  }
  const envEmail = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const envHash = (process.env.ADMIN_PASSWORD_HASH || '').trim();
  if (envEmail && envHash) {
    return { email: envEmail, passwordHash: envHash };
  }
  return null;
}

export function securityHeaders(req, res, next) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-XSS-Protection', '0');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(), camera=()');
  next();
}

// Rate limiter for POST /api/admin/login (5 failed attempts per 15 minutes per IP)
const loginAttemptsByIp = new Map();
const MAX_ATTEMPTS = 5;
const WINDOW_MS = 15 * 60 * 1000;

export function getClientIp(req) {
  return (
    req.headers['x-forwarded-for']?.split(',')[0]?.trim() ||
    req.socket?.remoteAddress ||
    '127.0.0.1'
  );
}

export function loginRateLimiter(req, res, next) {
  const ip = getClientIp(req);
  const now = Date.now();
  if (loginAttemptsByIp.size > 500) {
    for (const [k, v] of loginAttemptsByIp.entries()) {
      if (now - v.firstAttemptAt > WINDOW_MS) loginAttemptsByIp.delete(k);
    }
  }
  const entry = loginAttemptsByIp.get(ip);

  if (entry) {
    if (now - entry.firstAttemptAt > WINDOW_MS) {
      loginAttemptsByIp.delete(ip);
    } else if (entry.count >= MAX_ATTEMPTS) {
      const minutesLeft = Math.max(
        1,
        Math.ceil((WINDOW_MS - (now - entry.firstAttemptAt)) / 60000)
      );
      console.warn(
        `[SECURITY] Rate limit lockout active for IP ${ip} (${entry.count} failed attempts)`
      );
      return res.status(429).json({
        code: 'RATE_LIMITED',
        message: `Too many failed sign-in attempts. Temporary lockout active—please try again in ${minutesLeft} ${
          minutesLeft === 1 ? 'minute' : 'minutes'
        }.`,
      });
    }
  }
  next();
}

export function recordFailedLoginAttempt(req, emailAttempted) {
  const ip = getClientIp(req);
  const now = Date.now();
  const entry = loginAttemptsByIp.get(ip);
  const nextCount = entry && now - entry.firstAttemptAt <= WINDOW_MS ? entry.count + 1 : 1;
  loginAttemptsByIp.set(ip, {
    count: nextCount,
    firstAttemptAt: entry && nextCount > 1 ? entry.firstAttemptAt : now,
  });
  console.warn(
    `[SECURITY] Failed admin login attempt #${nextCount} from IP ${ip} for email "${
      emailAttempted || 'unknown'
    }" at ${new Date(now).toISOString()}`
  );
}

export function clearFailedLoginAttempts(req) {
  const ip = getClientIp(req);
  loginAttemptsByIp.delete(ip);
}

export function resetAllRateLimits() {
  loginAttemptsByIp.clear();
}

// Rate limiter for POST /api/coupons/validate (10 attempts per minute per IP)
const couponAttemptsByIp = new Map();
const COUPON_MAX_ATTEMPTS = 10;
const COUPON_WINDOW_MS = 60 * 1000;

export function couponRateLimiter(req, res, next) {
  const ip = getClientIp(req);
  const now = Date.now();
  if (couponAttemptsByIp.size > 500) {
    for (const [k, v] of couponAttemptsByIp.entries()) {
      if (now - v.windowStart > COUPON_WINDOW_MS) couponAttemptsByIp.delete(k);
    }
  }
  const entry = couponAttemptsByIp.get(ip);

  if (entry && now - entry.windowStart <= COUPON_WINDOW_MS) {
    if (entry.count >= COUPON_MAX_ATTEMPTS) {
      return res.status(429).json({
        valid: false,
        code: 'RATE_LIMITED',
        error: 'Too many coupon attempts. Please wait a minute before trying again.',
      });
    }
    entry.count += 1;
  } else {
    couponAttemptsByIp.set(ip, { count: 1, windowStart: now });
  }
  next();
}

export function resetCouponRateLimits() {
  couponAttemptsByIp.clear();
}

// Rate limiter for public POST /api/orders/track & /invoice (per IP)
const trackAttemptsByIp = new Map();
const TRACK_MAX_ATTEMPTS = Number(TRACKING_CONFIG.ipMaxAttempts) || 10;
const TRACK_WINDOW_MS = Number(TRACKING_CONFIG.ipWindowMs) || 60 * 1000;

export function trackAndInvoiceRateLimiter(req, res, next) {
  const ip = getClientIp(req);
  const now = Date.now();
  const entry = trackAttemptsByIp.get(ip);

  // Prune expired IP entries occasionally so map stays bounded
  if (trackAttemptsByIp.size > 500) {
    for (const [k, v] of trackAttemptsByIp.entries()) {
      if (now - v.windowStart > TRACK_WINDOW_MS) {
        trackAttemptsByIp.delete(k);
      }
    }
  }

  if (entry && now - entry.windowStart <= TRACK_WINDOW_MS) {
    if (entry.count >= TRACK_MAX_ATTEMPTS) {
      return res.status(429).json({
        code: 'RATE_LIMITED',
        message: 'Too many order lookup requests. Please wait a minute and try again.',
      });
    }
    entry.count += 1;
  } else {
    trackAttemptsByIp.set(ip, { count: 1, windowStart: now });
  }
  next();
}

export function resetTrackRateLimits() {
  trackAttemptsByIp.clear();
}

export function requireAdmin(req, res, next) {
  const cookies = parseCookies(req.headers.cookie);
  const token = cookies[ADMIN_COOKIE_NAME];

  if (!token) {
    return res.status(401).json({
      code: 'UNAUTHORIZED',
      message: 'Authentication required. Please sign in as staff.',
    });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'bakersden_fallback_secret');
    if (decoded.role !== 'admin') {
      return res.status(403).json({
        code: 'FORBIDDEN',
        message: 'Staff administrator privileges required.',
      });
    }
    req.admin = {
      email: decoded.email,
      role: decoded.role,
      exp: decoded.exp,
    };
    next();
  } catch (err) {
    const isExpired = err.name === 'TokenExpiredError';
    return res.status(401).json({
      code: isExpired ? 'SESSION_EXPIRED' : 'INVALID_SESSION',
      message: isExpired
        ? 'Session expired, please sign in again.'
        : 'Invalid session, please sign in again.',
    });
  }
}
