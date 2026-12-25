---
name: "Nizam Al-Mudarrib — Instructor Portal Design System"
description: "Bilingual RTL-first design system for an interactive e-learning instructor portal built for Next.js + TypeScript + Prisma + MySQL."
---

## Overview

Nizam Al-Mudarrib (نظام المدرب) is an architectural, high-clarity instructor workspace designed for course creation, curriculum structuring, student tracking, attendance, assessments, and analytics. The system pairs a clean alabaster-tinted light surface with deep plum primary actions and teal accents, conveying academic rigor and calm operational control. Every interface component is structured to translate cleanly into modular React components with full Arabic (`dir="rtl"`) and English (`dir="ltr"`) parity.

## Colors

The palette uses a deep plum primary (`#5300B7` / `#6D28D9`) for primary actions and active navigation states, paired with a crisp teal secondary (`#006A61` / `#0D9488`) for progress indicators, mastery tags, and video stream states. Status colors (`success`, `warning`, `error`) are strictly reserved for semantic feedback (published status, attendance, quiz results, and validation).

```yaml
colors:
  accent: "#0D9488"
  success: "#0F6E56"
  on-success: "#FFFFFF"
  success-container: "#D1FAE5"
  on-success-container: "#064E3B"
  warning: "#B45309"
  on-warning: "#FFFFFF"
  warning-container: "#FEF3C7"
  on-warning-container: "#78350F"
  light:
    primary: "#5300B7"
    on-primary: "#FFFFFF"
    primary-container: "#6D28D9"
    on-primary-container: "#FFFFFF"
    secondary: "#006A61"
    on-secondary: "#FFFFFF"
    secondary-container: "#CCFBF1"
    on-secondary-container: "#004D45"
    tertiary: "#6B3000"
    on-tertiary: "#FFFFFF"
    tertiary-container: "#8F4200"
    on-tertiary-container: "#FFC19E"
    error: "#BA1A1A"
    on-error: "#FFFFFF"
    error-container: "#FFDAD6"
    on-error-container: "#93000A"
    background: "#F9F9FB"
    on-background: "#1D1A24"
    surface: "#F9F9FB"
    surface-dim: "#DFD7E5"
    surface-bright: "#FFFFFF"
    surface-container-lowest: "#FFFFFF"
    surface-container-low: "#F3F1F7"
    surface-container: "#ECE8F2"
    surface-container-high: "#E5E0EC"
    surface-container-highest: "#DDD7E6"
    on-surface: "#1D1A24"
    surface-variant: "#E9DFF4"
    on-surface-variant: "#4A4455"
    outline: "#7B7486"
    outline-variant: "#D5CEDE"
    inverse-surface: "#332F39"
    inverse-on-surface: "#F6EEFC"
    inverse-primary: "#D3BBFF"
  dark:
    primary: "#D3BBFF"
    on-primary: "#3F008D"
    primary-container: "#6D28D9"
    on-primary-container: "#DAC5FF"
    secondary: "#6BD8CB"
    on-secondary: "#003732"
    secondary-container: "#29A195"
    on-secondary-container: "#001D1A"
    tertiary: "#FFB68B"
    on-tertiary: "#522300"
    tertiary-container: "#8F4200"
    on-tertiary-container: "#FFC19E"
    error: "#FFB4AB"
    on-error: "#690005"
    error-container: "#93000A"
    on-error-container: "#FFDAD6"
    background: "#15121B"
    on-background: "#E8E0EE"
    surface: "#15121B"
    surface-dim: "#15121B"
    surface-bright: "#3C3742"
    surface-container-lowest: "#100D16"
    surface-container-low: "#1D1A24"
    surface-container: "#221E28"
    surface-container-high: "#2C2833"
    surface-container-highest: "#37333E"
    on-surface: "#E8E0EE"
    surface-variant: "#4A4455"
    on-surface-variant: "#CCC3D7"
    outline: "#958DA1"
    outline-variant: "#4A4455"
    inverse-surface: "#E8E0EE"
    inverse-on-surface: "#332F39"
    inverse-primary: "#7331DF"
```

## Typography

Editorial precision across Arabic and English: **Noto Kufi Arabic** anchors headlines and section titles with crisp geometric terminals; **Noto Sans Arabic** handles all body copy, table cells, and form labels with generous legibility; **Fira Code** renders Video IDs, course codes, timestamps, and tabular metrics. Every display/headline level above `32px` includes a `-mobile` counterpart.

```yaml
typography:
  display-lg:
    fontFamily: "Noto Kufi Arabic"
    fontSize: 36px
    fontWeight: 700
    lineHeight: 46px
    letterSpacing: 0px
  display-lg-mobile:
    fontFamily: "Noto Kufi Arabic"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 36px
    letterSpacing: 0px
  headline-lg:
    fontFamily: "Noto Kufi Arabic"
    fontSize: 24px
    fontWeight: 700
    lineHeight: 34px
    letterSpacing: 0px
  headline-md:
    fontFamily: "Noto Kufi Arabic"
    fontSize: 20px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: 0px
  title-lg:
    fontFamily: "Noto Kufi Arabic"
    fontSize: 17px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  title-md:
    fontFamily: "Noto Sans Arabic"
    fontSize: 15px
    fontWeight: 600
    lineHeight: 22px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Noto Sans Arabic"
    fontSize: 15px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "Noto Sans Arabic"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 22px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Noto Sans Arabic"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 18px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Noto Sans Arabic"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0px
  label-md:
    fontFamily: "Noto Sans Arabic"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0px
  label-sm:
    fontFamily: "Noto Sans Arabic"
    fontSize: 11px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0px
  mono-md:
    fontFamily: "Fira Code"
    fontSize: 13px
    fontWeight: 500
    lineHeight: 20px
    letterSpacing: 0px
```

## Layout & Spacing

The application uses a compact icon+label top navigation bar (`64px` height, responsive drawer on mobile) paired with a contextual sub-header and a wide 12-column content canvas (`max-w-7xl`, `24px` page padding on desktop, `16px` on mobile). All spacing follows a strict `4px` / `8px` grid. Directionality defaults to `dir="rtl"` (`lang="ar"`) and switches cleanly to `dir="ltr"` (`lang="en"`) via the global language toggle.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 40px
  page-margin: 24px
```

## Elevation & Depth

Flat architectural clarity: surfaces rely on crisp `1px` borders (`outline-variant`) and subtle tonal separation (`surface` `#F9F9FB` ground vs `surface-container-lowest` `#FFFFFF` cards) rather than heavy drop shadows. Only floating modals, confirmation dialogs, and dropdown menus use a restrained ambient shadow. No glassmorphism or backdrop blur is used.

## Shapes

Structured `8px` cards and containers, `6px` buttons, inputs, and table rows, and `full` (`9999px`) pills strictly for status badges and skill tags.

```yaml
rounded:
  sm: 4px
  DEFAULT: 6px
  md: 8px
  lg: 12px
  full: 9999px
```

## Motion & Micro-interaction

Motion is crisp and functional. Interactive state changes (hover, focus rings, toggle switches) respond in `100ms` with `ease-out`; modals and drawers enter in `200ms` and exit in `150ms`. Only `transform`, `opacity`, and color properties are animated.

```yaml
motion:
  state-change:
    duration: 100ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 200ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

- **Tone of voice:** Clear, direct, instructional, and respectful. Avoids marketing buzzwords and filler.
- **Button and action labels:** Always verb-first naming the exact outcome (e.g., "إضافة دورة جديدة" / "Add New Course", "حفظ التغييرات" / "Save Changes", "تأكيد الحذف" / "Confirm Delete").
- **Empty, loading, and error states:** Never fabricate real-world student counts or fake completed statistics when a view is in empty state. Display explicit empty states (e.g., "لا توجد دورات حتى الآن") with a primary CTA to create the first item, and clear validation errors on required fields.
- **Numbers and IDs:** Use `tabular-nums` for percentages, scores, dates, and lesson order numbers; use `Fira Code` (`font-mono`) for Video IDs (`cf-stream-...`, YouTube IDs).

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **Modal** → `@components/modal.html` — `modal-standard`, `modal-alert`, `modal-drawer`
- **Table** → `@components/table.html` — `table-standard`, `table-interactive`, `table-selectable`
