'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { DatabaseSync } = require('node:sqlite');
const express = require('express');
const QRCode = require('qrcode');

const { MENU_DATA, SPOTLIGHT_DISHES, buildPriceLookup } = require('./data/menu-data');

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
db.exec('PRAGMA journal_mode = WAL;');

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

const QR_SECRET = process.env.QR_SECRET || getOrCreateSetting('qr_secret', () => crypto.randomBytes(32).toString('hex'));
const STAFF_PIN = process.env.STAFF_PIN || getOrCreateSetting('staff_pin', () => '2026');

const PRICE_LOOKUP = buildPriceLookup();

/* =========================================================================
   2. CRYPTOGRAPHIC QR TOKEN & SESSION HELPERS
   ========================================================================= */
function hmacHex(input) {
  return crypto.createHmac('sha256', QR_SECRET).update(String(input)).digest('hex');
}

function hmacBase64Url(input) {
  return crypto.createHmac('sha256', QR_SECRET).update(String(input)).digest('base64url');
}

function safeEqual(a, b) {
  const bufA = Buffer.from(String(a || ''));
  const bufB = Buffer.from(String(b || ''));
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function signQrToken(qrId) {
  const sig = hmacHex(`QR:${qrId}`).slice(0, 24);
  return `${qrId}.${sig}`;
}

function parseRawQrInput(rawInput) {
  const text = String(rawInput || '').trim();
  if (!text) return '';

  // Support full URLs like http://192.168.1.10:3000/?qr=QR-XXXX.sig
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
  if (!qrId || !sig) return null;

  const expectedSig = hmacHex(`QR:${qrId}`).slice(0, 24);
  if (!safeEqual(sig, expectedSig)) return null;

  const row = db
    .prepare('SELECT id, label, zone, preset_table, is_active FROM qr_tokens WHERE id = ?')
    .get(qrId);

  if (!row || Number(row.is_active) !== 1) return null;
  return row;
}

function createQrSessionToken(qrRow) {
  const expiresAt = Date.now() + 3 * 60 * 60 * 1000; // 3 hours per dining session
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
  const expectedSig = hmacBase64Url(`SESSION:${encoded}`);
  if (!safeEqual(sig, expectedSig)) return null;

  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (!payload || !payload.qrId || Date.now() > Number(payload.exp || 0)) {
      return null;
    }
    const row = db.prepare('SELECT id, label, zone, is_active FROM qr_tokens WHERE id = ?').get(payload.qrId);
    if (!row || Number(row.is_active) !== 1) return null;
    return payload;
  } catch {
    return null;
  }
}

function signOrderReceiptToken(orderCode) {
  return hmacBase64Url(`RECEIPT:${orderCode}`);
}

function isPrivateOrLocalOrigin(origin) {
  return /^https?:\/\/(localhost|127\.0\.0\.1|10\.|192\.168\.|172\.(1[6-9]|2\d|3[0-1])\.)/i.test(origin || '');
}

function getLocalNetworkOrigins(reqOrigin, boundPort = PORT) {
  const origins = [];
  const publicUrl = String(process.env.PUBLIC_URL || '').trim().replace(/\/+$/, '');
  if (publicUrl) origins.push(publicUrl);
  if (reqOrigin && !origins.includes(reqOrigin)) origins.push(reqOrigin);

  // Only include local LAN/localhost candidates when running locally
  if (!reqOrigin || isPrivateOrLocalOrigin(reqOrigin)) {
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

/* Seed one default active Restaurant QR code if none exist yet */
const existingQrCount = db.prepare('SELECT COUNT(*) AS count FROM qr_tokens').get().count;
if (existingQrCount === 0) {
  db.prepare(
    'INSERT INTO qr_tokens (id, label, zone, preset_table, is_active, scan_count, created_at) VALUES (?, ?, ?, ?, 1, 0, ?)'
  ).run('QR-LAYLAWN1', 'Main Restaurant Floor QR', 'Sakura Lawn & Obsidian Lounge', '', new Date().toISOString());
}

/* =========================================================================
   3. EXPRESS APP SETUP & MIDDLEWARE
   ========================================================================= */
const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '512kb' }));

// Serve canonical menu data & local jsQR library before static middleware
app.get('/data/menu-data.js', (_req, res) => {
  res.sendFile(path.join(__dirname, 'data', 'menu-data.js'));
});

app.get('/vendor/jsqr.js', (_req, res) => {
  res.sendFile(path.join(__dirname, 'node_modules', 'jsqr', 'dist', 'jsQR.js'));
});

app.use(express.static(path.join(__dirname, 'public')));

function requireStaffAuth(req, res, next) {
  const pin = req.headers['x-staff-pin'];
  if (!safeEqual(pin, STAFF_PIN)) {
    return res.status(401).json({ error: 'Unauthorized: Invalid Staff PIN.' });
  }
  next();
}

function normalizePhoneDigits(phone) {
  return String(phone || '').replace(/\D/g, '');
}

function generateUniqueCode(prefix, table, column) {
  for (let i = 0; i < 8; i++) {
    const num = Math.floor(100000 + Math.random() * 900000);
    const code = `${prefix}-${num}`;
    const exists = db.prepare(`SELECT 1 FROM ${table} WHERE ${column} = ?`).get(code);
    if (!exists) return code;
  }
  return `${prefix}-${Date.now().toString().slice(-6)}`;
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

/* =========================================================================
   4. PUBLIC CUSTOMER API ROUTES
   ========================================================================= */
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, restaurant: 'The Lay Lawn', time: new Date().toISOString() });
});

app.get('/api/menu', (_req, res) => {
  res.json({ categories: MENU_DATA, spotlight: SPOTLIGHT_DISHES });
});

/**
 * Verifies a scanned QR code token and issues a session-scoped unlock token.
 * Note: Never persists across browser tabs unless the user scans the QR code.
 */
app.post('/api/qr/verify', (req, res) => {
  const rawQr = req.body?.qrContent || req.body?.token || '';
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

/**
 * Checks whether an existing tab sessionToken is still valid and active.
 */
app.post('/api/qr/validate-session', (req, res) => {
  const token = req.body?.sessionToken || req.headers['x-qr-session'] || '';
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

/**
 * Places either a QR-gated Dine-In order (with user-entered Table Number)
 * or a Cash on Delivery (COD) food delivery order.
 */
app.post('/api/orders', (req, res) => {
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
  } = req.body || {};

  if (orderType !== 'dine_in' && orderType !== 'delivery') {
    return res.status(400).json({ error: 'Invalid order type. Must be dine_in or delivery.' });
  }

  // STRICT SERVER-SIDE QR GATE FOR DINE-IN BOOKING ORDERS
  let verifiedQrSession = null;
  if (orderType === 'dine_in') {
    const token = qrSessionToken || req.headers['x-qr-session'] || '';
    verifiedQrSession = verifyQrSessionToken(token);
    if (!verifiedQrSession) {
      return res.status(403).json({
        error: 'Booking a restaurant order is locked until you scan a valid The Lay Lawn QR code.',
        code: 'QR_SCAN_REQUIRED',
      });
    }
  }

  // Validate items against authoritative menu data
  if (!Array.isArray(items) || items.length === 0 || items.length > 50) {
    return res.status(400).json({ error: 'Your order cart is empty.' });
  }

  const canonicalItems = [];
  let subtotal = 0;

  for (const rawItem of items) {
    const name = String(rawItem?.name || '').trim();
    const variantLabel = String(rawItem?.variantLabel || '').trim();
    const qty = Number(rawItem?.qty);

    if (!Number.isInteger(qty) || qty < 1 || qty > 50) {
      return res.status(400).json({ error: `Invalid quantity for "${name || 'item'}".` });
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

  // Validate customer details
  const cleanName = String(customerName || '').trim();
  const cleanPhone = String(customerPhone || '').trim();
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
    cleanTable = String(tableNumber || '').trim();
    if (!cleanTable || cleanTable.length > 24) {
      return res.status(400).json({ error: 'Please enter your table number.' });
    }
    paymentMethod = 'CASH_AT_TABLE';
  } else {
    cleanAddress = String(deliveryAddress || '').trim();
    cleanLandmark = String(deliveryLandmark || '').trim().slice(0, 120);
    cleanChangeNote = String(cashChangeNote || '').trim().slice(0, 60);
    if (cleanAddress.length < 6 || cleanAddress.length > 300) {
      return res.status(400).json({ error: 'Please enter a complete delivery address for Cash on Delivery.' });
    }
    paymentMethod = 'COD';
  }

  const cleanNotes = String(notes || '').trim().slice(0, 250);
  const gstAmount = Math.round(subtotal * 0.05);
  const deliveryFee = orderType === 'delivery' ? (subtotal >= 499 ? 0 : 40) : 0;
  const totalAmount = subtotal + gstAmount + deliveryFee;

  const orderCode = generateUniqueCode('LL', 'orders', 'order_code');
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

/**
 * Live order tracking endpoint (requires either signed receiptSig or matching phone last 4 digits).
 */
app.get('/api/orders/track', (req, res) => {
  const code = String(req.query.code || '').trim().toUpperCase();
  const phoneInput = normalizePhoneDigits(req.query.phone || '');
  const receiptSig = String(req.query.sig || '').trim();

  if (!code) {
    return res.status(400).json({ error: 'Order code is required.' });
  }

  const row = db.prepare('SELECT * FROM orders WHERE order_code = ?').get(code);
  if (!row) {
    return res.status(404).json({ error: 'Order not found. Please check your Order ID.' });
  }

  const sigValid = receiptSig && safeEqual(receiptSig, signOrderReceiptToken(row.order_code));
  const storedDigits = normalizePhoneDigits(row.customer_phone);
  const phoneMatches =
    phoneInput.length >= 4 &&
    (storedDigits === phoneInput || storedDigits.endsWith(phoneInput.slice(-4)));

  if (!sigValid && !phoneMatches) {
    return res.status(403).json({
      error: 'Please enter the phone number (or last 4 digits) used when placing this order.',
    });
  }

  res.json({ order: formatOrderRow(row) });
});

/**
 * Advance Table Reservation endpoint persisted in SQLite.
 */
app.post('/api/reservations', (req, res) => {
  const { customerName, customerPhone, date, timeSlot, guests, seating, shortlist } = req.body || {};

  const cleanName = String(customerName || '').trim();
  const cleanPhone = String(customerPhone || '').trim();
  const cleanDate = String(date || '').trim();
  const cleanTime = String(timeSlot || '').trim();
  const cleanGuests = String(guests || '').trim();
  const cleanSeating = String(seating || '').trim();

  if (cleanName.length < 2) return res.status(400).json({ error: 'Please enter your full name.' });
  if (normalizePhoneDigits(cleanPhone).length < 10) {
    return res.status(400).json({ error: 'Please enter a valid 10-digit phone number.' });
  }
  if (!cleanDate || !cleanTime || !cleanGuests || !cleanSeating) {
    return res.status(400).json({ error: 'Please complete all reservation fields.' });
  }

  const safeShortlist = Array.isArray(shortlist) ? shortlist.slice(0, 30) : [];
  const refCode = generateUniqueCode('TLL', 'reservations', 'ref_code');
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
app.post('/api/admin/login', (req, res) => {
  const pin = String(req.body?.pin || '').trim();
  if (!safeEqual(pin, STAFF_PIN)) {
    return res.status(401).json({ ok: false, error: 'Incorrect Staff PIN.' });
  }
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
  const label = String(req.body?.label || '').trim() || 'Restaurant Table QR';
  const zone = String(req.body?.zone || '').trim() || 'Main Dining';
  const presetTable = String(req.body?.presetTable || '').trim().slice(0, 20);
  const baseUrl = String(req.body?.baseUrl || `${req.protocol}://${req.get('host')}`).replace(/\/+$/, '');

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
  const baseUrl = String(req.query.baseUrl || `${req.protocol}://${req.get('host')}`).replace(/\/+$/, '');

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
  const row = db.prepare('SELECT is_active FROM qr_tokens WHERE id = ?').get(qrId);
  if (!row) return res.status(404).json({ error: 'QR token not found.' });

  const nextState = Number(row.is_active) === 1 ? 0 : 1;
  db.prepare('UPDATE qr_tokens SET is_active = ? WHERE id = ?').run(nextState, qrId);
  res.json({ id: qrId, isActive: nextState === 1 });
});

function startServer(port = PORT, host = '0.0.0.0') {
  const server = app.listen(port, host, (err) => {
    if (err) {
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
      return;
    }

    const addr = server.address();
    const actualPort = addr && typeof addr === 'object' ? addr.port : port;
    const origins = getLocalNetworkOrigins(`http://localhost:${actualPort}`, actualPort);
    console.log(`\n✨ The Lay Lawn Server running:`);
    origins.forEach((url) => console.log(`   → ${url}`));
    console.log(`   → Staff Kitchen & QR Portal: http://localhost:${actualPort}/admin.html (PIN: ${STAFF_PIN})\n`);
  });
  return server;
}

if (require.main === module) {
  startServer();
}

module.exports = { app, db, startServer };
