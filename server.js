'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const zlib = require('node:zlib');
const crypto = require('node:crypto');
const { DatabaseSync } = require('node:sqlite');
const express = require('express');
const QRCode = require('qrcode');

const { MENU_DATA, SPOTLIGHT_DISHES, buildPriceLookup } = require('./data/menu-data');

const IS_PRODUCTION = process.env.NODE_ENV === 'production';
const PORT =
  process.env.PORT !== undefined && process.env.PORT !== ''
    ? Number(process.env.PORT)
    : 3000;
const DATA_DIR =
  process.env.DATA_DIR ||
  process.env.RAILWAY_VOLUME_MOUNT_PATH ||
  path.join(__dirname, 'data');
const DB_PATH = process.env.DB_PATH || path.join(DATA_DIR, 'laylawn.db');
const DB_DIR = path.dirname(DB_PATH);

if (!fs.existsSync(DB_DIR)) {
  fs.mkdirSync(DB_DIR, { recursive: true });
}

/* =========================================================================
   1. SQLITE DATABASE INITIALIZATION & SCHEMA
   ========================================================================= */
const db = new DatabaseSync(DB_PATH);
db.exec(
  'PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL; PRAGMA busy_timeout = 5000; PRAGMA temp_store = MEMORY; PRAGMA foreign_keys = ON;'
);
if (process.platform !== 'win32') {
  for (const suffix of ['', '-wal', '-shm']) {
    try {
      const target = `${DB_PATH}${suffix}`;
      if (fs.existsSync(target)) fs.chmodSync(target, 0o600);
    } catch {}
  }
}

db.exec(`
  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS qr_tokens (
    id TEXT PRIMARY KEY,
    label TEXT NOT NULL,
    zone TEXT NOT NULL DEFAULT 'Main Restaurant',
    preset_table TEXT NOT NULL DEFAULT '',
    is_active INTEGER NOT NULL DEFAULT 1,
    scan_count INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_code TEXT UNIQUE NOT NULL,
    order_type TEXT NOT NULL,
    table_number TEXT NOT NULL DEFAULT '',
    qr_token_id TEXT NOT NULL DEFAULT '',
    customer_name TEXT NOT NULL,
    customer_phone TEXT NOT NULL,
    delivery_address TEXT NOT NULL DEFAULT '',
    delivery_landmark TEXT NOT NULL DEFAULT '',
    cash_change_note TEXT NOT NULL DEFAULT '',
    payment_method TEXT NOT NULL,
    payment_status TEXT NOT NULL DEFAULT 'pending',
    items_json TEXT NOT NULL,
    subtotal REAL NOT NULL,
    gst_amount REAL NOT NULL,
    delivery_fee REAL NOT NULL,
    total_amount REAL NOT NULL,
    notes TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'pending',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS reservations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ref_code TEXT UNIQUE NOT NULL,
    customer_name TEXT NOT NULL,
    customer_phone TEXT NOT NULL,
    date TEXT NOT NULL,
    time_slot TEXT NOT NULL,
    guests TEXT NOT NULL,
    seating TEXT NOT NULL,
    shortlist_json TEXT NOT NULL DEFAULT '[]',
    status TEXT NOT NULL DEFAULT 'confirmed',
    created_at TEXT NOT NULL
  );
`);

function getOrCreateSetting(key, defaultValueFactory) {
  const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key);
  if (row) return row.value;
  const val = defaultValueFactory();
  db.prepare('INSERT INTO settings (key, value) VALUES (?, ?)').run(key, val);
  return val;
}

const QR_SECRET =
  process.env.QR_SECRET ||
  getOrCreateSetting('qr_secret', () => crypto.randomBytes(32).toString('hex'));

if (IS_PRODUCTION && !process.env.QR_SECRET) {
  console.warn(
    '⚠️  Warning: QR_SECRET environment variable is not set; using database-persisted secret.'
  );
}

function hashSecretScrypt(secret) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derivedKey = crypto.scryptSync(String(secret), salt, 64).toString('hex');
  return `scrypt:${salt}:${derivedKey}`;
}

async function verifySecretScrypt(candidate, storedHash) {
  if (typeof candidate !== 'string' || !candidate || typeof storedHash !== 'string') {
    return false;
  }
  const parts = storedHash.split(':');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, saltHex, hashHex] = parts;
  if (!/^[a-f0-9]{32}$/i.test(saltHex) || !/^[a-f0-9]{128}$/i.test(hashHex)) {
    return false;
  }

  return new Promise((resolve) => {
    crypto.scrypt(candidate, saltHex, 64, (err, derivedKey) => {
      if (err) return resolve(false);
      try {
        const expected = Buffer.from(hashHex, 'hex');
        if (expected.length !== derivedKey.length) return resolve(false);
        resolve(crypto.timingSafeEqual(derivedKey, expected));
      } catch {
        resolve(false);
      }
    });
  });
}

/**
 * Resolves and scrypt-hashes the Staff PIN once at startup so plaintext PIN never sits in runtime checks:
 * - Supports pre-hashed STAFF_PIN_HASH (scrypt:<saltHex>:<keyHex>) or raw STAFF_PIN.
 * - In production: requires STAFF_PIN or STAFF_PIN_HASH (fail-closed; zero hardcoded fallback).
 * - In local dev: falls back to a locally generated gitignored PIN in DATA_DIR/.dev-staff-pin.
 */
function resolveStaffPinHash() {
  const preHashed = String(process.env.STAFF_PIN_HASH || '').trim();
  if (/^scrypt:[a-f0-9]{32}:[a-f0-9]{128}$/i.test(preHashed)) {
    return preHashed;
  }

  const envPin = String(process.env.STAFF_PIN || '').trim();
  if (envPin) return hashSecretScrypt(envPin);
  if (IS_PRODUCTION) return null;

  const devPinFile = path.join(DATA_DIR, '.dev-staff-pin');
  try {
    if (fs.existsSync(devPinFile)) {
      const existing = fs.readFileSync(devPinFile, 'utf8').trim();
      if (existing) return hashSecretScrypt(existing);
    }
    const generated = crypto.randomInt(100000, 999999).toString();
    fs.writeFileSync(devPinFile, generated, { encoding: 'utf8', mode: 0o600 });
    return hashSecretScrypt(generated);
  } catch {
    return null;
  }
}

const STAFF_PIN_HASH = resolveStaffPinHash();
if (IS_PRODUCTION && !STAFF_PIN_HASH) {
  console.warn(
    '⚠️  Warning: STAFF_PIN environment variable is not set. Staff Portal login (/admin.html) is disabled until STAFF_PIN is configured.'
  );
}

const PRICE_LOOKUP = buildPriceLookup();
const ALLOWED_RESERVATION_SLOTS = new Set([
  '12:30 PM',
  '01:30 PM',
  '02:30 PM',
  '06:30 PM',
  '07:30 PM',
  '08:30 PM',
  '09:30 PM',
  '10:30 PM',
]);
const ALLOWED_RESERVATION_SEATING = new Set([
  'Sakura Lawn',
  'Obsidian Lounge',
  'Private Cabana',
]);

/* =========================================================================
   2. CRYPTOGRAPHIC TOKEN, COOKIE & RATE LIMIT HELPERS
   ========================================================================= */
function hmacHex(input) {
  return crypto.createHmac('sha256', QR_SECRET).update(String(input)).digest('hex');
}

function hmacBase64Url(input) {
  return crypto.createHmac('sha256', QR_SECRET).update(String(input)).digest('base64url');
}

/**
 * Constant-time equality over fixed-length HMAC digests so input lengths cannot leak via timing.
 */
function safeEqual(a, b) {
  const digA = crypto.createHmac('sha256', QR_SECRET).update(String(a || '')).digest();
  const digB = crypto.createHmac('sha256', QR_SECRET).update(String(b || '')).digest();
  return crypto.timingSafeEqual(digA, digB);
}

function signQrToken(qrId) {
  const sig = hmacHex(`QR:${qrId}`).slice(0, 24);
  return `${qrId}.${sig}`;
}

function parseRawQrInput(rawInput) {
  const text = String(rawInput || '').trim();
  if (!text || text.length > 512) return '';

  try {
    if (/^https?:\/\//i.test(text)) {
      const url = new URL(text);
      const param = url.searchParams.get('qr');
      if (param) return param.trim();
    }
  } catch {
    // Fall through if not a strict URL
  }

  if (text.startsWith('LAYLAWN_QR:')) {
    return text.slice('LAYLAWN_QR:'.length).trim();
  }

  return text;
}

function verifyQrToken(rawInput) {
  const token = parseRawQrInput(rawInput);
  const parts = token.split('.');
  if (parts.length !== 2) return null;

  const [qrId, sig] = parts;
  if (!/^[A-Za-z0-9_-]{4,32}$/.test(qrId) || !/^[a-f0-9]{24}$/i.test(sig)) {
    return null;
  }

  const expectedSig = hmacHex(`QR:${qrId}`).slice(0, 24);
  if (!safeEqual(sig, expectedSig)) return null;

  const row = db
    .prepare('SELECT id, label, zone, preset_table, is_active FROM qr_tokens WHERE id = ?')
    .get(qrId);

  if (!row || Number(row.is_active) !== 1) return null;
  return row;
}

function createQrSessionToken(qrRow) {
  const expiresAt = Date.now() + 3 * 60 * 60 * 1000;
  const payload = {
    qrId: qrRow.id,
    label: qrRow.label,
    zone: qrRow.zone,
    presetTable: qrRow.preset_table || '',
    iat: Date.now(),
    exp: expiresAt,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = hmacBase64Url(`SESSION:${encoded}`);
  return { sessionToken: `${encoded}.${sig}`, payload };
}

function verifyQrSessionToken(sessionToken) {
  const parts = String(sessionToken || '').trim().split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  const expectedSig = hmacBase64Url(`SESSION:${encoded}`);
  if (!safeEqual(sig, expectedSig)) return null;

  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (!payload || !payload.qrId || Date.now() > Number(payload.exp || 0)) {
      return null;
    }
    const row = db
      .prepare('SELECT id, label, zone, is_active FROM qr_tokens WHERE id = ?')
      .get(payload.qrId);
    if (!row || Number(row.is_active) !== 1) return null;
    return payload;
  } catch {
    return null;
  }
}

const STAFF_COOKIE_NAME = 'laylawn_staff_session';
const STAFF_SESSION_TTL_MS = 8 * 60 * 60 * 1000;

function createStaffSessionToken() {
  const payload = {
    sub: 'staff',
    jti: crypto.randomBytes(8).toString('hex'),
    iat: Date.now(),
    exp: Date.now() + STAFF_SESSION_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = hmacBase64Url(`STAFF:${encoded}`);
  return `${encoded}.${sig}`;
}

function verifyStaffSessionToken(token) {
  if (!STAFF_PIN_HASH) return null;
  const parts = String(token || '').trim().split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  const expectedSig = hmacBase64Url(`STAFF:${encoded}`);
  if (!safeEqual(sig, expectedSig)) return null;

  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (!payload || payload.sub !== 'staff' || Date.now() > Number(payload.exp || 0)) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

function parseCookies(cookieHeader) {
  const map = new Map();
  if (!cookieHeader) return map;
  for (const part of String(cookieHeader).split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (!key) continue;
    try {
      map.set(key, decodeURIComponent(val));
    } catch {
      // Ignore malformed percent-encoded cookie values
    }
  }
  return map;
}

function getStaffTokenFromRequest(req) {
  const cookies = parseCookies(req.headers.cookie);
  const cookieToken = cookies.get(STAFF_COOKIE_NAME);
  if (cookieToken) return cookieToken;

  const authHeader = String(req.headers.authorization || '');
  if (authHeader.startsWith('Bearer ')) {
    return authHeader.slice('Bearer '.length).trim();
  }
  return '';
}

function signOrderReceiptToken(orderCode) {
  return hmacBase64Url(`RECEIPT:${orderCode}`);
}

function isPrivateOrLocalOrigin(origin) {
  return /^https?:\/\/(localhost|127\.0\.0\.1|10\.|192\.168\.|172\.(1[6-9]|2\d|3[0-1])\.)/i.test(
    origin || ''
  );
}

function normalizeHttpOrigin(rawOrigin) {
  try {
    const parsed = new URL(String(rawOrigin || '').trim());
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    if (parsed.username || parsed.password) return null;
    return parsed.origin;
  } catch {
    return null;
  }
}

function getLocalNetworkOrigins(reqOrigin, boundPort = PORT) {
  const origins = [];
  const publicUrl = normalizeHttpOrigin(process.env.PUBLIC_URL);
  if (publicUrl) origins.push(publicUrl);

  const safeReqOrigin = normalizeHttpOrigin(reqOrigin);
  if (safeReqOrigin && !origins.includes(safeReqOrigin)) origins.push(safeReqOrigin);

  if (!safeReqOrigin || isPrivateOrLocalOrigin(safeReqOrigin)) {
    const interfaces = os.networkInterfaces();
    for (const name of Object.keys(interfaces)) {
      for (const iface of interfaces[name] || []) {
        if (iface.family === 'IPv4' && !iface.internal) {
          const lanUrl = `http://${iface.address}:${boundPort}`;
          if (!origins.includes(lanUrl)) origins.push(lanUrl);
        }
      }
    }
    const localhostUrl = `http://localhost:${boundPort}`;
    if (!origins.includes(localhostUrl)) origins.push(localhostUrl);
  }
  return origins;
}

/**
 * In-memory sliding-window rate limiter (zero external dependency).
 */
function createRateLimiter({ windowMs, max, keyPrefix }) {
  const hits = new Map();
  const timer = setInterval(() => {
    const cutoff = Date.now() - windowMs;
    for (const [key, timestamps] of hits.entries()) {
      const recent = timestamps.filter((t) => t > cutoff);
      if (recent.length === 0) hits.delete(key);
      else hits.set(key, recent);
    }
  }, Math.min(windowMs, 60_000));
  timer.unref();

  return function rateLimitMiddleware(req, res, next) {
    const now = Date.now();
    const cutoff = now - windowMs;
    const ip = req.ip || req.socket?.remoteAddress || 'unknown';
    const key = `${keyPrefix}:${ip}`;
    const recent = (hits.get(key) || []).filter((t) => t > cutoff);

    if (recent.length >= max) {
      const retryAfterSec = Math.max(1, Math.ceil((recent[0] + windowMs - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      return res.status(429).json({
        error: `Too many requests. Please wait ${retryAfterSec}s before trying again.`,
      });
    }

    recent.push(now);
    hits.set(key, recent);
    next();
  };
}

const apiLimiter = createRateLimiter({ windowMs: 60_000, max: 300, keyPrefix: 'api' });
const loginLimiter = createRateLimiter({ windowMs: 15 * 60_000, max: 5, keyPrefix: 'login' });
const qrVerifyLimiter = createRateLimiter({ windowMs: 5 * 60_000, max: 30, keyPrefix: 'qr' });
const orderLimiter = createRateLimiter({ windowMs: 10 * 60_000, max: 25, keyPrefix: 'order' });
const trackLimiter = createRateLimiter({ windowMs: 5 * 60_000, max: 30, keyPrefix: 'track' });

/* Seed one default active Restaurant QR code if none exist yet */
const existingQrCount = db.prepare('SELECT COUNT(*) AS count FROM qr_tokens').get().count;
if (existingQrCount === 0) {
  db.prepare(
    'INSERT INTO qr_tokens (id, label, zone, preset_table, is_active, scan_count, created_at) VALUES (?, ?, ?, ?, 1, 0, ?)'
  ).run(
    'QR-LAYLAWN1',
    'Main Restaurant Floor QR',
    'Sakura Lawn & Obsidian Lounge',
    '',
    new Date().toISOString()
  );
}

/* =========================================================================
   3. EXPRESS APP SETUP & SECURITY MIDDLEWARE
   ========================================================================= */
const app = express();
app.disable('x-powered-by');
app.set('env', IS_PRODUCTION ? 'production' : 'development');
app.set('trust proxy', process.env.TRUST_PROXY !== undefined ? Number(process.env.TRUST_PROXY) || 1 : 1);

const ALLOWED_CORS_ORIGINS = new Set(
  [process.env.PUBLIC_URL, ...String(process.env.CORS_ORIGIN || '').split(',')]
    .map((o) => normalizeHttpOrigin(o))
    .filter(Boolean)
);

const BLOCKED_PATH_RE = /(?:^|\/)\.|%00|\0|\.\.|\/(?:server\.js|package(?:-lock)?\.json|dockerfile|entrypoint\.sh|readme\.md|test\/.*)$|\.(?:db|db-shm|db-wal|sqlite|sqlite3|env|sql|log|bak|pem|key|crt)$/i;

const CSP_HEADER = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' https://cdn.tailwindcss.com",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com",
  "img-src 'self' data: blob:",
  "media-src 'self' blob:",
  "connect-src 'self'",
  "worker-src 'none'",
  "frame-ancestors 'none'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ');

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('X-DNS-Prefetch-Control', 'off');
  res.setHeader('X-Permitted-Cross-Domain-Policies', 'none');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  res.setHeader('Permissions-Policy', 'camera=(self), microphone=(), geolocation=()');
  res.setHeader('Content-Security-Policy', CSP_HEADER);
  if (req.secure) {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  next();
});

// Block dotfiles, internal databases, backups, and sensitive config paths before static/routes
app.use((req, res, next) => {
  let decodedPath = req.path;
  try {
    decodedPath = decodeURIComponent(req.path);
  } catch {
    return res.status(400).json({ error: 'Malformed request path.' });
  }
  if (BLOCKED_PATH_RE.test(decodedPath) || BLOCKED_PATH_RE.test(req.path)) {
    return res.status(404).type('text/plain').send('Not Found');
  }
  next();
});

// Strict same-origin / allowlisted CORS enforcement (no wildcard *)
app.use((req, res, next) => {
  const originHeader = req.headers.origin;
  if (!originHeader) {
    return next();
  }

  const reqOrigin = normalizeHttpOrigin(originHeader);
  const hostHeader = req.get('host');
  const currentServerOrigin = hostHeader ? normalizeHttpOrigin(`${req.protocol}://${hostHeader}`) : null;
  const isAllowed = Boolean(
    reqOrigin && ((currentServerOrigin && reqOrigin === currentServerOrigin) || ALLOWED_CORS_ORIGINS.has(reqOrigin))
  );

  if (!isAllowed) {
    if (req.path.startsWith('/api') || req.method === 'OPTIONS') {
      return res.status(403).json({ error: 'Forbidden: Cross-origin request denied.' });
    }
    return next();
  }

  res.setHeader('Access-Control-Allow-Origin', reqOrigin);
  res.setHeader('Vary', 'Origin');
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-LayLawn-Admin, X-QR-Session');
  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }
  next();
});

app.use('/api', apiLimiter);
app.use(express.json({ limit: '128kb' }));

/**
 * Pre-compresses hot static & menu payloads in memory (br + gzip) so high-concurrency
 * bursts never touch disk I/O or burn per-request compression CPU.
 */
function buildCachedAsset(buffer, contentType, cacheControl) {
  const etag = `"${crypto.createHash('sha1').update(buffer).digest('hex').slice(0, 16)}"`;
  return {
    contentType,
    cacheControl,
    etag,
    raw: buffer,
    gzip: zlib.gzipSync(buffer, { level: 6 }),
    br: zlib.brotliCompressSync(buffer, {
      params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 5 },
    }),
  };
}

const CACHED_ASSETS = new Map([
  [
    '/',
    buildCachedAsset(
      fs.readFileSync(path.join(__dirname, 'public', 'index.html')),
      'text/html; charset=utf-8',
      'public, max-age=0, s-maxage=3600, stale-while-revalidate=300'
    ),
  ],
  [
    '/admin.html',
    buildCachedAsset(
      fs.readFileSync(path.join(__dirname, 'public', 'admin.html')),
      'text/html; charset=utf-8',
      'private, no-cache'
    ),
  ],
  [
    '/data/menu-data.js',
    buildCachedAsset(
      fs.readFileSync(path.join(__dirname, 'data', 'menu-data.js')),
      'application/javascript; charset=utf-8',
      'public, max-age=3600, s-maxage=86400'
    ),
  ],
  [
    '/vendor/jsqr.js',
    buildCachedAsset(
      fs.readFileSync(path.join(__dirname, 'node_modules', 'jsqr', 'dist', 'jsQR.js')),
      'application/javascript; charset=utf-8',
      'public, max-age=86400, s-maxage=86400'
    ),
  ],
  [
    '/api/menu',
    buildCachedAsset(
      Buffer.from(JSON.stringify({ categories: MENU_DATA, spotlight: SPOTLIGHT_DISHES }), 'utf8'),
      'application/json; charset=utf-8',
      'public, max-age=60, s-maxage=3600'
    ),
  ],
]);
CACHED_ASSETS.set('/index.html', CACHED_ASSETS.get('/'));

function serveCachedAsset(asset) {
  return (req, res) => {
    res.setHeader('Content-Type', asset.contentType);
    res.setHeader('Cache-Control', asset.cacheControl);
    res.setHeader('ETag', asset.etag);
    res.setHeader('Vary', 'Accept-Encoding');

    if (req.headers['if-none-match'] === asset.etag) {
      return res.status(304).end();
    }

    const enc = String(req.headers['accept-encoding'] || '');
    if (enc.includes('br')) {
      res.setHeader('Content-Encoding', 'br');
      return res.send(asset.br);
    }
    if (enc.includes('gzip')) {
      res.setHeader('Content-Encoding', 'gzip');
      return res.send(asset.gzip);
    }
    return res.send(asset.raw);
  };
}

app.get('/', serveCachedAsset(CACHED_ASSETS.get('/')));
app.get('/index.html', serveCachedAsset(CACHED_ASSETS.get('/index.html')));
app.get('/admin.html', serveCachedAsset(CACHED_ASSETS.get('/admin.html')));
app.get('/data/menu-data.js', serveCachedAsset(CACHED_ASSETS.get('/data/menu-data.js')));
app.get('/vendor/jsqr.js', serveCachedAsset(CACHED_ASSETS.get('/vendor/jsqr.js')));

app.use(express.static(path.join(__dirname, 'public'), { maxAge: '1h', dotfiles: 'deny', index: false }));

function requireStaffAuth(req, res, next) {
  if (!STAFF_PIN_HASH) {
    return res.status(503).json({
      error: 'Staff Portal is disabled until STAFF_PIN is configured on the server.',
    });
  }

  const token = getStaffTokenFromRequest(req);
  const session = verifyStaffSessionToken(token);
  if (!session) {
    return res.status(401).json({ error: 'Unauthorized: Staff session missing or expired.' });
  }

  // CSRF defense-in-depth: mutating admin actions require explicit custom header
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    const csrfHeader = req.headers['x-laylawn-admin'];
    if (csrfHeader !== '1') {
      return res.status(403).json({ error: 'Forbidden: Missing admin request header.' });
    }
  }

  req.staffSession = session;
  next();
}

function isPlainObject(val) {
  return Boolean(val) && typeof val === 'object' && !Array.isArray(val);
}

/**
 * Validates and sanitizes form/API strings: rejects non-strings and strips ASCII control chars.
 */
function sanitizeStringInput(val, maxLen = 120) {
  if (val === undefined || val === null) return '';
  if (typeof val !== 'string' || val.includes('\0')) return null;
  return val
    .replace(/[\u0001-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function normalizePhoneDigits(phone) {
  return String(phone || '').replace(/\D/g, '');
}

const ALLOWED_CODE_TABLES = new Map([
  ['orders', 'order_code'],
  ['reservations', 'ref_code'],
]);

function generateUniqueCode(prefix, table) {
  const column = ALLOWED_CODE_TABLES.get(table);
  if (!column) throw new Error('Invalid code table');

  for (let i = 0; i < 8; i++) {
    const hex = crypto.randomBytes(4).toString('hex').toUpperCase();
    const code = `${prefix}-${hex}`;
    const exists = db.prepare(`SELECT 1 FROM ${table} WHERE ${column} = ?`).get(code);
    if (!exists) return code;
  }
  return `${prefix}-${crypto.randomBytes(5).toString('hex').toUpperCase()}`;
}

function formatOrderRow(row) {
  return {
    id: row.id,
    orderCode: row.order_code,
    orderType: row.order_type,
    tableNumber: row.table_number,
    qrTokenId: row.qr_token_id,
    customerName: row.customer_name,
    customerPhone: row.customer_phone,
    deliveryAddress: row.delivery_address,
    deliveryLandmark: row.delivery_landmark,
    cashChangeNote: row.cash_change_note,
    paymentMethod: row.payment_method,
    paymentStatus: row.payment_status,
    items: JSON.parse(row.items_json || '[]'),
    subtotal: row.subtotal,
    gstAmount: row.gst_amount,
    deliveryFee: row.delivery_fee,
    totalAmount: row.total_amount,
    notes: row.notes,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function setStaffSessionCookie(res, req, token) {
  const parts = [
    `${STAFF_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'HttpOnly',
    'SameSite=Strict',
    'Path=/api/admin',
    `Max-Age=${Math.floor(STAFF_SESSION_TTL_MS / 1000)}`,
  ];
  if (req.secure) parts.push('Secure');
  res.setHeader('Set-Cookie', parts.join('; '));
}

function clearStaffSessionCookie(res, req) {
  const parts = [
    `${STAFF_COOKIE_NAME}=`,
    'HttpOnly',
    'SameSite=Strict',
    'Path=/api/admin',
    'Max-Age=0',
  ];
  if (req.secure) parts.push('Secure');
  res.setHeader('Set-Cookie', parts.join('; '));
}

/* =========================================================================
   4. PUBLIC CUSTOMER API ROUTES
   ========================================================================= */
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, restaurant: 'The Lay Lawn', time: new Date().toISOString() });
});

app.get('/api/menu', serveCachedAsset(CACHED_ASSETS.get('/api/menu')));

app.post('/api/qr/verify', qrVerifyLimiter, (req, res) => {
  if (!isPlainObject(req.body)) {
    return res.status(400).json({ unlocked: false, error: 'Invalid request body.' });
  }
  const rawQr = req.body.qrContent ?? req.body.token ?? '';
  if (typeof rawQr !== 'string' || rawQr.includes('\0') || rawQr.length > 512) {
    return res.status(400).json({ unlocked: false, error: 'Invalid QR payload.' });
  }

  const qrRow = verifyQrToken(rawQr);
  if (!qrRow) {
    return res.status(401).json({
      unlocked: false,
      error: 'Invalid or deactivated restaurant QR code. Please scan an official The Lay Lawn QR code.',
    });
  }

  db.prepare('UPDATE qr_tokens SET scan_count = scan_count + 1 WHERE id = ?').run(qrRow.id);
  const { sessionToken, payload } = createQrSessionToken(qrRow);

  res.json({
    unlocked: true,
    sessionToken,
    qrId: payload.qrId,
    label: payload.label,
    zone: payload.zone,
    presetTable: payload.presetTable,
    expiresAt: payload.exp,
  });
});

app.post('/api/qr/validate-session', (req, res) => {
  if (req.body !== undefined && !isPlainObject(req.body)) {
    return res.status(400).json({ unlocked: false, error: 'Invalid request body.' });
  }
  const token =
    typeof req.body?.sessionToken === 'string'
      ? req.body.sessionToken
      : typeof req.headers['x-qr-session'] === 'string'
        ? req.headers['x-qr-session']
        : '';
  const payload = verifyQrSessionToken(token);
  if (!payload) {
    return res.json({ unlocked: false });
  }
  res.json({
    unlocked: true,
    qrId: payload.qrId,
    label: payload.label,
    zone: payload.zone,
    presetTable: payload.presetTable,
    expiresAt: payload.exp,
  });
});

app.post('/api/orders', orderLimiter, (req, res) => {
  if (!isPlainObject(req.body)) {
    return res.status(400).json({ error: 'Invalid JSON request object.' });
  }
  const {
    orderType,
    tableNumber,
    qrSessionToken,
    customerName,
    customerPhone,
    deliveryAddress,
    deliveryLandmark,
    cashChangeNote,
    notes,
    items,
  } = req.body;

  if (orderType !== 'dine_in' && orderType !== 'delivery') {
    return res.status(400).json({ error: 'Invalid order type. Must be dine_in or delivery.' });
  }

  let verifiedQrSession = null;
  if (orderType === 'dine_in') {
    const token =
      typeof qrSessionToken === 'string'
        ? qrSessionToken
        : typeof req.headers['x-qr-session'] === 'string'
          ? req.headers['x-qr-session']
          : '';
    verifiedQrSession = verifyQrSessionToken(token);
    if (!verifiedQrSession) {
      return res.status(403).json({
        error: 'Booking a restaurant order is locked until you scan a valid The Lay Lawn QR code.',
        code: 'QR_SCAN_REQUIRED',
      });
    }
  }

  if (!Array.isArray(items) || items.length === 0 || items.length > 50) {
    return res.status(400).json({ error: 'Your order cart is empty or exceeds item limits.' });
  }

  const canonicalItems = [];
  let subtotal = 0;
  let totalItemCount = 0;

  for (const rawItem of items) {
    if (!isPlainObject(rawItem)) {
      return res.status(400).json({ error: 'Invalid cart item payload.' });
    }
    const name = sanitizeStringInput(rawItem.name, 120);
    const variantLabel = sanitizeStringInput(rawItem.variantLabel, 80);
    const qty = Number(rawItem.qty);

    if (name === null || variantLabel === null) {
      return res.status(400).json({ error: 'Invalid cart item field.' });
    }
    if (!Number.isInteger(qty) || qty < 1 || qty > 50) {
      return res.status(400).json({ error: `Invalid quantity for "${name || 'item'}".` });
    }
    totalItemCount += qty;
    if (totalItemCount > 100) {
      return res.status(400).json({ error: 'Maximum 100 total items allowed per order.' });
    }

    const menuRecord = PRICE_LOOKUP.get(`${name}__${variantLabel}`);
    if (!menuRecord) {
      return res.status(400).json({ error: `Dish not found on menu: ${name} (${variantLabel}).` });
    }

    const lineTotal = menuRecord.price * qty;
    subtotal += lineTotal;
    canonicalItems.push({
      name: menuRecord.name,
      variantLabel: menuRecord.variantLabel,
      unitPrice: menuRecord.price,
      qty,
      lineTotal,
    });
  }

  const cleanName = sanitizeStringInput(customerName, 80);
  const cleanPhone = sanitizeStringInput(customerPhone, 24);
  if (cleanName === null || cleanPhone === null) {
    return res.status(400).json({ error: 'Invalid customer contact format.' });
  }
  const phoneDigits = normalizePhoneDigits(cleanPhone);

  if (cleanName.length < 2 || cleanName.length > 80) {
    return res.status(400).json({ error: 'Please enter your full name.' });
  }
  if (phoneDigits.length < 10 || phoneDigits.length > 15) {
    return res.status(400).json({ error: 'Please enter a valid 10-digit phone number.' });
  }

  let cleanTable = '';
  let cleanAddress = '';
  let cleanLandmark = '';
  let cleanChangeNote = '';
  let paymentMethod = 'COD';

  if (orderType === 'dine_in') {
    const tableVal = sanitizeStringInput(tableNumber, 24);
    if (tableVal === null || !/^[A-Za-z0-9\s\-_#]{1,24}$/.test(tableVal)) {
      return res.status(400).json({ error: 'Please enter a valid table number (letters/numbers only).' });
    }
    cleanTable = tableVal;
    paymentMethod = 'CASH_AT_TABLE';
  } else {
    const addrVal = sanitizeStringInput(deliveryAddress, 300);
    const landmarkVal = sanitizeStringInput(deliveryLandmark, 120);
    const changeVal = sanitizeStringInput(cashChangeNote, 60);
    if (addrVal === null || landmarkVal === null || changeVal === null) {
      return res.status(400).json({ error: 'Invalid delivery field format.' });
    }
    if (addrVal.length < 6 || addrVal.length > 300) {
      return res.status(400).json({ error: 'Please enter a complete delivery address for Cash on Delivery.' });
    }
    cleanAddress = addrVal;
    cleanLandmark = landmarkVal;
    cleanChangeNote = changeVal;
    paymentMethod = 'COD';
  }

  const cleanNotes = sanitizeStringInput(notes, 250);
  if (cleanNotes === null) {
    return res.status(400).json({ error: 'Invalid order notes format.' });
  }
  const gstAmount = Math.round(subtotal * 0.05);
  const deliveryFee = orderType === 'delivery' ? (subtotal >= 499 ? 0 : 40) : 0;
  const totalAmount = subtotal + gstAmount + deliveryFee;

  const orderCode = generateUniqueCode('LL', 'orders');
  const now = new Date().toISOString();

  db.prepare(`
    INSERT INTO orders (
      order_code, order_type, table_number, qr_token_id,
      customer_name, customer_phone, delivery_address, delivery_landmark,
      cash_change_note, payment_method, payment_status, items_json,
      subtotal, gst_amount, delivery_fee, total_amount, notes, status, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?, ?, ?, ?, ?, 'pending', ?, ?)
  `).run(
    orderCode,
    orderType,
    cleanTable,
    verifiedQrSession ? verifiedQrSession.qrId : '',
    cleanName,
    cleanPhone,
    cleanAddress,
    cleanLandmark,
    cleanChangeNote,
    paymentMethod,
    JSON.stringify(canonicalItems),
    subtotal,
    gstAmount,
    deliveryFee,
    totalAmount,
    cleanNotes,
    now,
    now
  );

  const savedRow = db.prepare('SELECT * FROM orders WHERE order_code = ?').get(orderCode);
  const order = formatOrderRow(savedRow);

  res.status(201).json({
    order,
    receiptSig: signOrderReceiptToken(order.orderCode),
  });
});

app.get('/api/orders/track', trackLimiter, (req, res) => {
  const codeRaw = sanitizeStringInput(req.query.code, 24);
  const phoneRaw = sanitizeStringInput(req.query.phone, 24);
  const sigRaw = sanitizeStringInput(req.query.sig, 128);
  if (codeRaw === null || phoneRaw === null || sigRaw === null) {
    return res.status(400).json({ error: 'Invalid query parameters.' });
  }
  const code = codeRaw.toUpperCase();
  const phoneInput = normalizePhoneDigits(phoneRaw);
  const receiptSig = sigRaw;

  if (!/^LL-[A-Z0-9]{6,10}$/.test(code)) {
    return res.status(400).json({ error: 'Valid Order ID is required.' });
  }

  const row = db.prepare('SELECT * FROM orders WHERE order_code = ?').get(code);
  if (!row) {
    return res.status(404).json({ error: 'Order not found. Please check your Order ID.' });
  }

  const sigValid = Boolean(receiptSig) && safeEqual(receiptSig, signOrderReceiptToken(row.order_code));
  const storedDigits = normalizePhoneDigits(row.customer_phone);
  const phoneMatches =
    phoneInput.length >= 10 &&
    (storedDigits === phoneInput || storedDigits.slice(-10) === phoneInput.slice(-10));

  if (!sigValid && !phoneMatches) {
    return res.status(403).json({
      error: 'Please enter the full 10-digit phone number used when placing this order.',
    });
  }

  res.json({ order: formatOrderRow(row) });
});

app.post('/api/reservations', orderLimiter, (req, res) => {
  if (!isPlainObject(req.body)) {
    return res.status(400).json({ error: 'Invalid JSON request object.' });
  }
  const { customerName, customerPhone, date, timeSlot, guests, seating, shortlist } = req.body;

  const cleanName = sanitizeStringInput(customerName, 80);
  const cleanPhone = sanitizeStringInput(customerPhone, 24);
  const cleanDate = sanitizeStringInput(date, 20);
  const cleanTime = sanitizeStringInput(timeSlot, 20);
  const cleanGuests = sanitizeStringInput(guests, 40);
  const cleanSeating = sanitizeStringInput(seating, 40);

  if (
    cleanName === null ||
    cleanPhone === null ||
    cleanDate === null ||
    cleanTime === null ||
    cleanGuests === null ||
    cleanSeating === null
  ) {
    return res.status(400).json({ error: 'Invalid reservation field format.' });
  }

  if (cleanName.length < 2 || cleanName.length > 80) {
    return res.status(400).json({ error: 'Please enter your full name.' });
  }
  if (normalizePhoneDigits(cleanPhone).length < 10 || normalizePhoneDigits(cleanPhone).length > 15) {
    return res.status(400).json({ error: 'Please enter a valid 10-digit phone number.' });
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(cleanDate) || Number.isNaN(Date.parse(`${cleanDate}T00:00:00Z`))) {
    return res.status(400).json({ error: 'Please select a valid reservation date.' });
  }
  if (!ALLOWED_RESERVATION_SLOTS.has(cleanTime)) {
    return res.status(400).json({ error: 'Please select a valid time slot.' });
  }
  if (!/^[A-Za-z0-9+\s()-]{1,40}$/.test(cleanGuests)) {
    return res.status(400).json({ error: 'Please select party size.' });
  }
  if (!ALLOWED_RESERVATION_SEATING.has(cleanSeating)) {
    return res.status(400).json({ error: 'Please select a valid seating area.' });
  }

  const safeShortlist = [];
  if (Array.isArray(shortlist)) {
    for (const item of shortlist.slice(0, 30)) {
      if (!isPlainObject(item)) continue;
      const name = sanitizeStringInput(item.name, 120);
      const variantLabel = sanitizeStringInput(item.variantLabel, 80);
      const qty = Number(item.qty);
      if (
        name !== null &&
        variantLabel !== null &&
        PRICE_LOOKUP.has(`${name}__${variantLabel}`) &&
        Number.isInteger(qty) &&
        qty >= 1 &&
        qty <= 50
      ) {
        safeShortlist.push({ name, variantLabel, qty });
      }
    }
  }

  const refCode = generateUniqueCode('TLL', 'reservations');
  const now = new Date().toISOString();

  db.prepare(`
    INSERT INTO reservations (
      ref_code, customer_name, customer_phone, date, time_slot, guests, seating, shortlist_json, status, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'confirmed', ?)
  `).run(
    refCode,
    cleanName,
    cleanPhone,
    cleanDate,
    cleanTime,
    cleanGuests,
    cleanSeating,
    JSON.stringify(safeShortlist),
    now
  );

  const row = db.prepare('SELECT * FROM reservations WHERE ref_code = ?').get(refCode);
  res.status(201).json({
    reservation: {
      refCode: row.ref_code,
      customerName: row.customer_name,
      customerPhone: row.customer_phone,
      date: row.date,
      timeSlot: row.time_slot,
      guests: row.guests,
      seating: row.seating,
      shortlist: JSON.parse(row.shortlist_json || '[]'),
      status: row.status,
      createdAt: row.created_at,
    },
  });
});

/* =========================================================================
   5. STAFF KITCHEN, COD DISPATCH & QR CODE STUDIO API
   ========================================================================= */
app.get('/api/admin/session', (req, res) => {
  if (!STAFF_PIN_HASH) {
    return res.json({ authenticated: false, configured: false });
  }
  const token = getStaffTokenFromRequest(req);
  const valid = Boolean(verifyStaffSessionToken(token));
  res.json({ authenticated: valid, configured: true });
});

app.post('/api/admin/login', loginLimiter, async (req, res) => {
  if (!STAFF_PIN_HASH) {
    return res.status(503).json({
      ok: false,
      error: 'Staff Portal is disabled until STAFF_PIN is configured on the server.',
    });
  }

  if (!isPlainObject(req.body) || typeof req.body.pin !== 'string') {
    return res.status(400).json({ ok: false, error: 'Please enter your Staff PIN.' });
  }

  const pin = req.body.pin.trim();
  if (!pin || pin.length > 64 || !(await verifySecretScrypt(pin, STAFF_PIN_HASH))) {
    return res.status(401).json({ ok: false, error: 'Incorrect Staff PIN.' });
  }

  const sessionToken = createStaffSessionToken();
  setStaffSessionCookie(res, req, sessionToken);
  res.json({ ok: true, token: sessionToken });
});

app.post('/api/admin/logout', (req, res) => {
  clearStaffSessionCookie(res, req);
  res.json({ ok: true });
});

app.get('/api/admin/dashboard', requireStaffAuth, (req, res) => {
  const orderRows = db.prepare('SELECT * FROM orders ORDER BY id DESC LIMIT 150').all();
  const reservationRows = db.prepare('SELECT * FROM reservations ORDER BY id DESC LIMIT 100').all();
  const qrRows = db.prepare('SELECT * FROM qr_tokens ORDER BY created_at DESC').all();

  const orders = orderRows.map(formatOrderRow);
  const reservations = reservationRows.map((r) => ({
    id: r.id,
    refCode: r.ref_code,
    customerName: r.customer_name,
    customerPhone: r.customer_phone,
    date: r.date,
    timeSlot: r.time_slot,
    guests: r.guests,
    seating: r.seating,
    shortlist: JSON.parse(r.shortlist_json || '[]'),
    status: r.status,
    createdAt: r.created_at,
  }));

  const qrCodes = qrRows.map((q) => ({
    id: q.id,
    label: q.label,
    zone: q.zone,
    presetTable: q.preset_table,
    isActive: Number(q.is_active) === 1,
    scanCount: q.scan_count,
    createdAt: q.created_at,
    token: signQrToken(q.id),
  }));

  const activeOrdersCount = orders.filter((o) => !['completed', 'cancelled'].includes(o.status)).length;
  const dineInCount = orders.filter((o) => o.orderType === 'dine_in').length;
  const codCount = orders.filter((o) => o.orderType === 'delivery').length;
  const totalRevenue = orders
    .filter((o) => o.status !== 'cancelled')
    .reduce((sum, o) => sum + Number(o.totalAmount || 0), 0);

  const reqOrigin = `${req.protocol}://${req.get('host')}`;

  res.json({
    orders,
    reservations,
    qrCodes,
    networkOrigins: getLocalNetworkOrigins(reqOrigin),
    stats: {
      activeOrdersCount,
      dineInCount,
      codCount,
      totalRevenue,
      activeQrCount: qrCodes.filter((q) => q.isActive).length,
      reservationsCount: reservations.length,
    },
  });
});

app.patch('/api/admin/orders/:code/status', requireStaffAuth, (req, res) => {
  const code = String(req.params.code || '').trim().toUpperCase();
  const status = String(req.body?.status || '').trim();
  const allowed = ['pending', 'confirmed', 'preparing', 'ready', 'out_for_delivery', 'completed', 'cancelled'];

  if (!/^LL-[A-Z0-9]{6,10}$/.test(code)) {
    return res.status(400).json({ error: 'Invalid order code.' });
  }
  if (!allowed.includes(status)) {
    return res.status(400).json({ error: 'Invalid status value.' });
  }

  const existing = db.prepare('SELECT * FROM orders WHERE order_code = ?').get(code);
  if (!existing) {
    return res.status(404).json({ error: 'Order not found.' });
  }

  const paymentStatus = status === 'completed' ? 'collected' : existing.payment_status;
  const now = new Date().toISOString();

  db.prepare('UPDATE orders SET status = ?, payment_status = ?, updated_at = ? WHERE order_code = ?').run(
    status,
    paymentStatus,
    now,
    code
  );

  const updated = db.prepare('SELECT * FROM orders WHERE order_code = ?').get(code);
  res.json({ order: formatOrderRow(updated) });
});

app.patch('/api/admin/reservations/:refCode/status', requireStaffAuth, (req, res) => {
  const refCode = String(req.params.refCode || '').trim().toUpperCase();
  const status = String(req.body?.status || '').trim();

  if (!/^TLL-[A-Z0-9]{6,10}$/.test(refCode)) {
    return res.status(400).json({ error: 'Invalid reservation reference.' });
  }
  if (!['confirmed', 'seated', 'cancelled'].includes(status)) {
    return res.status(400).json({ error: 'Invalid reservation status.' });
  }

  const info = db.prepare('UPDATE reservations SET status = ? WHERE ref_code = ?').run(status, refCode);
  if (info.changes === 0) {
    return res.status(404).json({ error: 'Reservation not found.' });
  }
  res.json({ ok: true, refCode, status });
});

app.post('/api/admin/qr/generate', requireStaffAuth, async (req, res) => {
  if (req.body !== undefined && !isPlainObject(req.body)) {
    return res.status(400).json({ error: 'Invalid request body.' });
  }
  const rawLabel = sanitizeStringInput(req.body?.label, 80);
  const rawZone = sanitizeStringInput(req.body?.zone, 80);
  const rawPresetTable = sanitizeStringInput(req.body?.presetTable, 20);
  if (rawLabel === null || rawZone === null || rawPresetTable === null) {
    return res.status(400).json({ error: 'Invalid QR metadata field format.' });
  }
  const label = rawLabel || 'Restaurant Table QR';
  const zone = rawZone || 'Main Dining';
  const presetTable = rawPresetTable;
  if (presetTable && !/^[A-Za-z0-9\s\-_#]{1,20}$/.test(presetTable)) {
    return res.status(400).json({ error: 'Invalid preset table format.' });
  }
  const requestedBase = req.body?.baseUrl ?? `${req.protocol}://${req.get('host')}`;
  const baseUrl = normalizeHttpOrigin(requestedBase);

  if (!baseUrl) {
    return res.status(400).json({ error: 'Invalid baseUrl. Must be a valid http:// or https:// origin.' });
  }

  const qrId = 'QR-' + crypto.randomBytes(4).toString('hex').toUpperCase();
  const now = new Date().toISOString();

  db.prepare(
    'INSERT INTO qr_tokens (id, label, zone, preset_table, is_active, scan_count, created_at) VALUES (?, ?, ?, ?, 1, 0, ?)'
  ).run(qrId, label, zone, presetTable, now);

  const token = signQrToken(qrId);
  const scanUrl = `${baseUrl}/?qr=${encodeURIComponent(token)}`;
  const qrDataUrl = await QRCode.toDataURL(scanUrl, {
    width: 520,
    margin: 2,
    errorCorrectionLevel: 'M',
    color: { dark: '#090A0C', light: '#FFFFFF' },
  });

  res.status(201).json({
    qr: {
      id: qrId,
      label,
      zone,
      presetTable,
      isActive: true,
      scanCount: 0,
      createdAt: now,
      token,
      scanUrl,
      qrDataUrl,
    },
  });
});

app.get('/api/admin/qr/:id/image', requireStaffAuth, async (req, res) => {
  const qrId = String(req.params.id || '').trim();
  if (!/^[A-Za-z0-9_-]{4,32}$/.test(qrId)) {
    return res.status(400).json({ error: 'Invalid QR ID format.' });
  }

  const requestedBase = req.query.baseUrl || `${req.protocol}://${req.get('host')}`;
  const baseUrl = normalizeHttpOrigin(requestedBase);
  if (!baseUrl) {
    return res.status(400).json({ error: 'Invalid baseUrl. Must be a valid http:// or https:// origin.' });
  }

  const row = db.prepare('SELECT * FROM qr_tokens WHERE id = ?').get(qrId);
  if (!row) return res.status(404).json({ error: 'QR token not found.' });

  const token = signQrToken(row.id);
  const scanUrl = `${baseUrl}/?qr=${encodeURIComponent(token)}`;
  const qrDataUrl = await QRCode.toDataURL(scanUrl, {
    width: 520,
    margin: 2,
    errorCorrectionLevel: 'M',
    color: { dark: '#090A0C', light: '#FFFFFF' },
  });

  res.json({ id: row.id, scanUrl, qrDataUrl, token });
});

app.patch('/api/admin/qr/:id/toggle', requireStaffAuth, (req, res) => {
  const qrId = String(req.params.id || '').trim();
  if (!/^[A-Za-z0-9_-]{4,32}$/.test(qrId)) {
    return res.status(400).json({ error: 'Invalid QR ID format.' });
  }

  const row = db.prepare('SELECT is_active FROM qr_tokens WHERE id = ?').get(qrId);
  if (!row) return res.status(404).json({ error: 'QR token not found.' });

  const nextState = Number(row.is_active) === 1 ? 0 : 1;
  db.prepare('UPDATE qr_tokens SET is_active = ? WHERE id = ?').run(nextState, qrId);
  res.json({ id: qrId, isActive: nextState === 1 });
});

app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

app.use((_req, res) => {
  res.status(404).type('text/plain').send('Not Found');
});

/* Error handler: never leak stack traces or internal errors to clients */
app.use((err, _req, res, _next) => {
  if (err && err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Invalid JSON request body.' });
  }
  console.error('Unhandled error:', IS_PRODUCTION ? err?.message || 'Internal error' : err);
  res.status(500).json({ error: 'Internal server error.' });
});

function startServer(port = PORT, host = '0.0.0.0') {
  const server = http.createServer(app);
  server.keepAliveTimeout = 65_000;
  server.headersTimeout = 66_000;

  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      console.error(
        `\n❌ Port ${port} is already in use. Stop the existing server or set a different PORT (e.g. PORT=3001).\n`
      );
    } else {
      console.error('\n❌ Failed to start server:', err);
    }
    if (require.main === module) {
      process.exit(1);
    }
  });

  server.listen({ port, host, backlog: 2048 }, () => {
    const addr = server.address();
    const actualPort = addr && typeof addr === 'object' ? addr.port : port;
    const origins = getLocalNetworkOrigins(`http://localhost:${actualPort}`, actualPort);
    console.log(`\n✨ The Lay Lawn Server running:`);
    origins.forEach((url) => console.log(`   → ${url}`));
    console.log(`   → Staff Kitchen & QR Portal: http://localhost:${actualPort}/admin.html\n`);
  });

  return server;
}

if (require.main === module) {
  startServer();
}

module.exports = { app, db, startServer, hashSecretScrypt, verifySecretScrypt };
