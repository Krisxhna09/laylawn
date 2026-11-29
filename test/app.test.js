'use strict';

const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const { MENU_DATA, SPOTLIGHT_DISHES, buildPriceLookup } = require('../data/menu-data');

const TEMP_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'laylawn-test-'));
process.env.DATA_DIR = TEMP_DATA_DIR;
process.env.STAFF_PIN = '2026';
process.env.QR_SECRET = 'test-qr-secret-key';

const { db, startServer } = require('../server');

let server;
let baseUrl;
const STAFF_PIN = '2026';

async function jsonReq(endpoint, options = {}) {
  const res = await fetch(`${baseUrl}${endpoint}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
  });
  const text = await res.text();
  let data = null;
  try {
    data = JSON.parse(text);
  } catch {
    data = text;
  }
  return { status: res.status, data };
}

describe('The Lay Lawn Full-Stack Suite', () => {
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

  it('serves customer site, admin portal, menu script, and local jsQR script', async () => {
    for (const route of ['/', '/admin.html', '/data/menu-data.js', '/vendor/jsqr.js']) {
      const res = await fetch(`${baseUrl}${route}`);
      assert.equal(res.status, 200, `Expected 200 for ${route}`);
    }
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

  it('generates QR code, verifies scan, requires table number, and books dine-in order', async () => {
    const badLogin = await jsonReq('/api/admin/login', {
      method: 'POST',
      body: JSON.stringify({ pin: '0000' }),
    });
    assert.equal(badLogin.status, 401);

    const goodLogin = await jsonReq('/api/admin/login', {
      method: 'POST',
      body: JSON.stringify({ pin: STAFF_PIN }),
    });
    assert.equal(goodLogin.status, 200);

    const genQr = await jsonReq('/api/admin/qr/generate', {
      method: 'POST',
      headers: { 'x-staff-pin': STAFF_PIN },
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
      headers: { 'x-staff-pin': STAFF_PIN },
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

  it('places Cash on Delivery orders and supports live status tracking', async () => {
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

    const badTrack = await jsonReq(`/api/orders/track?code=${codSmall.data.order.orderCode}&phone=0000`);
    assert.equal(badTrack.status, 403);

    const statusUpdate = await jsonReq(`/api/admin/orders/${codSmall.data.order.orderCode}/status`, {
      method: 'PATCH',
      headers: { 'x-staff-pin': STAFF_PIN },
      body: JSON.stringify({ status: 'out_for_delivery' }),
    });
    assert.equal(statusUpdate.status, 200);

    const tracked = await jsonReq(`/api/orders/track?code=${codSmall.data.order.orderCode}&phone=1223`);
    assert.equal(tracked.status, 200);
    assert.equal(tracked.data.order.status, 'out_for_delivery');
  });

  it('persists table reservations and allows staff status updates', async () => {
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
      headers: { 'x-staff-pin': STAFF_PIN },
      body: JSON.stringify({ status: 'seated' }),
    });
    assert.equal(updateRes.status, 200);
    assert.equal(updateRes.data.status, 'seated');
  });
});
