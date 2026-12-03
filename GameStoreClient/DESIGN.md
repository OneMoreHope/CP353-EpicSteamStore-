# RachaPRO // Design System — Online Game Store (CP353 Project B)

> Design specification for the RachaPRO web client (`GameStoreServer/wwwroot/`).
> Visual language adapted from the ClickHouse "neon on obsidian" reference, retuned for a digital game storefront (Steam / GOG category).
> Every token below matches what is configured in `index.html` (`tailwind.config`) — this file is the source of truth when adding or changing screens.

---

## 0. Requirement → Screen Map

The assignment ("โจทย์ B : Online Game Store") defines minimum and optional requirements. Each one has a dedicated screen or component and a backing API endpoint.

| # | Requirement (ภาษาไทย) | Type | Screen / Component | API endpoint |
|---|---|---|---|---|
| R1 | ลูกค้าเลือกซื้อเกมได้ (จำลองการตัดเงิน) | Minimum | Store → Game Detail → Cart → Checkout; Wallet chip in nav | `POST /users/{id}:buy` |
| R1a | จำลองการตัดเงินจากธนาคาร | Minimum | Wallet chip + **Top-Up modal** | `POST /users/{id}:topup`, `GET /users/{id}` |
| R2 | ลูกค้ามี Game List | Minimum | **Library** view (list + detail pane) | `GET /users/{id}/games` |
| O1 | ส่วนเพิ่มเกมที่จะขายสำหรับผู้ขาย | Optional | **Publisher** view (form + live catalog table) | `POST /games` |
| O2 | การค้นหาเกมตามความสนใจ | Optional | Nav search, genre filter pills, price sub-filter, sort | `GET /games?genre=&search=` |
| O3 | การขอคืนเงิน (refund) | Optional | Library → **Refund modal** | `POST /orders/{orderId}:refund` |
| O4 | อื่นๆ (ออกแบบเอง) | Extra | Cart (multi-item checkout), account switcher, API status badge, toasts | `GET /games/{id}` |

All endpoints are prefixed with `/gamestore/v1`. The client auto-detects the API base URL and reports connection state in the status badge (see §4.11).

---

## 1. Visual Theme & Atmosphere

RachaPRO is a game store rendered as a **high-frame-rate terminal**: an obsidian canvas (`#0a0a0a`), charcoal panels separated by 1px hairlines, and a single electric accent — **Neon Volt `#faff69`** — that marks everything the user can act on or should notice (buy buttons, wallet balance, active tab, focused input).

The mood is precise and engineered rather than decorative. No ambient glows, no gradients behind UI chrome, no glassmorphism. Hierarchy comes from **weight, contrast and tonal tiers**, not color variety. Game artwork is the only place rich color is allowed; the interface around it stays neutral so the art and the neon accent both pop.

**Key characteristics**
- Near-black canvas `#0a0a0a` with 3 charcoal surface tiers — never a light section.
- Neon Volt `#faff69` is the *only* brand hue; it means "action / money / active".
- Inter at 700 for displays (negative tracking), 600 for titles/buttons, 400–500 for body.
- JetBrains Mono for anything that is *data*: prices, wallet balance, order IDs, timestamps, API status.
- Uppercase micro-labels with 1.5px tracking structure every panel.
- Depth = border, not shadow. Active/focus = neon border.
- Sharp geometry: 2–4px on controls, 8px max on containers.

---

## 2. Color Palette & Roles

### 2.1 Brand accent

| Token | Hex | Role |
|---|---|---|
| `accent-discount` (Neon Volt) | `#faff69` | Primary CTA fill, active tab underline, wallet balance text, focus border, selected filter, toast accent bar, text selection |
| `primary-active` | `#e6eb52` | Hover / pressed fill of neon buttons |
| `primary-disabled` | `#3a3a1f` | Disabled neon button fill (e.g. checkout with empty cart) |

**Text on neon is always `#0a0a0a` (`text-surface-canvas`), weight 600–700.** Never put white text on neon.

### 2.2 Surfaces (dark stack)

| Token | Hex | Tier | Use |
|---|---|---|---|
| `surface-canvas` | `#0a0a0a` | 0 — Floor | Page background, sticky nav, modal backdrop (80%), inset value wells |
| `surface` | `#131313` | 0.5 | Sub-navigation strip, hero band |
| `surface-card` | `#161616` | 1 | Game cards, panels, inputs, nav chips |
| `surface-elevated` | `#1f1f1f` | 2 | Hover rows, active filter pill, modal body, toast |
| `surface-highlight` | `#242424` | 3 | Hover on elevated elements, popovers |

### 2.3 Lines

| Token | Hex | Use |
|---|---|---|
| `hairline` | `#2a2a2a` | Default 1px border on every card, row, input, divider |
| `hairline-strong` | `#3a3a3a` | Hover border, modal outer border, toast border |

### 2.4 Ink (text)

| Token | Hex | Use |
|---|---|---|
| `ink` | `#ffffff` | Headings, game titles, primary values |
| `ink-strong` | `#e6e6e6` | Emphasised body |
| `ink-body` | `#cccccc` | Paragraphs, descriptions, toast description |
| `ink-muted` | `#888888` | Inactive tabs, labels, metadata, strikethrough prices |
| `ink-subtle` | `#5a5a5a` | Placeholders, disabled text, decorative separators |

### 2.5 Semantic (state only — never decorative)

| Token | Hex | Meaning | Where |
|---|---|---|---|
| `accent-positive` | `#22c55e` | Success / money returned / online | "API: CONNECTED", refund credit amount, "Owned" badge, online dot |
| `accent-warning` | `#f59e0b` | Caution | Insufficient balance warning in cart before checkout |
| `accent-danger` | `#ef4444` | Error / destructive | API offline, error toasts, failed purchase, remove-from-cart hover |
| `accent-blue` | `#3b82f6` | Informational | Publisher role badge, informational tags |

### 2.6 Color rules
- One neon element per decision area. If a panel has two neon buttons, one of them is wrong — demote it to Secondary.
- Neon is never a large background fill except on the CTA button itself and the 10×10px brand mark.
- Money going **out** (price, balance) = neon. Money coming **back** (refund credit) = positive green.
- All neutrals are pure gray (no warm or cool tint).
- Material-3 tokens (`on-surface`, `outline`, `tertiary-*`, etc.) remain in the Tailwind config for compatibility with the Stitch exports, but new UI should use only the tokens listed in this section.

---

## 3. Typography

### 3.1 Families
- **Inter** (400 / 500 / 600 / 700) — all UI text. `font-feature-settings: "cv02","cv03","cv04","cv11"` for cleaner numerals and letterforms.
- **JetBrains Mono** (400 / 500 / 700) — prices, wallet, IDs, timestamps, status lines, keyboard hints.
- **Material Symbols Outlined** — icons, `FILL 0`, `wght 400`, sized 16–24px.

### 3.2 Scale (Tailwind `text-*` / `font-*` tokens)

| Token | Size / Line | Weight | Tracking | Use |
|---|---|---|---|---|
| `display-xl` | 72 / 76 | 700 | −2.5px | Store hero title (desktop) |
| `display-xl-mobile` | 36 / 40 | 700 | −1px | Store hero title (< 768px) |
| `display-lg` | 56 / 62 | 700 | −2px | Game Detail title |
| `display-lg-mobile` | 32 / 38 | 700 | −1px | Game Detail title (mobile) |
| `display-md` | 40 / 46 | 700 | −1.5px | View headings (Cart, Library, Publisher) |
| `display-sm` | 32 / 38 | 700 | −1px | RachaPRO wordmark, big stat numbers |
| `title-lg` | 24 / 32 | 700 | −0.3px | Panel headings, order total |
| `title-md` | 18 / 24 | 600 | 0 | Card group titles |
| `title-sm` | 16 / 22 | 600 | 0 | Game card title, modal title, toast title |
| `body-md` | 16 / 24 | 400 | 0 | Long descriptions, form inputs |
| `body-sm` | 14 / 20 | 400 | 0 | Default body text (set on `<body>`) |
| `caption` | 13 / 18 | 500 | 0 | Metadata, helper text |
| `caption-uppercase` | 11 / 16 | 700 | 1.5px | Section overlines, field labels, genre tags |
| `button` | 14 / 14 | 600 | 0 | All buttons and nav tabs |
| `badge-discount` | 14 / 14 | 700 | −0.2px | Price/discount flags |
| `code` | 13 / 20 | 400 | 0 | Mono data (use `font-bold` for prices) |

### 3.3 Principles
- **Weight is hierarchy.** Displays never go below 700; labels are 700 uppercase; body stays 400.
- **Negative tracking on displays** gives the compact "engineered" headline; never apply it below `title-lg`.
- **Data is mono.** If a value could change after an API call (balance, price, order #, date), it is JetBrains Mono.
- **Uppercase is for labels only** — never for sentences or game titles.

---

## 4. Components

### 4.1 Buttons

| Variant | Spec | Use |
|---|---|---|
| **Primary (Neon)** | bg `#faff69`, text `#0a0a0a` 600–700, h 36–40px, px 16–20px, radius 2–4px; hover `#e6eb52`; active `translate-y-px`; disabled bg `#3a3a1f`, text `ink-subtle` | Buy Now, Checkout, + Top Up, Authorize Top-Up, Publish Game |
| **Secondary** | bg `#161616`, 1px `hairline`, text `ink`; hover border `hairline-strong`, bg `#1f1f1f` | Add to Cart, Cancel/Abort, View in Library |
| **Ghost / Text** | transparent, text `ink-muted`; hover `ink` | Sub-nav links, "Clear filters", "+ Publish Title" |
| **Danger (text)** | transparent, text `ink-muted`; hover `accent-danger` | Remove from cart |
| **Danger (outline)** | bg `accent-danger` 10%, 1px `accent-danger` border, text `accent-danger`; hover bg 20% | Refund triggers (Library "Request Refund", ledger "Refund") |
| **Danger (solid)** | bg `#ef4444`, text `#ffffff` 700; hover `#dc2626`; disabled bg `#ef4444` 40% | Confirm button of destructive modals ("Authorize Refund") |
| **Icon utility** | 32–36px square, bg `#161616`, 1px `hairline`, icon `ink-muted` → `ink` | Close (×), hero carousel arrows |

Rules: one Primary per panel; destructive or irreversible actions (refund) always go through a confirmation modal whose confirm button is **Danger (solid)** — red, deliberately different from the neon theme so an irreversible action never looks like a purchase.

### 4.2 Top Navigation (sticky, h 56px)
- Left: brand mark (10px neon square) + `RachaPRO` wordmark (`display-sm`, uppercase, `tracking-tighter`); tabs **Store / Library / Publisher**.
- Active tab: text neon + 2px neon bottom border. Inactive: `ink-muted` → hover `ink`.
- Right cluster (all h 36px, `surface-card`, 1px hairline, 4px radius):
  1. **Search** (≥ lg) — leading search icon, `⌘K` mono hint, focus border neon.
  2. **Wallet chip** — wallet icon + balance in mono bold neon, fused to a neon **+ Top Up** segment.
  3. **Cart button** — neon bag icon + `Cart (n)`.
  4. **Account switcher** — mono `<select>` (`1: gamer_john`, `2: gamer_mary`) + avatar with green online dot. Switching account reloads wallet, library and cart state.

### 4.3 Sub-navigation strip (Store only, h 44px, `surface`)
Quick modes (All Releases · Under $1,000 · + Publish Title) on the left; on the right the **API status badge** and `NODE: /gamestore/v1` in mono.

### 4.4 Hero carousel (Store)
Full-width band, game artwork with a left-to-right dark scrim for text legibility, title in `display-xl`, genre/publisher overline, price in mono, Primary + Secondary CTA. Index dots: 8px squares, active = neon.

### 4.5 Filter pills & sort
- Pill default: bg `#161616`, 1px hairline, text `ink-muted`, radius 4px, padding 6×12.
- Pill active: bg `#1f1f1f`, 1px **neon** border, neon text.
- Genre list is built from the catalog (`RPG`, `Action`, `Horror`, …) plus **All Categories**.
- Sort `<select>`: Featured · Price ↑ · Price ↓ · A–Z (same input spec as §4.9).

### 4.6 Game card (catalog grid)
- Container: `surface-card`, 1px hairline, 4px radius, overflow hidden. Hover: border `hairline-strong`, artwork scale 1.03 (transform only — no layout shift).
- Artwork 16:9 with bottom hairline.
- Body: genre `caption-uppercase` `ink-muted` → title `title-sm` → publisher `caption` → bottom row: price (mono bold) right-aligned, action left.
- **Ownership state**: if the active user owns the game, replace the price/action with a green `OWNED` tag and a Secondary "View in Library" button. Owned games cannot be added to cart.
- **In-cart state**: action button reads `In Cart` with a neon outline.

### 4.7 Game Detail
12-column layout: gallery (main image + thumbnail strip, active thumb = neon border) in 8 cols; sticky **purchase panel** in 4 cols — title, genre/publisher, price (`title-lg` mono), Buy Now (Primary), Add to Cart (Secondary), wallet-after-purchase preview in mono. Below: description and a spec table (`hairline` row separators, labels `caption-uppercase`).

### 4.8 Cart & Checkout
- Line items: thumbnail 64px, title, genre, mono price, Remove (danger-text).
- **Order summary panel**: subtotal, current wallet, **balance after checkout** (neon if ≥ 0, `accent-warning` + message if insufficient), Primary **Checkout** button (disabled when cart empty or balance insufficient).
- Checkout calls `:buy` once per item sequentially; each success removes the item and updates the wallet; any failure shows an error toast with the API message and leaves the remaining items in the cart.
- Empty state: icon, "Your cart is empty", Secondary "Browse Store".

### 4.9 Inputs & forms
- h 40px, bg `#161616` (or `#0a0a0a` inside modals), 1px hairline, 4px radius, text `ink`, placeholder `ink-subtle`.
- Focus: border neon, `ring-0` (no glow).
- Label above field: `caption-uppercase` `ink-muted`.
- Error: border `accent-danger`, helper text `caption` danger below.
- Numeric money inputs are mono bold.

### 4.10 Library (Game List)
Two-pane layout:
- **Left rail** (list): row h 56px, 40px thumbnail, title, acquired date (mono `caption`). Hover `#1f1f1f`; selected row has a 2px neon left bar and `#1f1f1f` bg. Rail header shows `OWNED: n` count.
- **Right pane** (detail): hero artwork, title, acquired-at, original purchase price (mono), order ID (mono neon), actions: Primary **Launch** (simulated), danger-text **Request Refund**.
- Empty state: "No games yet" + Primary "Go to Store".

### 4.11 Publisher console
- Left (5 cols) form card: Title, Genre (select or free text), Price, Publisher (select: `3: cd_projekt`, `4: capcom_dev`), optional cover URL (stored locally), Primary **Publish Game**. Client-side validation: title required, price > 0.
- Right (7 cols) live catalog table: ID (mono), title, genre tag, publisher, price (mono). Newly published row flashes with a neon left bar for ~2s.

### 4.12 Modals (Top-Up, Refund)
- Backdrop `surface-canvas` at 80%, centered card max-w 448px, bg `#1f1f1f`, 1px `hairline-strong`, 8px radius.
- Header strip `surface-card` + hairline bottom: neon icon + uppercase `title-sm` + close icon button.
- **Value well**: inset row on `#0a0a0a` with hairline — label `caption-uppercase`, value mono bold (balance in neon, refund credit in green).
- Top-Up presets: 3-column grid of mono buttons (+$100 / +$500 / +$1,000), hover border neon; custom amount input (min 1).
- Footer: Secondary (Cancel / Abort) then Primary (Authorize …), right-aligned.
- Close on ×, Cancel, backdrop click and `Esc`.

### 4.13 Toasts
Bottom-right, slides up 300ms, auto-dismiss 4s. bg `#1f1f1f`, 1px `hairline-strong`, **2px left accent bar**: neon + `bolt` icon for success, danger + `error` icon for failure. Title `title-sm`, description `caption` `ink-body`. Every API mutation (buy, top-up, refund, publish) ends in exactly one toast.

### 4.14 API status badge
Mono `code` text with an 8px dot: `API: CONNECTING…` (pulsing green) → `API: CONNECTED` (pulsing green) or `API OFFLINE (reason)` (solid red). When offline, all mutation buttons are disabled and the catalog shows the error state (§6).

### 4.15 Tags & badges
- Genre tag: `caption-uppercase`, `ink-muted`, 1px hairline, 2px radius, padding 2×6.
- `OWNED`: green text, 1px green/40% border.
- Order status: `ACTIVE` (neon) / `REFUNDED` (`ink-subtle`, strikethrough price).
- Role: `CUSTOMER` (`ink-muted`) / `PUBLISHER` (`accent-blue`).

---

## 5. Layout & Spacing

### 5.1 Spacing scale (4/8 base)
`space-xxs` 4 · `space-xs` 8 · `space-sm` 12 · `space-md` 16 · `space-lg` 24 · `space-xl` 32 · `space-2xl` 48 · `space-3xl` 64.
- Inside badges/price blocks: 4–8.
- Card and panel padding: 16–24.
- Between store shelves / sections: 32–48.

### 5.2 Container & grid
- Max width `max-w-7xl` (1280px), horizontal padding 24px (16px mobile).
- 12-column grid with 24px gutters on desktop.
- Catalog grid: 4 cols (≥ 1280) → 3 (≥ 1024) → 2 (≥ 640) → 1.
- Detail: 8 + 4. Cart: 7/8 + 5/4. Publisher: 5 + 7. Library: fixed 320px rail + fluid pane.

### 5.3 Radius scale (as configured — note the remapped Tailwind names)

| Tailwind class | Value | Use |
|---|---|---|
| `rounded` | 2px | Badges, tags, preset buttons, value wells |
| `rounded-lg` | 4px | Buttons, inputs, cards, nav chips |
| `rounded-xl` | 8px | Modals, large feature containers |
| `rounded-full` | 12px* | Status dots (on ≤ 12px elements this renders circular) |

\* `full` is remapped to 0.75rem in the config; for true pills use `rounded-[9999px]`. Standard controls are never pill-shaped.

---

## 6. States (loading · empty · error)

| Situation | Treatment |
|---|---|
| Loading catalog | 8 skeleton cards: `surface-card` blocks with `animate-pulse`, no spinner |
| Loading action | Button shows "Processing…", stays same width, disabled; no double-submit |
| Empty search | Icon + "No titles match \"query\"" + ghost "Clear filters" |
| Empty library / cart | See §4.8 / §4.10 |
| API offline | Status badge red; catalog area shows "Cannot reach /gamestore/v1 — start GameStoreServer" with Secondary "Retry" |
| Business-rule errors (from API) | Error toast with the server message: *Insufficient wallet balance.* · *User already owns this game.* · *Active order not found or already refunded.* · *Top-up amount must be greater than zero.* |

---

## 7. Depth & Elevation

| Level | Treatment | Use |
|---|---|---|
| 0 Flat | `#0a0a0a`, no border | Page, nav |
| 1 Bordered | `#161616` + 1px `#2a2a2a` | Cards, panels, inputs |
| 2 Raised | `#1f1f1f` + 1px `#3a3a3a` | Hover, modals, toasts |
| 3 Inset well | `#0a0a0a` inside a level-2 surface + 1px hairline | Balance / credit readouts in modals and summary |
| 4 Neon focus | 1–2px `#faff69` border | Focused input, selected pill, active thumbnail, selected library row |

No blurred drop shadows anywhere — on a near-black canvas they are invisible. Use borders and tonal tiers.

---

## 8. Motion & Interaction

- Durations: 75ms (press), 150ms (color/border), 300ms (toast, modal fade). Easing: default ease-out.
- Press feedback: `active:translate-y-px` on all buttons.
- Link and tab hover always moves toward `ink` or neon — never to a new color.
- Artwork hover: `scale(1.03)` inside `overflow-hidden`.
- Keyboard: `⌘K` / `Ctrl+K` focuses search, `Enter` searches, `Esc` closes modals. Every interactive element shows a visible focus state (neon border).
- Respect `prefers-reduced-motion`: disable pulses, scale and slide transitions.

---

## 9. Responsive Behavior

| Breakpoint | Width | Changes |
|---|---|---|
| Mobile | < 640 | 1-col catalog; hero title `display-xl-mobile`; nav search hidden (search moves into filter row); wallet chip shows balance only |
| Small tablet | 640–767 | 2-col catalog |
| Tablet | 768–1023 | Detail and cart stack (panel below content); library rail becomes a top list |
| Desktop | 1024–1279 | Nav search visible; 3-col catalog; side-by-side layouts |
| Large | ≥ 1280 | 4-col catalog; search widens to 256px |

Touch targets ≥ 36px high. Horizontal scroll only for filter pills (`no-scrollbar`).

---

## 10. Accessibility

- Contrast: `#ffffff` and `#faff69` on `#0a0a0a` both exceed WCAG AAA; `#888888` on `#0a0a0a` passes AA for body text — do not use `ink-subtle` (`#5a5a5a`) for anything the user must read.
- Status is never color-only: OWNED/REFUNDED/OFFLINE always include text.
- Modals use `role="dialog"` + `aria-modal="true"`, trap focus, and return focus to the trigger on close.
- Icons that carry meaning have `aria-label`/`title`; decorative icons are `aria-hidden`.
- Form fields have associated `<label for>`.

---

## 11. Do's and Don'ts

### Do
- Keep every screen on `#0a0a0a` with charcoal tiers.
- Use Neon Volt only for actions, money-out values and active/focus states.
- Put all prices, balances, IDs and dates in JetBrains Mono.
- Confirm refunds in a modal that shows the exact credit amount.
- Show the wallet balance *after* purchase before the user commits.
- End every API mutation with one toast (success or the server's error message).

### Don't
- Don't add new hues — the palette is black, gray, neon, plus the four semantic colors for state.
- Don't use neon as a section or card background.
- Don't use shadows, gradients behind UI, or glass blur.
- Don't round corners beyond 8px or make standard buttons pill-shaped.
- Don't put white text on neon or neon text on white.
- Don't let users buy an owned game or check out with insufficient balance — disable and explain instead.

---

## 12. Agent Prompt Guide

### Quick tokens
- Canvas `#0a0a0a` · Card `#161616` · Elevated `#1f1f1f` · Hairline `#2a2a2a` / `#3a3a3a`
- Accent Neon Volt `#faff69` (hover `#e6eb52`), text on accent `#0a0a0a`
- Text `#ffffff` / `#cccccc` / `#888888` / `#5a5a5a`
- Success `#22c55e` · Warning `#f59e0b` · Danger `#ef4444` · Info `#3b82f6`
- Fonts: Inter (UI), JetBrains Mono (data), Material Symbols Outlined (icons)

### Example prompts
- "Build a RachaPRO game card: `#161616` bg, 1px `#2a2a2a` border, 4px radius, 16:9 artwork, genre label 11px uppercase 700 tracking 1.5px `#888888`, title 16px 600 white, price in JetBrains Mono bold right-aligned. Hover border `#3a3a3a`, artwork scale 1.03. Owned variant shows a green OWNED tag instead of the price."
- "Create the Refund confirmation modal: 80% `#0a0a0a` backdrop, `#1f1f1f` card with 1px `#3a3a3a` border and 8px radius, header with red `currency_exchange` icon and uppercase title, an inset `#0a0a0a` well showing 'WALLET CREDIT' and the amount in green mono, footer with Abort (secondary) and 'Authorize Refund' (danger solid: `#ef4444` fill, white text)."
- "Design the cart summary: subtotal, current wallet, balance after checkout in mono; if negative, show it in `#f59e0b` with 'Insufficient balance — top up first' and disable the neon Checkout button."
