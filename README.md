# The Lay Lawn — Restaurant Ordering, QR Table Booking & Staff Portal

Full-stack web application for **The Lay Lawn** (Multi-Cuisine Kitchen & Garden Lounge), built with **Node.js, Express 5, built-in `node:sqlite`, Tailwind CSS, `qrcode`, and `jsQR`**.

## Key Features

- **QR-Gated In-Restaurant Ordering**: Dine-in table order booking stays locked on normal website visits and unlocks exclusively after scanning an official HMAC-signed restaurant QR code (via phone camera, live webcam scanner, or QR image upload). Guests enter their table number to send orders straight to the kitchen.
- **Cash on Delivery (COD)**: Customers can browse all 16 menu sections (142 dishes), filter by Veg / Non-Veg / Spicy / Chef's Special, select dish variants, and place Cash on Delivery orders with server-validated pricing, 5% GST, and delivery fee calculation.
- **Live Order Tracking & Table Reservations**: Real-time order progress tracker (`Order ID` + phone lookup) and SQLite-backed advance table reservations (`Sakura Lawn`, `Obsidian Lounge`, `Private Cabana`).
- **Staff Kitchen, COD Dispatch & QR Studio (`/admin.html`)**: PIN-protected staff dashboard to manage live dine-in and delivery orders, update order statuses, confirm/seat reservations, and generate, download, print, or revoke official restaurant QR codes.

## Local Setup

```bash
npm install
npm test
npm start
```

- Customer Website: `http://localhost:3000/`
- Staff Kitchen & QR Portal: `http://localhost:3000/admin.html`

## Deployment (Docker / Railway)

Includes `Dockerfile`, `entrypoint.sh`, `.dockerignore`, and `.env.example`:

1. Deploy from GitHub to Railway (auto-detects `Dockerfile` with `node:24-alpine`).
2. Mount a persistent **Railway Volume** at `/data` (do not mount at `/app/data`, which holds `menu-data.js`).
3. Set `QR_SECRET`, `STAFF_PIN`, and `NODE_ENV=production` in environment variables.
4. Generate a public domain on port `3000` under **Settings → Networking → Public Networking**.
