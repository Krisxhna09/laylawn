# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Diners in Kolkata deciding where to eat out: couples, families and friend groups planning an evening, plus regulars who order in. The primary visitor on the public site is someone choosing whether to come in, and the job the landing page serves is getting them to reserve a table.

## Product Purpose

The Lay Lawn is a multi-cuisine restaurant and garden lounge in Kolkata. The public site lets visitors browse the full menu, reserve a table, order Cash on Delivery, track a live order, and (inside the restaurant) scan a table QR code to order to their table. Success for the landing page is a table reservation.

## Positioning

A Kolkata garden lounge whose single menu spans the clay oven (tandoor, biriyani, Bengali classics such as Chingri Malai Curry and Bhetki), the Tangra-style Chinese wok, and a continental kitchen, cooked with no added MSG.

## Operating Context

- Reservations, COD orders and order tracking go through the existing Express API (`/api/reservations`, `/api/orders`, `/api/orders/track`).
- Dine-in ordering is gated by signed table QR codes generated in the staff portal (`/admin.html`).
- Hours: Mon–Thu 12:00 PM – 11:30 PM; Fri–Sun 12:00 PM – 12:30 AM.
- Prices are in rupees; government taxes apply; menu data lives in `data/menu-data.js` and is the single source of truth for both the server and the browser.

## Capabilities and Constraints

- Every existing function (menu filters/search, cart drawer, COD checkout, QR dine-in, booking modal, order tracking) must keep working through any redesign.
- Menu content, names and prices come only from `data/menu-data.js`; never retype or invent dishes or prices.
- Single-page static HTML served by Express from `public/`; no build step.

## Brand Commitments

- Name: The Lay Lawn. Descriptor in use: "Multi-Cuisine Kitchen & Garden Lounge".
- "We don't add MSG to our food" is a standing claim the owner makes.
- Menu legend: Chef's Special and Spicy markers, veg / non-veg indicators.

## Evidence on Hand

- Full menu with categories, prices, diet and special/spicy flags (`data/menu-data.js`), plus six spotlight dishes.
- No dish photography, reviews, awards, press or street address yet. Do not fabricate any of these; use clearly marked placeholders where photos will go.

## Product Principles

1. Booking a table is the first action; ordering and tracking stay one tap away.
2. The menu is the proof: show the real dishes and prices, not adjectives about them.
3. Never claim what the restaurant hasn't said (ratings, awards, addresses, testimonials).
4. Work on a phone in a Kolkata evening: fast, legible, thumb-reachable.

## Standing Preferences

- Visual register: the user chose the category standard on purpose (dark, upscale restaurant site, executed at top-tier craft). Craft bar delegated: top-tier restaurant sites with a cinematic hero, confident menu and front-and-centre booking.
- Imagery: atmosphere photography only (lawn, lanterns, tables, kitchen fire). No generated images of specific dishes, so nothing reads as a real plate; real dish photography may be added later by the owner.
