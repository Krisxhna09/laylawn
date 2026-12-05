'use strict';

const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const { MENU_DATA, SPOTLIGHT_DISHES, buildPriceLookup } = require('../data/menu-data');

const TEMP_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'laylawn-test-'));
process.env.DATA_DIR = TEMP_DATA_DIR;
process.env.STAFF_PIN = 'test-pin-948271';
process.env.QR_SECRET = 'test-qr-secret-key-for-ci-only';

const { db, startServer, hashSecretScrypt, verifySecretScrypt } = require('../server');

let server;
let baseUrl;
let staffCookie = '';
const STAFF_PIN = process.env.STAFF_PIN;

async function jsonReq(endpoint, options = {}) {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  if (options.useStaffAuth) {
    headers.Cookie = staffCookie;
    headers['X-LayLawn-Admin'] = '1';
  }
  const res = await fetch(`${baseUrl}${endpoint}`, { ...options, headers });
  const text = await res.text();
  let data = null;
  try {
    data = JSON.parse(text);
  } catch {
    data = text;
  }
  return { status: res.status, headers: res.headers, data };
}

describe('The Lay Lawn Full-Stack & Security Suite', () => {
  before(async () => {
    await new Promise((resolve) => {
      server = startServer(0, '127.0.0.1');
      server.once('listening', () => {
        const addr = server.address();
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });
  });

  after(async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    try {
      db.close();
    } catch {}
    fs.rmSync(TEMP_DATA_DIR, { recursive: true, force: true });
  });

  it('has complete canonical menu data (16 categories, 142 dishes, 6 spotlight dishes)', () => {
    const lookup = buildPriceLookup();
    let totalDishes = 0;
    for (const c of MENU_DATA) {
      if (c.subgroups) {
        c.subgroups.forEach((sg) => {
          totalDishes += sg.items.length;
        });
      } else {
        totalDishes += c.items.length;
      }
    }

    assert.equal(MENU_DATA.length, 16);
    assert.equal(totalDishes, 142);
    assert.equal(SPOTLIGHT_DISHES.length, 6);

    for (const s of SPOTLIGHT_DISHES) {
      for (const v of s.variants) {
        const key = `${v.canonicalName || s.menuName}__${v.canonicalVariant || v.label}`;
        assert.ok(lookup.has(key), `Missing canonical price mapping for ${key}`);
      }
    }
  });

  it('serves hardened security headers, precompressed assets, ETag 304, and blocks stack leakage', async () => {
    const res = await fetch(`${baseUrl}/`, {
      headers: { 'Accept-Encoding': 'gzip, br' },
    });
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('x-powered-by'), null);
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(res.headers.get('x-frame-options'), 'DENY');
    assert.equal(res.headers.get('referrer-policy'), 'no-referrer');
    assert.equal(res.headers.get('x-dns-prefetch-control'), 'off');
    assert.equal(res.headers.get('x-permitted-cross-domain-policies'), 'none');
    assert.equal(res.headers.get('cross-origin-resource-policy'), 'same-origin');
    assert.ok(res.headers.get('cache-control')?.includes('s-maxage=3600'));
    assert.ok(res.headers.get('content-security-policy')?.includes("frame-ancestors 'none'"));
    assert.ok(res.headers.get('content-security-policy')?.includes("worker-src 'none'"));

    const menuJsRes = await fetch(`${baseUrl}/data/menu-data.js`);
    assert.equal(menuJsRes.status, 200);

    const adminPageRes = await fetch(`${baseUrl}/admin.html`);
    assert.equal(adminPageRes.status, 200);
    assert.equal(adminPageRes.headers.get('cache-control'), 'private, no-cache');

    const etag = res.headers.get('etag');
    assert.ok(etag);
    const cached = await fetch(`${baseUrl}/`, { headers: { 'If-None-Match': etag } });
    assert.equal(cached.status, 304);

    const menuRes = await fetch(`${baseUrl}/api/menu`);
    assert.equal(menuRes.status, 200);
    const menuData = await menuRes.json();
    assert.equal(menuData.categories.length, 16);

    const badJson = await fetch(`${baseUrl}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{invalid-json',
    });
    assert.equal(badJson.status, 400);
  });

  it('blocks dine-in order booking when no QR code has been scanned', async () => {
    const blocked = await jsonReq('/api/orders', {
      method: 'POST',
      body: JSON.stringify({
        orderType: 'dine_in',
        tableNumber: '5',
        customerName: 'Unverified Guest',
        customerPhone: '9876543210',
        items: [{ name: 'SAFED CHAWAL', variantLabel: 'Regular', qty: 1 }],
      }),
    });

    assert.equal(blocked.status, 403);
    assert.equal(blocked.data.code, 'QR_SCAN_REQUIRED');

    const forged = await jsonReq('/api/qr/verify', {
      method: 'POST',
      body: JSON.stringify({ qrContent: 'QR-FAKE1234.000000000000000000000000' }),
    });
    assert.equal(forged.status, 401);

    const emptySession = await jsonReq('/api/qr/validate-session', {
      method: 'POST',
      body: JSON.stringify({ sessionToken: '' }),
    });
    assert.equal(emptySession.status, 200);
    assert.equal(emptySession.data.unlocked, false);
  });

  it('enforces HttpOnly cookie + CSRF header + rate limiting on staff auth and rejects bad QR baseUrl', async () => {
    // Unauthenticated dashboard call rejected
    const unauthDash = await jsonReq('/api/admin/dashboard');
    assert.equal(unauthDash.status, 401);

    // Non-string PIN injection attempt rejected (400)
    const objPin = await jsonReq('/api/admin/login', {
      method: 'POST',
      body: JSON.stringify({ pin: { $ne: '' } }),
    });
    assert.equal(objPin.status, 400);

    // Wrong PIN attempts eventually trigger 429 rate limiting
    for (let i = 0; i < 3; i++) {
      const bad = await jsonReq('/api/admin/login', {
        method: 'POST',
        body: JSON.stringify({ pin: 'wrong-pin' }),
      });
      assert.equal(bad.status, 401);
    }

    // 5th login succeeds (within max=5 per 15m window) and sets HttpOnly SameSite=Strict cookie
    const good = await jsonReq('/api/admin/login', {
      method: 'POST',
      body: JSON.stringify({ pin: STAFF_PIN }),
    });
    assert.equal(good.status, 200);
    const setCookie = good.headers.get('set-cookie') || '';
    assert.ok(setCookie.includes('laylawn_staff_session='));
    assert.ok(setCookie.includes('HttpOnly'));
    assert.ok(setCookie.includes('SameSite=Strict'));
    staffCookie = setCookie.split(';')[0];

    // 6th call in window triggers 429
    const limited = await jsonReq('/api/admin/login', {
      method: 'POST',
      body: JSON.stringify({ pin: STAFF_PIN }),
    });
    assert.equal(limited.status, 429);

    // Mutating admin call WITHOUT X-LayLawn-Admin CSRF header is blocked (403)
    const noCsrf = await jsonReq('/api/admin/qr/generate', {
      method: 'POST',
      headers: { Cookie: staffCookie },
      body: JSON.stringify({ label: 'No CSRF', zone: 'Lawn', baseUrl }),
    });
    assert.equal(noCsrf.status, 403);

    // Reject javascript: or non-http(s) baseUrl injection
    const badBase = await jsonReq('/api/admin/qr/generate', {
      method: 'POST',
      useStaffAuth: true,
      body: JSON.stringify({ label: 'Evil QR', zone: 'Lawn', baseUrl: 'javascript:alert(1)' }),
    });
    assert.equal(badBase.status, 400);
  });

  it('generates QR code, verifies scan, requires valid table number, and books dine-in order', async () => {
    const genQr = await jsonReq('/api/admin/qr/generate', {
      method: 'POST',
      useStaffAuth: true,
      body: JSON.stringify({ label: 'Lawn Tent Card', zone: 'Sakura Lawn', baseUrl }),
    });
    assert.equal(genQr.status, 201);
    assert.ok(genQr.data.qr.qrDataUrl.startsWith('data:image/png;base64,'));

    const verified = await jsonReq('/api/qr/verify', {
      method: 'POST',
      body: JSON.stringify({ qrContent: genQr.data.qr.scanUrl }),
    });
    assert.equal(verified.status, 200);
    assert.equal(verified.data.unlocked, true);

    const sessionToken = verified.data.sessionToken;

    const missingTable = await jsonReq('/api/orders', {
      method: 'POST',
      body: JSON.stringify({
        orderType: 'dine_in',
        qrSessionToken: sessionToken,
        tableNumber: '',
        customerName: 'Aarav Sen',
        customerPhone: '9876543210',
        items: [{ name: 'NAWABI KACHI DUM MURGH BIRIYANI', variantLabel: 'Chicken', qty: 2 }],
      }),
    });
    assert.equal(missingTable.status, 400);

    const orderRes = await jsonReq('/api/orders', {
      method: 'POST',
      body: JSON.stringify({
        orderType: 'dine_in',
        qrSessionToken: sessionToken,
        tableNumber: '12',
        customerName: 'Aarav Sen',
        customerPhone: '9876543210',
        items: [{ name: 'NAWABI KACHI DUM MURGH BIRIYANI', variantLabel: 'Chicken', qty: 2 }],
      }),
    });
    assert.equal(orderRes.status, 201);
    assert.equal(orderRes.data.order.tableNumber, '12');
    assert.equal(orderRes.data.order.paymentMethod, 'CASH_AT_TABLE');
    assert.equal(orderRes.data.order.subtotal, 538);
    assert.equal(orderRes.data.order.gstAmount, 27);
    assert.equal(orderRes.data.order.deliveryFee, 0);
    assert.equal(orderRes.data.order.totalAmount, 565);

    // Revoking QR code immediately invalidates existing sessionToken
    const toggle = await jsonReq(`/api/admin/qr/${genQr.data.qr.id}/toggle`, {
      method: 'PATCH',
      useStaffAuth: true,
    });
    assert.equal(toggle.status, 200);
    assert.equal(toggle.data.isActive, false);

    const blockedAfterRevoke = await jsonReq('/api/orders', {
      method: 'POST',
      body: JSON.stringify({
        orderType: 'dine_in',
        qrSessionToken: sessionToken,
        tableNumber: '12',
        customerName: 'Aarav Sen',
        customerPhone: '9876543210',
        items: [{ name: 'SAFED CHAWAL', variantLabel: 'Regular', qty: 1 }],
      }),
    });
    assert.equal(blockedAfterRevoke.status, 403);
  });

  it('places Cash on Delivery orders and requires full 10-digit phone or receipt signature for tracking', async () => {
    const codSmall = await jsonReq('/api/orders', {
      method: 'POST',
      body: JSON.stringify({
        orderType: 'delivery',
        customerName: 'Riya Roy',
        customerPhone: '9830011223',
        deliveryAddress: '24B Park Street, Kolkata',
        deliveryLandmark: 'Near Park Hotel',
        cashChangeNote: 'Need change for ₹500',
        items: [{ name: 'MARGHERITA', variantLabel: 'Veg', qty: 1 }],
      }),
    });
    assert.equal(codSmall.status, 201);
    assert.equal(codSmall.data.order.paymentMethod, 'COD');
    assert.equal(codSmall.data.order.subtotal, 279);
    assert.equal(codSmall.data.order.gstAmount, 14);
    assert.equal(codSmall.data.order.deliveryFee, 40);
    assert.equal(codSmall.data.order.totalAmount, 333);

    const codFreeDelivery = await jsonReq('/api/orders', {
      method: 'POST',
      body: JSON.stringify({
        orderType: 'delivery',
        customerName: 'Riya Roy',
        customerPhone: '9830011223',
        deliveryAddress: '24B Park Street, Kolkata',
        items: [{ name: 'CHINGRI MALAI CURRY', variantLabel: 'Jumbo Prawns', qty: 1 }],
      }),
    });
    assert.equal(codFreeDelivery.status, 201);
    assert.equal(codFreeDelivery.data.order.deliveryFee, 0);
    assert.equal(codFreeDelivery.data.order.totalAmount, 555);

    // Partial 4-digit phone lookup is rejected (prevents enumeration/guessing)
    const partialTrack = await jsonReq(`/api/orders/track?code=${codSmall.data.order.orderCode}&phone=1223`);
    assert.equal(partialTrack.status, 403);

    const statusUpdate = await jsonReq(`/api/admin/orders/${codSmall.data.order.orderCode}/status`, {
      method: 'PATCH',
      useStaffAuth: true,
      body: JSON.stringify({ status: 'out_for_delivery' }),
    });
    assert.equal(statusUpdate.status, 200);

    const tracked = await jsonReq(
      `/api/orders/track?code=${codSmall.data.order.orderCode}&phone=9830011223`
    );
    assert.equal(tracked.status, 200);
    assert.equal(tracked.data.order.status, 'out_for_delivery');
  });

  it('validates table reservation allowlists and persists updates', async () => {
    const badSeating = await jsonReq('/api/reservations', {
      method: 'POST',
      body: JSON.stringify({
        customerName: 'Kabir Sen',
        customerPhone: '9876501234',
        date: '2026-12-01',
        timeSlot: '07:30 PM',
        guests: '4 Guests',
        seating: 'Rooftop Helipad',
        shortlist: [],
      }),
    });
    assert.equal(badSeating.status, 400);

    const resCreate = await jsonReq('/api/reservations', {
      method: 'POST',
      body: JSON.stringify({
        customerName: 'Kabir Sen',
        customerPhone: '9876501234',
        date: '2026-12-01',
        timeSlot: '07:30 PM',
        guests: '4 Guests',
        seating: 'Sakura Lawn',
        shortlist: [],
      }),
    });
    assert.equal(resCreate.status, 201);
    assert.ok(resCreate.data.reservation.refCode.startsWith('TLL-'));

    const updateRes = await jsonReq(`/api/admin/reservations/${resCreate.data.reservation.refCode}/status`, {
      method: 'PATCH',
      useStaffAuth: true,
      body: JSON.stringify({ status: 'seated' }),
    });
    assert.equal(updateRes.status, 200);
    assert.equal(updateRes.data.status, 'seated');
  });

  it('hashes credentials with unique scrypt salts, blocks exposed files/traversal, enforces strict CORS, and sanitizes form inputs', async () => {
    // 1. scrypt unique random salt + constant-time verification
    const hashA = hashSecretScrypt('super-secret-pin');
    const hashB = hashSecretScrypt('super-secret-pin');
    assert.ok(hashA.startsWith('scrypt:'));
    assert.notEqual(hashA, hashB);
    assert.equal(await verifySecretScrypt('super-secret-pin', hashA), true);
    assert.equal(await verifySecretScrypt('wrong-pin', hashA), false);

    // 2. Exposed files, dotfiles, internal server/db paths return 404
    for (const sensitivePath of [
      '/.env',
      '/.git/config',
      '/data/.dev-staff-pin',
      '/data/laylawn.db',
      '/server.js',
      '/package.json',
      '/package-lock.json',
      '/README.md',
      '/..%2fpackage.json',
    ]) {
      const probe = await fetch(`${baseUrl}${sensitivePath}`);
      assert.equal(probe.status, 404, `Expected 404 for ${sensitivePath}`);
    }

    // Unknown API paths return clean JSON 404 instead of HTML debug pages
    const api404 = await jsonReq('/api/does-not-exist');
    assert.equal(api404.status, 404);
    assert.equal(api404.data.error, 'API endpoint not found.');

    // 3. Strict CORS enforcement: external origins denied (403) without wildcard; same-origin allowed
    const evilCors = await fetch(`${baseUrl}/api/menu`, {
      headers: { Origin: 'https://evil-attacker.example' },
    });
    assert.equal(evilCors.status, 403);
    assert.equal(evilCors.headers.get('access-control-allow-origin'), null);

    const evilPreflight = await fetch(`${baseUrl}/api/orders`, {
      method: 'OPTIONS',
      headers: { Origin: 'https://evil-attacker.example' },
    });
    assert.equal(evilPreflight.status, 403);

    const sameOriginCors = await fetch(`${baseUrl}/api/menu`, {
      headers: { Origin: baseUrl },
    });
    assert.equal(sameOriginCors.status, 200);
    assert.equal(sameOriginCors.headers.get('access-control-allow-origin'), baseUrl);

    // 4. Form & payload sanitization: rejects non-object body, non-string types, null bytes; cleans control chars
    const arrayBody = await jsonReq('/api/orders', {
      method: 'POST',
      body: JSON.stringify(['unexpected']),
    });
    assert.equal(arrayBody.status, 400);

    const objName = await jsonReq('/api/orders', {
      method: 'POST',
      body: JSON.stringify({
        orderType: 'delivery',
        customerName: { $gt: '' },
        customerPhone: '9876543210',
        deliveryAddress: '12 Park Street',
        items: [{ name: 'MARGHERITA', variantLabel: 'Veg', qty: 1 }],
      }),
    });
    assert.equal(objName.status, 400);

    const nullByteNotes = await jsonReq('/api/orders', {
      method: 'POST',
      body: JSON.stringify({
        orderType: 'delivery',
        customerName: 'Neha Das',
        customerPhone: '9876543210',
        deliveryAddress: '12 Park Street',
        notes: 'Ring bell\u0000twice',
        items: [{ name: 'MARGHERITA', variantLabel: 'Veg', qty: 1 }],
      }),
    });
    assert.equal(nullByteNotes.status, 400);

    const sanitizedOrder = await jsonReq('/api/orders', {
      method: 'POST',
      body: JSON.stringify({
        orderType: 'delivery',
        customerName: '  Neha\tDas  ',
        customerPhone: '9876543210',
        deliveryAddress: '12 Park Street\nKolkata',
        notes: 'Extra\r\nspicy\tplease',
        items: [{ name: 'MARGHERITA', variantLabel: 'Veg', qty: 1 }],
      }),
    });
    assert.equal(sanitizedOrder.status, 201);
    assert.equal(sanitizedOrder.data.order.customerName, 'Neha Das');
    assert.equal(sanitizedOrder.data.order.deliveryAddress, '12 Park Street Kolkata');
    assert.equal(sanitizedOrder.data.order.notes, 'Extra spicy please');
  });
});
