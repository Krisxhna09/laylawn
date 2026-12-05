---
name: The Lay Lawn
description: A Kolkata garden lounge after dark; brass on warm black, the lit lawn selling the evening and the booking sitting inside the first view.
colors:
  ink: "#0b0a08"
  ink-raised: "#100f0c"
  ink-panel: "#191712"
  brass: "#e4c061"
  brass-bright: "#efcf78"
  brass-deep: "#b8953f"
  brass-strap: "#d8b65c"
  brass-rule: "#8a6f2e"
  brass-line: "rgba(228, 192, 97, 0.22)"
  brass-wash: "rgba(228, 192, 97, 0.14)"
  ivory: "#f3efe6"
  ivory-bright: "#fbf8f1"
  stone: "#b9b2a3"
  stone-dim: "#8c8574"
  hairline: "rgba(243, 239, 230, 0.1)"
  veg: "#3fae62"
  nonveg: "#d9453b"
typography:
  display:
    fontFamily: "Trirong, Georgia, serif"
    fontSize: "clamp(58px, 6.85vw, 112px)"
    fontWeight: 600
    lineHeight: 0.8
    letterSpacing: "-0.04em"
  headline:
    fontFamily: "Trirong, Georgia, serif"
    fontSize: "clamp(24px, 1.76vw, 28px)"
    fontWeight: 600
    lineHeight: 1.1
    letterSpacing: "0.06em"
  wordmark:
    fontFamily: "Trirong, Georgia, serif"
    fontSize: "clamp(22px, 2.21vw, 34px)"
    fontWeight: 500
    lineHeight: 1
    letterSpacing: "0.06em"
  title:
    fontFamily: "Zalando Sans, system-ui, sans-serif"
    fontSize: "clamp(18px, 1.45vw, 22px)"
    fontWeight: 400
    lineHeight: 1.3
    letterSpacing: "-0.012em"
  body:
    fontFamily: "Zalando Sans, system-ui, sans-serif"
    fontSize: "clamp(15px, 1.05vw, 16.5px)"
    fontWeight: 400
    lineHeight: 1.35
    letterSpacing: "-0.01em"
  body-small:
    fontFamily: "Zalando Sans, system-ui, sans-serif"
    fontSize: "13.5px"
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: "0em"
  label:
    fontFamily: "Zalando Sans, system-ui, sans-serif"
    fontSize: "12.5px"
    fontWeight: 400
    lineHeight: 1.3
    letterSpacing: "0.22em"
  button:
    fontFamily: "Zalando Sans, system-ui, sans-serif"
    fontSize: "clamp(15px, 1.12vw, 17px)"
    fontWeight: 500
    lineHeight: 1
    letterSpacing: "-0.01em"
rounded:
  focus: "4px"
  item: "8px"
  panel: "12px"
  pill: "999px"
spacing:
  gutter: "4.17vw"
  gutter-mobile: "16px"
  row: "26px"
  section: "3.5rem"
  head: "2.6rem"
  nav: "80px"
  nav-mobile: "68px"
components:
  button-primary:
    backgroundColor: "{colors.brass}"
    textColor: "{colors.ink}"
    typography: "{typography.button}"
    rounded: "{rounded.pill}"
    height: "clamp(44px, 3.15vw, 48px)"
    width: "clamp(190px, 14.7vw, 226px)"
  button-primary-hover:
    backgroundColor: "{colors.brass-bright}"
  button-outline:
    backgroundColor: "rgba(11, 10, 8, 0.35)"
    textColor: "{colors.brass}"
    rounded: "{rounded.pill}"
    padding: "0 22px"
    height: "clamp(42px, 3.25vw, 50px)"
  button-outline-hover:
    backgroundColor: "{colors.brass}"
    textColor: "{colors.ink}"
  button-add:
    backgroundColor: "transparent"
    textColor: "{colors.brass}"
    rounded: "{rounded.pill}"
    padding: "0 12px"
    height: "28px"
  button-add-hover:
    backgroundColor: "{colors.brass}"
    textColor: "{colors.ink}"
  booking-bar:
    backgroundColor: "rgba(9, 8, 6, 0.82)"
    textColor: "{colors.ivory}"
    rounded: "{rounded.panel}"
    height: "clamp(72px, 5.34vw, 84px)"
  input-search:
    backgroundColor: "rgba(16, 15, 12, 0.92)"
    textColor: "{colors.ivory}"
    rounded: "{rounded.pill}"
    padding: "0 30px 0 36px"
    height: "38px"
  tag:
    backgroundColor: "rgba(228, 192, 97, 0.16)"
    textColor: "#e9cd7c"
    rounded: "{rounded.pill}"
    padding: "0 10px"
    height: "24px"
  tag-spicy:
    backgroundColor: "rgba(217, 69, 59, 0.16)"
    textColor: "#f0a198"
  menu-popover:
    backgroundColor: "#12110d"
    rounded: "{rounded.panel}"
    padding: "6px"
---

# Design System: The Lay Lawn

## Overview

**Creative North Star: "Brass Under the String Lights"**

The Lay Lawn is the dark, upscale restaurant page done at full craft and on purpose. A warm near-black ground carries one metal, brass, which does the speaking: the serif display caps, the openwork fleuron mark, the hairline that closes the hero, the single solid action. Ivory carries everything that is read. The night-lawn photograph sells the evening; the interface sits on it like a brass-edged menu card set down on a lit table.

Density is that of a printed carte, not an app. The menu is a two-column priced list with dotted leaders, a sticky category rail and hairline column rules; content is the proof, so dishes and rupee prices carry the page, not adjectives. Controls are pills: one solid brass, the rest brass outlines or hairline-ringed dark pills. Depth is low and warm, made by dark drop shadows and translucent ink panels over the photograph, never by glow.

Motion is one compact arrival (about 1.4s) whose focal move is the headline rising out of its mask, then a single signature interaction: the brass marker gliding along the rail as the menu scrolls. Reduced motion shows the page settled from the first frame.

**Key Characteristics:**
- Warm near-black ground, one brass accent, ivory reading text, hairline rules.
- Trirong 600 uppercase for display and section heads; Zalando Sans 400 to 600 for everything functional.
- Pill geometry for every control; 12px for the two panels (booking bar, popovers).
- The authored openwork fleuron (`#lotus`) is the only ornament: brand mark and section mark.
- Atmosphere photography only, never dish photography.

## Colors

One metal on warm black: brass is the voice, ivory is the reading text, stone is the quiet text, and everything else is ink at three depths.

### Primary
- **Lantern Brass** (#e4c061): display type, section titles, the brand and section marks, the active rail item, focus rings, outline-button strokes and text, and the fill of the one solid action.
- **Struck Brass** (#efcf78): hover fill of the solid action only.
- **Antique Brass** (#b8953f): scrollbar thumb hover and other quiet metal accents.
- **Strap Brass** (#d8b65c): the uppercase strapline beneath a section title.
- **Old Brass Rule** (#8a6f2e): the solid hairline that closes the hero and opens the footer. Decorative, never text.
- **Brass Line** (rgba 228,192,97 at 22%) and **Brass Wash** (at 14%): borders of secondary controls and popovers; the selected-state tint of filters and mobile rail pills.

### Neutral
- **Lawn Night Ink** (#0b0a08): page ground, theme colour, text on brass fills.
- **Raised Ink** (#100f0c) and **Panel Ink** (#191712): inputs, popovers and the deeper surfaces of kept modules.
- **Ivory** (#f3efe6): body text and nav links. **Bright Ivory** (#fbf8f1) for dish names, prices and the hero descriptor.
- **Stone** (#b9b2a3): sub-labels, plain section notes, the mobile hours line.
- **Dim Stone** (#8c8574): dish descriptions, placeholders, result counts.
- **Hairline** (rgba 243,239,230 at 10%): column rules, section dividers, booking-bar field dividers, secondary pill rings.

### Semantic
- **Veg Green** (#3fae62) and **Non-veg Red** (#d9453b): 8px diet dots, the spicy tag tint, and the in-order state of the Add button. They mark food facts and nothing else.

### Named Rules
**The One Metal Rule.** Brass is the only accent hue. Green and red appear only as diet and spice facts; no pink, no second accent.

**The One Solid Rule.** On any view there is exactly one solid-brass control: "Find a table" on the page, or a dialog's own submit. Every other action is a brass outline, a hairline pill or a text link.

**The Ivory Reads Rule.** Brass is for display and marks; anything longer than a heading is set in ivory or stone.

## Typography

**Display Font:** Trirong (with Georgia, serif), self-hosted at 400, 500 and 600.
**Body Font:** Zalando Sans (with system-ui, sans-serif), self-hosted at 300 to 600.

**Character:** Trirong's wide, sharp-serifed caps read as engraved brass signage; Zalando Sans is a calm, slightly tight grotesk that keeps prices, fields and labels legible on a phone in the evening.

### Hierarchy
- **Display** (Trirong 600, clamp(58px, 6.85vw, 112px), line-height 0.8, -0.04em, uppercase, brass): the hero name only. Set on two lines, the article line at 0.79em of the name line. Mobile: clamp(52px, 15vw, 88px).
- **Wordmark** (Trirong 500, clamp(22px, 2.21vw, 34px), +0.06em, uppercase): beside the fleuron in nav and footer.
- **Headline** (Trirong 600, clamp(24px, 1.76vw, 28px), line-height 1.1, +0.06em, uppercase, brass): menu section titles, using the short category name.
- **Footer Heading** (Trirong 600, 15px, +0.14em, uppercase, brass): footer column heads.
- **Title** (Zalando Sans 400, clamp(18px, 1.45vw, 22px), -0.012em): the hero descriptor; the subline below it at clamp(15px, 1.1vw, 17px).
- **Body** (Zalando Sans 400, clamp(15px, 1.05vw, 16.5px), line-height 1.35, -0.01em): dish names and prices; prices use tabular lining numerals.
- **Body Small** (Zalando Sans 400, 13.5px, line-height 1.55, max 52ch): dish descriptions and meta.
- **Label** (Zalando Sans 400, 12.5px to 13.5px, +0.2em to +0.22em, uppercase): sub-group labels in stone with a trailing hairline, and the section strapline in strap brass. Booking-field labels are sentence case at 13px.
- **Button** (Zalando Sans 500, clamp(15px, 1.12vw, 17px), -0.01em, sentence case).

### Named Rules
**The Engraved Caps Rule.** Trirong appears only in uppercase, only in brass, and only at heading sizes. It never sets running text.

**The Sentence-Case Controls Rule.** Buttons, nav and field labels are sentence case in Zalando Sans. Tracked uppercase is reserved for the strapline and sub-labels under a heading, never above one.

## Layout

A full-bleed hero takes the top of the first view (max(64.45vh, 560px)) under a transparent fixed nav (80px; 68px below 1024px). The headline sits low-left at 4.95vw; the booking bar docks across the hero's lower edge, inset 4.17vw each side, as a five-column grid (Date, Time, Guests, action, today's hours). A brass hairline closes the hero.

The menu is a two-track grid: a sticky category rail at 14.32vw, then a hairline-ruled main column. Dishes flow in two CSS columns with a 6.6vw gap and a hairline column rule; rows are separated by 26px, sections by 3.5rem with a hairline between, and a section head clears 2.6rem above its list. Search, filter and Scan QR ride right-aligned and sticky on the first menu row. The footer is a 2fr / 1fr / 1.2fr grid at max 1280px.

Below 1024px everything stacks: the hero becomes a full-height column with content at the bottom, the booking bar wraps to a two-up grid with Guests, the action and hours full-width, the rail becomes a horizontal pill scroller pinned under the nav, the dish list drops to one column, gutters become 16px, and a bottom dock holds one brass-outline order action that appears only after the booking bar scrolls away.

## Elevation & Depth

Flat at rest, with warmth instead of height. Depth comes from translucent ink panels laid over the photograph and from dark, tight drop shadows that sink a surface into the night rather than lift it. Brass never glows.

### Shadow Vocabulary
- **Docked panel** (`box-shadow: 0 24px 48px -24px rgba(0,0,0,.9)`): the booking bar over the hero.
- **Popover** (`box-shadow: 0 24px 48px -16px rgba(0,0,0,.85)`): the filter menu.
- **Solid action** (`box-shadow: 0 10px 22px -12px rgba(0,0,0,.8)`, hover `0 14px 26px -12px rgba(0,0,0,.85)` with a 1px lift): the solid brass button.

### Named Rules
**The Shadow-Not-Glow Rule.** Shadows are black and close. A coloured or brass glow is never a depth device.

## Shapes

Two radii carry the system: full pills (999px) for every control, tag and count badge, and 12px for the two panels (booking bar and popover menus), with 8px for items inside a popover. Borders are hairlines: 1px brass at 80% on the booking bar, 1.5px brass on outline buttons, 1px hairline ivory for dividers and secondary pills. The one ornament is the authored openwork fleuron symbol `#lotus` (48 by 48 viewBox, filled with currentColor): an upright pierced petal, two side petals, a lower petal and four seed ellipses. It is used at 34 to 50px as the brand mark and at 34px beside every section title.

## Components

### Buttons
- **Shape:** full pill (999px).
- **Primary ("Find a table"):** brass fill, ink text, Zalando Sans 500, clamp(44px, 3.15vw, 48px) tall, clamp(190px, 14.7vw, 226px) wide; full width on mobile. Hover brightens to struck brass with a 1px lift and a deeper shadow; active returns to rest.
- **Outline (Reserve, footer actions, empty-state reset):** 1.5px brass stroke, brass text over 35% ink; hover fills brass with ink text. Transitions 0.3s.
- **Add:** 28px (34px on mobile) pill, 1px brass-line ring, brass text; hover fills brass. In-order state switches to a green ring and green text.

### Chips / Tags
- **Chef's special:** brass at 16% with light brass text, 24px pill. **Spicy:** red at 16% with soft red text.
- **Diet marker:** 8px veg or non-veg dot with the word beside it.
- **Count badge:** 18px brass pill with ink text on the order link; hidden at zero.

### Inputs / Fields
- **Booking field:** an icon (24px brass line icon, 1.5 stroke), a 13px label over a 15 to 17px value, and a chevron; the native select is laid transparently over the whole field. Focus-within tints the field with brass at 6% and turns the chevron brass. Fields are divided by hairlines.
- **Search:** 38px pill, hairline ring, raised-ink fill, dim-stone placeholder and icon; focus turns the ring brass and widens the field over 0.45s.
- **Focus (global):** 2px brass outline at 3px offset, 4px radius; caret is brass.

### Navigation
- Transparent over the hero; brand (fleuron plus wordmark) left, sentence-case Zalando links right ending in the Reserve outline pill. Hover draws a 1px brass underline from the left over 0.45s. Below 1100px secondary links drop; below 1024px a 44px ringed burger opens a panel.

### Category Rail (signature)
- A vertical list of sentence-case category names in ivory; the active item turns brass. One brass marker (3px brass left edge over a brass wash fading left to right) glides between items, transform and height over 0.38s on the house ease-out, as the menu scrolls or a category is chosen. On mobile the marker yields to horizontal pills where the active pill takes the brass wash and brass-line ring.

### Menu Row
- Dish name, a dotted ivory leader (1.5px at 38%), and the price on one baseline; below, diet marker, tags and the Add pill; then the description in dim stone. Rows never break across columns.

### Section Head
- The 34px brass fleuron, the Trirong section title, and beneath it a tracked uppercase strapline in strap brass (or a plain sentence-case note in stone when the data carries a subtitle).

### Motion
- House easing `cubic-bezier(0.16, 1, 0.3, 1)`. Load: the photo settles from 1.07 scale and dimmed to lit over 1.2s; the headline lines rise out of their masks over 1.4s (second line +0.12s); the booking bar fades up 12px over 0.6s at 0.1s; the hero rule draws left to right over 0.9s at 0.3s; descriptor and subline fade up at 0.25s and 0.32s. Menu dishes resolve 14px upward per section with a 45ms stagger capped at six. Reduced motion (and `?still`) renders every element settled from frame 0.

## Do's and Don'ts

### Do:
- **Do** keep exactly one solid brass action per view; make every other action a brass outline (1.5px) or hairline pill.
- **Do** set display and section titles in Trirong 600 uppercase brass, and everything functional in Zalando Sans sentence case.
- **Do** mark sections and the brand with the `#lotus` fleuron, drawn in currentColor.
- **Do** separate with hairlines (rgba 243,239,230 at 10%) and close major bands with the old-brass rule (#8a6f2e).
- **Do** use the house ease-out for every arrival and the 0.38s rail glide for category changes, and ship a settled reduced-motion state.
- **Do** keep imagery to atmosphere: the lawn, lanterns, tables, kitchen fire.

### Don't:
- **Don't** use dish photography or generated plates of food.
- **Don't** introduce a second accent hue; sakura pink, gradient strips and pink glows belong to the retired world.
- **Don't** fill buttons with gradients or give them coloured glows; brass is a flat fill.
- **Don't** put tracked uppercase kickers or eyebrows above headings, on the page or in dialogs.
- **Don't** add a second solid brass button to a view; a dialog may carry its own single solid submit, nothing more.
- **Don't** let the load sequence grow past one compact moment of about 1.4s or compete with the headline rise.
