# MRINJOY Partners — Design System & Brand Specification

> **Purpose:** Complete, exact design system reference for replicating the MRINJOY Partners visual identity across sister sites and sub-projects. Every color hex, font family, type scale, spacing token, surface utility, motion curve, logo SVG, and core component pattern below is extracted directly from the production codebase.

---

## 1. Tech Stack & Setup Requirements

- **Framework:** React 18 + Vite
- **Styling:** Tailwind CSS v4 (`tailwindcss` + `@tailwindcss/postcss`) configured via `@theme` in CSS (not Tailwind v3 `tailwind.config.js` — see note below)
- **Animations:** `framer-motion` (`^11.18.2`)
- **Icons:** `lucide-react` (`^0.344.0`) with `strokeWidth={1.5}`–`2`

> [!IMPORTANT]
> **Legacy `tailwind.config.js` Warning:** The repo contains an unused/legacy `tailwind.config.js` with older dark-mode hexes (`#0A0A0A`, `#F5F0E8`, `#C8A96E`). The **actual active theme** is defined in `src/index.css` via Tailwind v4 `@theme` and `:root` CSS variables. Always use the values from `src/index.css` documented below.

### Required `<head>` Font & Meta Tags (`index.html`)

```html
<!-- Favicon -->
<link rel="icon" type="image/svg+xml" href="/favicon.svg" />

<!-- Theme Color -->
<meta name="theme-color" content="#F7F7F4" media="(prefers-color-scheme: light)" />
<meta name="theme-color" content="#0A0A0A" media="(prefers-color-scheme: dark)" />

<!-- Google Fonts: Cormorant Garamond (Display Serif) -->
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,300;0,400;0,500;0,600;0,700;1,300;1,400;1,500;1,600;1,700&display=swap" rel="stylesheet">
```

And in `src/index.css` (top of file):

```css
@import "tailwindcss";
@import url('https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:ital,wght@0,100;0,200;0,300;0,400;0,500;0,600;0,700;1,100;1,200;1,300;1,400;1,500;1,600;1,700&family=Montserrat:ital,wght@0,100..900;1,100..900&family=Petit+Formal+Script&display=swap');
```

---

## 2. Color System

The aesthetic is **Warm Editorial Ivory & Ink** accented with **Champagne Gold**, anchored by high-contrast **Obsidian** sections (`Footer`, scrolled-at-bottom `Navbar`, and dropdown menus).

### Core Theme Tokens (`@theme` & `:root`)

| Token Name | Hex / Value | Usage |
| :--- | :--- | :--- |
| `--color-background` / `--bg-primary` | `#F8F6F2` | Primary page background (Warm Ivory / Alabaster) |
| `--color-surface` / `--bg-surface` | `#FFFFFF` | Alternating section backgrounds, modals, form fields |
| Alternate Card Surface | `#F5F5F0` | Subtle warm stone card surface (e.g., stats counters) |
| `--color-parchment` / `--text-main` | `#111111` | Primary ink text *(note: `parchment` is mapped to `#111111` in light mode)* |
| `--text-secondary` | `rgba(17, 17, 17, 0.85)` | Secondary body emphasis |
| `--color-muted` / `--text-muted` | `#6B7280` | Body copy, descriptions, subtitles, inactive labels |
| `--text-inverse` | `#FFFFFF` | Text on dark buttons & dark surfaces |
| `--color-gold` / `--accent` | `#C9A96E` | Primary brand accent, eyebrows, icons, rules, active states |
| `--accent-hover` | `#A8864C` | Darker gold for button/link hover states |
| `--accent-light` | `rgba(201, 169, 110, 0.15)` | Subtle gold glow / tint |
| `--border-ui` | `#E5E0D8` | Standard hairline dividers, scrollbar thumb |
| `--border-light` | `rgba(229, 224, 216, 0.5)` | Subtle skeleton / light dividers |
| `--border-dark` | `#C9A96E` | Emphasized accent borders |

### Dark / Inverted Surface Tokens (Footer, Scrolled-Bottom Nav, Dropdown)

| Element | Value | Usage |
| :--- | :--- | :--- |
| Footer Background | `#0A0A0A` | Deep Obsidian anchor |
| Footer Primary Text | `#F8F6F2` | Base light ink on dark |
| Footer Link Text | `#E5E5E5` | Navigation links and contact info |
| Footer Muted Text | `#A3A3A3` | Tagline & scroll-to-top icon default |
| Footer Subtle / Watermark | `rgba(255, 255, 255, 0.03)` | Massive background display wordmark |
| Dropdown Surface | `rgba(10, 10, 10, 0.95)` | Desktop services dropdown (`bg-[#0A0A0A]/95 backdrop-blur-md`) |
| Favicon Stroke (Light / Dark) | `#1D232B` / `#F8F6F2` | Adaptive SVG favicon stroke |
| Favicon Sun Accent | `#C9A35A` | SVG favicon sun circle fill |

### Selection & Scrollbar

```css
::selection {
  background-color: #C9A96E;
  color: #FFFFFF;
}

::-webkit-scrollbar { width: 3px; }
::-webkit-scrollbar-track { background: #F8F6F2; }
::-webkit-scrollbar-thumb { background: #E5E0D8; }
::-webkit-scrollbar-thumb:hover { background: #6B7280; }
```

---

## 3. Typography System

### Font Families

| Role | CSS Token | Font Family | Weights Loaded |
| :--- | :--- | :--- | :--- |
| **Display / Headings** | `--font-display`, `--font-heading` | `"Cormorant Garamond", serif` | 300, 400, 500, 600, 700 (+ italic) |
| **Body / UI** | `--font-body` | `"Montserrat", sans-serif` | 100–900 (+ italic) |
| **Monospace / Labels** | `--font-mono`, `--font-label` | `"IBM Plex Mono", monospace` | 100–700 (+ italic) |
| **Script Accent** | `--font-script` | `"Petit Formal Script", cursive` | 400 |

> [!NOTE]
> In the existing codebase, some components reference `font-label` (from the older config). In your new project's `@theme`, explicitly register `--font-label: "IBM Plex Mono", monospace;` alongside `--font-mono` so both `font-mono` and `font-label` resolve cleanly.

### Type Scale & Rules

- **Base root size:** `16px`, smooth antialiased rendering (`-webkit-font-smoothing: antialiased; -moz-osx-font-smoothing: grayscale;`).
- **Headings (`h1`–`h6`):** Always use `Cormorant Garamond` (`font-display`), base `font-weight: 400`.
  - `h1`: `clamp(56px, 8vw, 96px)` | `line-height: 1.05` (Hero uses `leading-[1.1] tracking-tighter`; subpage heroes use `56px`–`80px`)
  - `h2`: `clamp(36px, 5vw, 56px)` | `line-height: 1.15` (`tracking-tight`)
  - `h3`: `24px` (or `19px`–`26px` in editorial rows) | `line-height: 1.3`
- **Body (`p`):** `Montserrat` (`font-body`), `16px`, `line-height: 1.7` (`body` default `1.65`).
  - Lead / Hero subtitle: `16px`–`22px`, `text-muted`, `max-w-[55ch]` to `max-w-[65ch]`.
  - Editorial row descriptions: `14px`–`15px`, `text-muted`, `leading-[1.6]`–`[1.8]`.
- **Eyebrow Labels:** `IBM Plex Mono`, `10px`–`11px`, `uppercase`, `tracking-[0.15em]` or `tracking-[0.2em]`, `text-gold`.
- **Italic & Script Accents:**
  - Hero signature phrase: `font-script font-normal text-gold text-[1.2em] leading-tight`
  - Subpage headline accent word: `<span className="text-gold italic font-normal">Word.</span>`

---

## 4. Brand Logo, Wordmark & Favicon

### Architectural Monogram (`Monogram` SVG)

The MRINJOY Partners monogram depicts an arched architectural frame containing a rising sun (`#C9A96E` / `var(--color-gold)`), suspension bridge cables, a horizon divider, a central gateway arch, flanking pillars, and an inner doorway.

```jsx
const Monogram = ({ size = 48, className = "", inverted = false }) => {
  const mainColor = inverted ? '#FFFFFF' : 'currentColor';
  const accentColor = 'var(--color-gold)'; // #C9A96E

  return (
    <svg
      width={size}
      height={(size * 250) / 180}
      viewBox="0 0 200 270"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
    >
      <g transform="translate(10, 10)">
        {/* Outer Arch Frame */}
        <path d="M100 20 C45 20 20 60 20 105 L20 250 L180 250 L180 105 C180 60 155 20 100 20Z" stroke={mainColor} strokeWidth="8" fill="none"/>

        {/* Gold Sun */}
        <circle cx="135" cy="80" r="16" fill={accentColor}/>

        {/* Suspension Bridge Tower & Cables */}
        <line x1="100" y1="75" x2="100" y2="150" stroke={mainColor} strokeWidth="8" strokeLinecap="round"/>
        <line x1="100" y1="85" x2="35" y2="130" stroke={mainColor} strokeWidth="5"/>
        <line x1="100" y1="95" x2="35" y2="145" stroke={mainColor} strokeWidth="5"/>
        <line x1="100" y1="105" x2="35" y2="160" stroke={mainColor} strokeWidth="5"/>

        <line x1="100" y1="85" x2="165" y2="130" stroke={mainColor} strokeWidth="5"/>
        <line x1="100" y1="95" x2="165" y2="145" stroke={mainColor} strokeWidth="5"/>
        <line x1="100" y1="105" x2="165" y2="160" stroke={mainColor} strokeWidth="5"/>

        {/* Horizon Divider */}
        <line x1="20" y1="165" x2="180" y2="165" stroke={mainColor} strokeWidth="6"/>

        {/* Gateway Arch */}
        <path d="M75 250 L75 190 C75 165 90 150 100 150 C110 150 125 165 125 190 L125 250" stroke={mainColor} strokeWidth="8" fill="none"/>

        {/* Side Pillars */}
        <line x1="50" y1="250" x2="50" y2="200" stroke={mainColor} strokeWidth="12" strokeLinecap="round"/>
        <line x1="150" y1="250" x2="150" y2="200" stroke={mainColor} strokeWidth="12" strokeLinecap="round"/>

        {/* Inner Door */}
        <path d="M88 250 L88 210 C88 195 95 185 100 185 C105 185 112 195 112 210 L112 250" stroke={mainColor} strokeWidth="5" fill="none"/>
      </g>
    </svg>
  );
};
```

### Full `Logo.jsx` Component (3 Variants: `primary`, `horizontal`, `icon`)

```jsx
import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';

const LogoText = ({ horizontal, inverted, hideText }) => (
  <AnimatePresence>
    {!hideText && (
      <motion.div
        initial={{ opacity: 0, width: 0, marginLeft: 0 }}
        animate={{ opacity: 1, width: 'auto', marginLeft: horizontal ? 16 : 0 }}
        exit={{ opacity: 0, width: 0, marginLeft: 0, overflow: 'hidden' }}
        transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
        className={`flex flex-col ${horizontal ? 'items-start justify-center' : 'items-center mt-3'} whitespace-nowrap`}
      >
        <span className={`font-display font-semibold text-[1.2em] tracking-widest leading-none ${inverted ? 'text-white' : 'text-parchment'}`}>
          MRINJOY
        </span>
        <span className={`font-mono text-[0.6em] tracking-[0.6em] uppercase leading-none mt-1.5 text-gold`}>
          PARTNERS
        </span>
      </motion.div>
    )}
  </AnimatePresence>
);

export const Logo = ({ variant = 'primary', size = 48, className = "", inverted = false, hideText = false }) => {
  if (variant === 'icon') {
    return <Monogram size={size} className={className} inverted={inverted} />;
  }

  if (variant === 'horizontal') {
    return (
      <div className={`flex items-center ${className}`}>
        <Monogram size={size} inverted={inverted} />
        {!hideText && <div className="w-px h-8 bg-gold/20 ml-4" />}
        <LogoText horizontal={true} inverted={inverted} hideText={hideText} />
      </div>
    );
  }

  // Primary (Stacked)
  return (
    <div className={`flex flex-col items-center ${className}`}>
      <Monogram size={size} inverted={inverted} />
      <LogoText horizontal={false} inverted={inverted} hideText={hideText} />
    </div>
  );
};
```

> **Adapting for a Sister / Sub-Project Site:**
> Keep the `Monogram` SVG intact as the parent-house mark, and either:
> 1. Replace `PARTNERS` (the mono `0.6em`, `tracking-[0.6em]` sub-label) with the sub-brand name (e.g., `VENTURES`, `DIGITAL`, `ADVISORY`) while keeping `MRINJOY` on top in `font-display`; **or**
> 2. Place the sub-project title in `font-display` (`tracking-widest`) and `BY MRINJOY PARTNERS` in `font-mono` (`0.6em`, `tracking-[0.35em]`, `text-gold`).

### Favicon (`public/favicon.svg`)

```xml
<svg width="512" height="512" viewBox="20 20 160 230" fill="none" xmlns="http://www.w3.org/2000/svg">
  <style>
    .primary-stroke { stroke: #1D232B; }
    .accent-fill { fill: #C9A35A; }
    @media (prefers-color-scheme: dark) {
      .primary-stroke { stroke: #F8F6F2; }
    }
  </style>
  <g>
    <path d="M100 20 C45 20 20 60 20 105 L20 250 L180 250 L180 105 C180 60 155 20 100 20Z" class="primary-stroke" stroke-width="8" fill="none"/>
    <circle cx="135" cy="80" r="16" class="accent-fill"/>
    <line x1="100" y1="75" x2="100" y2="150" class="primary-stroke" stroke-width="8" stroke-linecap="round"/>
    <line x1="100" y1="85" x2="35" y2="130" class="primary-stroke" stroke-width="5"/>
    <line x1="100" y1="95" x2="35" y2="145" class="primary-stroke" stroke-width="5"/>
    <line x1="100" y1="105" x2="35" y2="160" class="primary-stroke" stroke-width="5"/>
    <line x1="100" y1="85" x2="165" y2="130" class="primary-stroke" stroke-width="5"/>
    <line x1="100" y1="95" x2="165" y2="145" class="primary-stroke" stroke-width="5"/>
    <line x1="100" y1="105" x2="165" y2="160" class="primary-stroke" stroke-width="5"/>
    <line x1="20" y1="165" x2="180" y2="165" class="primary-stroke" stroke-width="6"/>
    <path d="M75 250 L75 190 C75 165 90 150 100 150 C110 150 125 165 125 190 L125 250" class="primary-stroke" stroke-width="8" fill="none"/>
    <line x1="50" y1="250" x2="50" y2="200" class="primary-stroke" stroke-width="12" stroke-linecap="round"/>
    <line x1="150" y1="250" x2="150" y2="200" class="primary-stroke" stroke-width="12" stroke-linecap="round"/>
    <path d="M88 250 L88 210 C88 195 95 185 100 185 C105 185 112 195 112 210 L112 250" class="primary-stroke" stroke-width="5" fill="none"/>
  </g>
</svg>
```

---

## 5. Layout, Grid & Spacing Architecture

- **Max Content Width:** `max-w-[1400px] mx-auto`
- **Narrow Editorial Content Width:** `max-w-4xl` or `max-w-5xl mx-auto`
- **Section Rhythm (`Section.jsx`):**
  - Padding: `py-[120px] px-6 md:px-12 lg:px-16` (`--spacing-section-y: 120px`)
  - Alternating section backgrounds: `bg-background` (`#F8F6F2`) ↔ `bg-surface` (`#FFFFFF`)
  - Section dividers: `border-y border-gold/10` or `border-t border-gold/20` or `border-t-ui` (`1px solid #E5E0D8`)
- **Architectural Background Lines (Hero & Sub-Heroes):**
  - Subtle hairline SVGs at `opacity-[0.02]` to `opacity-[0.15]` using `stroke="currentColor"` (`strokeWidth="0.2"`–`1.5"`).
  - Vertical & horizontal gradient hairlines:
    - `h-[1px] bg-gradient-to-r from-transparent via-gold/30 to-transparent`
    - `w-[1px] h-full bg-gradient-to-b from-transparent via-gold/20 to-transparent`

---

## 6. Surface Utilities & Components

### Glassmorphism Utilities (`src/index.css`)

```css
.glass {
  backdrop-filter: blur(30px);
  -webkit-backdrop-filter: blur(30px);
  background: linear-gradient(180deg, rgba(255,255,255,0.28), rgba(255,255,255,0.12));
  border: 1px solid rgba(255,255,255,0.2);
  box-shadow: inset 0 1px 1px rgba(255,255,255,0.6), 0 8px 32px rgba(0,0,0,0.08);
}

.glass-dark {
  backdrop-filter: blur(30px);
  -webkit-backdrop-filter: blur(30px);
  background: linear-gradient(180deg, rgba(17,17,17,0.6), rgba(17,17,17,0.3));
  border: 1px solid rgba(200,169,110,0.2);
  box-shadow: inset 0 1px 1px rgba(255,255,255,0.1), 0 8px 32px rgba(0,0,0,0.4);
}

.liquid-glass {
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  background: linear-gradient(180deg, rgba(255,255,255,0.28), rgba(255,255,255,0.12));
  border: 1px solid rgba(255,255,255,0.2);
  box-shadow: inset 0 1px 1px rgba(255,255,255,0.6), 0 8px 32px rgba(0,0,0,0.08);
  border-radius: 24px;
}

.glass-dock {
  backdrop-filter: blur(40px);
  -webkit-backdrop-filter: blur(40px);
  background: rgba(255,255,255,0.15);
  border: 1px solid rgba(255,255,255,0.2);
  border-radius: 999px;
  box-shadow: inset 0 1px 1px rgba(255,255,255,0.6), 0 8px 32px rgba(0,0,0,0.05);
}
```

### Buttons (`.btn-primary` & `.btn-outline`)

- Both use pill geometry (`border-radius: 9999px`), `IBM Plex Mono` (`11px`, `font-weight: 500`, `uppercase`, `letter-spacing: 0.1em`), `padding: 14px 28px`, and `hover: translateY(-2px)` over `0.35s cubic-bezier(0.22, 1, 0.36, 1)`.
- `.btn-primary`: `background: rgba(17, 17, 17, 0.95)`, `color: #FFFFFF`, `backdrop-filter: blur(8px)`. Trailing `.btn-arrow` shifts `translateX(4px)` on hover.
- `.btn-outline`: `background: rgba(255, 255, 255, 0.6)`, `backdrop-filter: blur(12px)`, `color: #111111`, `border: 1px solid rgba(17, 17, 17, 0.1)`.

### Editorial Index Row (`EditorialIndexRow.jsx`)

Replaces card grids for services, industries, and FAQs. Zero card fill, zero box shadow — relies strictly on typography, 12-column grid alignment, and `border-gold/20` hairlines:

- **Col 1 (`md:col-span-1`):** Index number (`01`, `02`, ...) in `font-mono text-[13px] text-muted group-hover:text-gold`.
- **Col 2 (`md:col-span-4`):** Title in `font-display text-[22px] md:text-[24px] text-parchment group-hover:text-gold`.
- **Col 3 (`md:col-span-6`):** Description in `text-muted text-[15px] font-body leading-[1.6]`.
- **Col 4 (`md:col-span-1`):** Trailing `ArrowRight` (`size={18}`, `text-gold`), hidden at `-translate-x-4 opacity-0` on desktop until row hover.
- **Dividers:** `border-t border-gold/20` (`hover:border-gold/60`), plus a final `<div className="border-t border-gold/20 w-full" />` below the list.

### Floating Adaptive Navbar (`Navbar.jsx`)

- Fixed wrapper: `fixed top-4 left-0 w-full z-[90] flex justify-center px-4 pointer-events-none`.
- **3 Scroll States:**
  1. **Top (`scrollY <= 40`):** Full width (`max-w-[1400px]`), `bg-transparent`, `py-5 px-6`, shows full horizontal logo (`size={36}`).
  2. **Scrolled (`scrollY > 40`):** Shrinks into centered floating pill (`w-[95%] max-w-[1000px] py-2.5 px-6`), applies `.glass-dock`, collapses logo text (`hideText={true}`, `size={32}`).
  3. **At Footer (`scrollY + innerHeight >= scrollHeight - 400`):** Switches to `.glass-dark`, sets `inverted={true}` on `<Logo />` and switches nav link text to `text-white`.
- **Active Route Indicator:** `motion.span` with `layoutId="activeUnderline"`, `h-[1.5px] bg-gold` positioned `-6px` below link text.
- **Mobile Drawer:** Full-height slide-in from right (`z-[100]`, `bg-background`, `border-l border-gold/20`, spring physics `damping: 25, stiffness: 200`).

### Obsidian Footer (`Footer.jsx`)

- Full-bleed `bg-[#0A0A0A] text-[#F8F6F2] pt-20 overflow-hidden`.
- 5-column responsive grid (`grid-cols-2 md:grid-cols-4 lg:grid-cols-5`).
- Column headings: `font-mono text-[11px] text-muted uppercase tracking-[0.15em] font-semibold`.
- Bottom massive watermark: `text-[18vw] md:text-[20vw] font-display font-bold tracking-tighter leading-[0.75]` at `rgba(255,255,255,0.03)` with animated gold gradient shimmer on hover (`.footer-massive-text`).

### Form Inputs (`Contact.jsx`)

- Bottom-border-only architectural inputs inside a `.liquid-glass` container (`p-10 md:p-14 border border-gold/20`):
  - `w-full bg-surface border-b border-gold/30 px-4 py-4 text-parchment focus:outline-none focus:border-gold focus:bg-background transition-all duration-300 rounded-none font-body shadow-sm`
  - Labels: `block font-mono text-[11px] text-gold uppercase tracking-[0.2em] mb-3`
  - Checkbox: Custom `w-5 h-5 border border-gold/40 bg-surface peer-checked:bg-gold peer-checked:border-gold` with `#111111` checkmark.

### Ticker Marquee & Process Timeline

- **Ticker Marquee:** `border-y border-gold/20 py-5`, `IBM Plex Mono` `13px` `uppercase tracking-widest text-gold`, items separated by ` · `, `35s linear infinite`, pauses on hover and `prefers-reduced-motion: reduce`.
- **Process Timeline:** 4-column desktop / vertical mobile list with `w-12 h-12 rounded-full bg-surface border-2 border-gold font-mono text-[16px] text-gold font-bold shadow-[0_0_15px_rgba(200,169,110,0.15)]` badges linked by a scroll-driven gold line (`useScroll` + `useTransform`).

---

## 7. Motion & Easing Tokens

```css
--ease-premium: cubic-bezier(0.22, 1, 0.36, 1);
--ease-out-expo: cubic-bezier(0.16, 1, 0.3, 1);
--ease-smooth: cubic-bezier(0.4, 0, 0.2, 1);

--duration-fast: 0.2s;
--duration-base: 0.35s;
--duration-slow: 0.6s;
--duration-reveal: 0.8s;
```

- **Standard Section Reveal (`Section.jsx`):**
  - `initial={{ opacity: 0, y: 30 }}`
  - `whileInView={{ opacity: 1, y: 0 }}`
  - `viewport={{ once: true, margin: "-60px" }}`
  - `transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}`
- **Page Transition (`App.jsx` & Page wrappers):**
  - `<AnimatePresence mode="wait">` with `initial={{ opacity: 0 }}`, `animate={{ opacity: 1 }}`, `exit={{ opacity: 0 }}`, `transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}`.
- **Staggered Children:** `staggerChildren: 0.1`, individual items `delay: i * 0.1` or `0.15`.

---

## 8. Quick Starter `index.css` Drop-In for the New Project

Copy this base stylesheet into the new project's `src/index.css` (paired with the Google Fonts `<link>` for `Cormorant Garamond` in `index.html`) to immediately match the design system:

```css
@import "tailwindcss";
@import url('https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:ital,wght@0,100;0,200;0,300;0,400;0,500;0,600;0,700;1,100;1,200;1,300;1,400;1,500;1,600;1,700&family=Montserrat:ital,wght@0,100..900;1,100..900&family=Petit+Formal+Script&display=swap');

@theme {
  --color-background: #F8F6F2;
  --color-surface: #FFFFFF;
  --color-parchment: #111111;
  --color-gold: #C9A96E;
  --color-muted: #6B7280;

  --font-display: '"Cormorant Garamond"', serif;
  --font-body: "Montserrat", sans-serif;
  --font-mono: "IBM Plex Mono", monospace;
  --font-label: "IBM Plex Mono", monospace;
  --font-script: "Petit Formal Script", cursive;

  --spacing-section-y: 120px;
}

@layer base {
  :root {
    --bg-primary: #F8F6F2;
    --bg-surface: #FFFFFF;
    --text-main: #111111;
    --text-secondary: rgba(17, 17, 17, 0.85);
    --text-muted: #6B7280;
    --text-inverse: #FFFFFF;
    --accent: #C9A96E;
    --accent-hover: #A8864C;
    --accent-light: rgba(201, 169, 110, 0.15);
    --border-ui: #E5E0D8;
    --border-light: rgba(229, 224, 216, 0.5);
    --border-dark: #C9A96E;
    --footer-bg: #0A0A0A;
    --footer-text: #F8F6F2;
    --font-heading: '"Cormorant Garamond"', serif;
    --font-body: 'Montserrat', sans-serif;
    --font-script: 'Petit Formal Script', cursive;
    --ease-premium: cubic-bezier(0.22, 1, 0.36, 1);
    --ease-out-expo: cubic-bezier(0.16, 1, 0.3, 1);
    --ease-smooth: cubic-bezier(0.4, 0, 0.2, 1);
  }

  html { scroll-behavior: smooth; -webkit-font-smoothing: antialiased; -moz-osx-font-smoothing: grayscale; font-size: 16px; }
  body { font-family: var(--font-body); background-color: var(--bg-primary); color: var(--text-main); line-height: 1.65; overflow-x: hidden; }
  h1, h2, h3, h4, h5, h6 { font-family: var(--font-heading); font-weight: 400; }
  h1 { font-size: clamp(56px, 8vw, 96px); line-height: 1.05; }
  h2 { font-size: clamp(36px, 5vw, 56px); line-height: 1.15; }
  h3 { font-size: 24px; line-height: 1.3; }
  p { font-size: 16px; line-height: 1.7; }
  ::selection { background-color: var(--accent); color: #FFFFFF; }
}
```
