# MRINJOY Partners — Design System Specification

> **Purpose:** Authoritative visual identity and component specification for MRINJOY Partners, extracted directly from the production codebase.

---

## 1. Color System

Strictly three solid brand colors are used across the entire site, with opacity tints derived exclusively from `#213555`, `#3E5879`, and `#F5EFE7`. Blue text (`#3E5879`) is never placed on navy (`#213555`) surfaces.

| Token | Hex | Role |
| :--- | :--- | :--- |
| `--color-navy` | `#213555` | Primary ink on light surfaces; background for loader, overlay navigation, Process section, and Footer |
| `--color-blue` | `#3E5879` | Secondary copy, eyebrows, underlines, active button fills, hairline borders (`rgba(62, 88, 121, 0.25)`), tinted panels (`bg-blue/[0.06]`) |
| `--color-cream` | `#F5EFE7` | Primary page canvas; primary ink and borders on navy surfaces (`cream`, `cream/85`, `cream/30`, `cream/25`) |

- Text selection uses `#213555` background with `#F5EFE7` foreground.
- Scrollbar width is `3px` on `#F5EFE7` track with `rgba(62, 88, 121, 0.35)` thumb (`#213555` on hover).

---

## 2. Typography System

Loaded via Google Fonts in `index.html`:

- **Display / Headings (`--font-display`):** `"Host Grotesk", system-ui, sans-serif` (weights 300–800)
- **Script Flourish (`--font-serif`):** `"Petit Formal Script", Georgia, cursive` (weight 400, normal style, `0.94em`–`0.96em` scale with `#3E5879` or `cream/50` underline)
- **Body / UI / Eyebrows (`--font-body`, `--font-sans`, `--font-mono`):** `"Montserrat", system-ui, sans-serif` (weights 100–900)

| Utility / Element | Font & Weight | Sizing & Tracking |
| :--- | :--- | :--- |
| `.type-display` / `h1` | `Host Grotesk`, 800 | `clamp(52px, 8vw, 132px)`, line-height `1.0`, tracking `-0.03em` |
| `.type-display-accent` | `Petit Formal Script`, 400 | `0.96em`, tracking `0`, underlined in `#3E5879` |
| `.type-h2` / `h2` | `Host Grotesk`, 700 | `clamp(34px, 4.5vw, 60px)`, line-height `1.08`, tracking `-0.02em` |
| `.type-h3` / `h3` | `Host Grotesk`, 600 | `26px`, line-height `1.25` |
| `.type-lead` | `Montserrat`, 400 | `22px`, line-height `1.55` |
| `.type-body` / `p` | `Montserrat`, 400 | `17px`, line-height `1.65` |
| `.type-ui` | `Montserrat`, 600 | `15px`, line-height `1.2` |
| `.type-eyebrow` / `.eyebrow` | `Montserrat`, 500 | `12px`–`13px`, uppercase, tracking `0.2em` |

---

## 3. Logo & Brand Mark

Defined in `src/components/Logo.jsx` (`viewBox="18 20 64 60"`) and `public/favicon.svg`.

```jsx
<svg viewBox="18 20 64 60" fill="none" xmlns="http://www.w3.org/2000/svg">
  <path d="M38 24H43V76H22V60H35V64.5H26.5V71.5H38V24Z" fill={mainColor} />
  <path d="M38 24C36.5 35.5 31 43.5 22 47.5V52.5C29.5 49.5 34.5 44.5 38 38V24Z" fill={mainColor} />
  <rect x="24.5" y="49.5" width="2.5" height="10.5" fill={mainColor} />
  <rect x="31.5" y="43.5" width="2.5" height="16.5" fill={mainColor} />
  <path d="M42.5 24L50.5 34L58.5 24H63V46.5H58.5V31.5L50.5 41.5L42.5 31.5V24Z" fill={mainColor} />
  <path d="M42.5 24C49.5 41.5 61.5 51.5 78 51.5V56.5C59.5 56.5 47.5 46.5 42.5 32.5V24Z" fill={mainColor} />
  <rect x="46.5" y="40" width="2.5" height="20" fill={mainColor} />
  <rect x="52.5" y="47.5" width="2.5" height="12.5" fill={mainColor} />
  <rect x="58.5" y="54.5" width="4.5" height="5.5" fill={mainColor} />
  <path d="M43 60H78V76H58.5V67H63V71.5H73.5V64.5H43V60Z" fill={mainColor} />
  <circle cx="71.5" cy="38.5" r="4.5" fill={accentColor} />
</svg>
```

- **Default (`inverted={false}`):** `mainColor = "currentColor"` (`#213555`), `accentColor = "var(--color-blue)"` (`#3E5879`).
- **Inverted (`inverted={true}`):** `mainColor = "#F5EFE7"`, `accentColor = "rgba(245, 239, 231, 0.7)"`.
- Variants: `icon`, `horizontal` (with `1px` vertical divider), and `primary` (stacked).

---

## 4. Layout Grid, Motion & Core Patterns

- **Header height (`--header`):** `74px` sticky (`Navbar.jsx`, `z-[90]`, `border-b border-navy`).
- **Container (`.wrap`):** `width: min(1246px, 100% - 48px); margin-inline: auto;`.
- **Corner Markers:** `8px` (`w-2 h-2`) square anchors on `.loader-frame` and `<CornerMarkers />`.
- **Interactive Controls:**
  - `RollButton`: sharp `0px` corners, `1px solid #213555` border, blue `#3E5879` upward fill sweep and label roll (`350ms` cubic-bezier `[0.22, 1, 0.36, 1]`).
  - `LinkUnderline`: `1px` underline drawing left-to-right on hover (`300ms`).
  - `PracticeCard`: top-right `44px` square arrow box, sweeping `rgba(62, 88, 121, 0.12)` background fill on hover.
- **Home Entrance Sequence:**
  1. `DisclaimerGate` on `/` (session-scoped).
  2. `LoadingScreen` (`#213555` full-screen curtain with corner markers and inverted icon) runs on every full page load after disclaimer acceptance (`1600ms`, or `300ms` fade under reduced motion) and never blocks direct subpage loads or SPA route switches.
  3. `HeroSection` triggers via `onExit`: `calc(100svh - var(--header))`, centered `.hero-backdrop` monogram watermark (`opacity: 0.07`), four masked words revealing upward without pre-reveal glyph peek (`y: 160%, opacity: 0` initial state) and converging inward around `"Protecting What / You Create."`.
- **Footer Grid:** Framed two-band `#213555` architecture container with monogram + headline lockup on top left, icon-prefixed contact header + 3-column hairline directory ending with `Manage` on top right, Mail-to and LinkedIn circular icons, monumental `MRINJOY PARTNERS` wordmark, and copyright/credits on the bottom band.
