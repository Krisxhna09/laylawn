---
version: 1
slug: "public-index-html"
primary_target: "public/index.html"
related_targets: []
---

# Surface brief: public landing page + menu (public/index.html)

Mode: Persuade. Audience: Kolkata diners choosing where to eat tonight. Action: reserve a table (hero booking bar -> reservation modal). Ordering (COD cart), QR dine-in and order tracking stay one tap away.
Approved comp: .impeccable/mocks/comp-2.png (approved by the user on the decision page, 2026-12-05).
Imagery: atmosphere only; hero plate public/assets/plates/hero-photo.png is AI-generated (Figma), not the real venue.

## Direction contract
THESIS: The category standard on purpose: a dark, upscale garden-lounge restaurant page where the night lawn sells the evening and booking sits inside the first view, refusing the centred-name-over-food-photo hero with a lone button.
OWN-WORLD: Warm near-black ground (#0b0a08), brass gold (#e4c061) for type and the one solid action, ivory body text, hairline rules; Trirong serif caps for display, Zalando Sans for interface; pill controls with brass outlines.
STORY: Visitor sees the lit lawn and the name, understands three kitchens and no added MSG, picks date/time/guests and taps Find a table; below, the full menu with real prices lets them add dishes to a COD order.
FIRST VIEWPORT: Full-bleed night-lawn photo across the top 64% under a transparent nav; THE / LAY LAWN huge at lower left with descriptor and subline; booking bar (Date, Time, Guests, Find a table, today's hours) docked across the hero's bottom; a brass rule; the menu begins with a sticky category rail left and the first category's two-column priced list.
FORM: Canon (category standard) chosen by the user; position: standing exit; seed:e77317c336cde3fe
FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
Signature interaction: a single brass marker glides between categories in the rail as the menu scrolls; motion grammar: hero photo settles from dim to lit, headline rises out of a mask, booking bar resolves from blur, rule draws across; dishes resolve in a short stagger per section. Reduced motion shows everything settled.

## Stated decisions after the comp
- Menu rows add a short description and an Add button (ordering must keep working); the comp shows neither.
- Search, filter menu and Scan QR sit right-aligned on the first menu row (existing functions); not in the comp.
- Booking time shows 8:30 PM, not the comp's 8:00 PM: reservations only accept the existing half-past slots.
- Section headings use the short category name (BASMATI), with the house name as a tooltip.
