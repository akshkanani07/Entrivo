# Entrivo Premium Design Brief (the source of truth for every UI task)

## 0. Goal
Entrivo must look and feel like a funded, enterprise-grade SaaS (the level of Linear, Vercel,
Stripe, Raycast): calm, precise, fast, trustworthy. "Mission control for the front desk and
security". Premium = restraint + depth + consistency + polish in every state, not decoration.
Visual change only: never change APIs, RBAC, tenant logic, data, routing or business rules,
except where a task explicitly allows it.

## 1. Principles
1. Hierarchy first: the one thing the user came for is above the fold and obvious.
2. Depth over borders: separate surfaces with soft layered shadow, tint and blur, not thick lines.
3. Density with air: compact controls (14px), generous grouping (16 to 24px gaps).
4. Every state is designed: loading (skeleton), empty (helpful), error (recoverable), success.
5. Same recipe everywhere: if two screens look different for the same job, one is wrong.
6. Calm motion: short, subtle, reduced-motion safe.
7. Real data feel: never show raw zeros or empty axes as if broken; show designed empty states.

## 2. Tokens (define as CSS variables in globals.css for dark and light; never hard-code in components)
Dark (default look):
- page background: #070B14 plus two soft radial glows: rgba(99,102,241,.16) top-left
  (1200x600) and rgba(139,92,246,.10) top-right (900x500)
- card surface: rgba(255,255,255,.035); raised: .055; hover: .07; hairline border: rgba(255,255,255,.08)
- Composited over #070B14, card/raised/hover surfaces are #10141C, #151821, and #181C24.
- sidebar/topbar: rgba(10,14,26,.72) with backdrop-blur 20px, hairline rgba(255,255,255,.06)
- text: primary #F1F5F9, secondary #94A3B8, tertiary #8391A7 (all must pass AA via pnpm check:contrast)
- primary-button gradient: 135deg #4F46E5 to #7C3AED; white 14px text must pass AA at both stops
- decorative gradient only: 135deg #6366F1 to #8B5CF6 (glows, chart fills, active tints, avatar rings)
- brand glow: 0 8px 24px -8px rgba(99,102,241,.55)
- card shadow: inset 0 1px 0 rgba(255,255,255,.04), 0 12px 32px -16px rgba(0,0,0,.6)
- strong border (form-control boundaries only): #5B6B85 (3.41:1 on card #10141C, 3.28:1 on raised #151821); muted slate, never white
- focus ring: #818CF8, 2px plus a soft brand glow
Light:
- page #F5F6FB with a faint indigo radial (rgba(99,102,241,.08)); cards #FFFFFF; hairline rgba(15,23,42,.08)
- Glass card, raised, and hover surfaces composite to #FFFFFF over the page background.
- shadow: 0 1px 2px rgba(15,23,42,.04), 0 12px 32px -18px rgba(15,23,42,.18)
- text #0F172A / #475569 / #64748B(decorative only); sidebar white at 80% with blur
- primary-button gradient: 135deg #4F46E5 to #7C3AED; decorative gradient remains #6366F1 to #8B5CF6 only
- strong border (form-control boundaries only): #7A8AA0 (3.52:1 on white, 3.26:1 on #F5F6FB); muted slate, never white
- focus ring: #4F46E5, 2px plus a soft brand glow
Cards, chips, buttons, topbar and sidebar use the hairline only. Filled primary buttons have no border.
Secondary buttons use a hairline of white .10 (dark) or slate .12 (light). Strong borders are never
used on cards, chips, buttons, navigation or decorative surfaces.
Shape: radius card 16, panel and modal 20, control 10 to 12, chip and badge 999. Nothing square.
Type: Inter + Noto Sans Gujarati + Noto Sans Devanagari. Page title 26/32 semibold -0.01em;
section title 15/22 semibold; body and controls 14/20; caption 12/16; overline 11/16 uppercase
+0.08em; KPI number 30/36 semibold tabular-nums. Gujarati/Hindi line-height 1.6.
Controls: height 40 (sm 32, lg 48, touch 56). Icons: lucide 18px, stroke 1.75, consistent.
Spacing: gutters 24 desktop / 16 mobile; card padding 20 (compact 16); grid gap 16 to 20.
Motion: 160 to 200ms cubic-bezier(.16,1,.3,1); cards fade-up with 40ms stagger on load; skeleton
shimmer; hover lift 1px; everything under prefers-reduced-motion: reduce becomes instant.
Charts: palette indigo #6366F1, violet #8B5CF6, cyan #22D3EE, emerald #34D399, amber #FBBF24,
rose #FB7185 from CSS variables; area fills fade from 35% to 0% opacity; rounded bars; subtle
gridlines; tooltips are glass cards; never color alone (labels/values/patterns).
Semantic: success/warning/danger/info as soft tinted background + colored text + matching icon.
Danger/emergency stays unmistakable.

## 3. Component recipes
- Card: glass surface, hairline border, radius 16, padding 20, soft shadow; interactive = hover lift + brighter border.
- Button: primary = brand gradient + glow, white text; secondary = raised surface + hairline; ghost; danger.
  40px, radius 10, 14px medium, loading spinner, visible focus ring. No heavy borders.
- Input/Select/Textarea: 40px, radius 10, 14px text, translucent fill, strong border (3:1), focus = ring.
- Badge/StatusPill: round, tinted bg, 12px medium, optional dot.
- Tabs: segmented pill or underline with a sliding indicator; arrow-key accessible.
- Table: sticky header, 44px rows, hover tint, no zebra, hairline row dividers, sortable headers,
  sticky first column on mobile or card-list fallback, pagination in a footer bar, bulk-action bar.
- Dialog/Drawer: glass panel radius 20, dim backdrop with blur, focus trap, Esc. Toasts: glass, top-right.
- KPI StatCard: icon chip (tinted rounded square), label 12px, value 30px tabular, delta chip
  (up/down with color and arrow), optional sparkline.
- PageHeader: title + one-line subtitle + breadcrumbs + right-side actions; filters sit in a slim toolbar.
- EmptyState: illustrative icon in a tinted circle, one line, one primary action. Skeletons match the real shapes.
- Command palette (Cmd/Ctrl+K): glass modal, grouped results, keyboard hints.
- Avatars: gradient initials circle. Charts and tables always have a title, a subtitle and an action menu.

## 4. Layout and page templates (every route maps to one)
Shell: 264px glass sidebar (72px collapsed) with a compact org card, grouped nav (small overlines),
items 40px radius 10, ACTIVE = gradient-tinted bg + 2px left accent + brand icon (never a solid
saturated block), compact user card at the bottom. Topbar 64px translucent: title/breadcrumb,
command-search pill with shortcut hint, subtle date-time chip, bell with unread dot, theme
toggle, gradient "New" button with dropdown, avatar. Mobile: glass bottom tab bar with active
gradient, labels at least 12px, safe-area padding, More drawer in the same style.
T1 Dashboard/analytics: greeting + live chip; slim filter toolbar; KPI row above the fold; attention
   strip only when needed; chart grid; live lists; compact setup checklist card (only while incomplete).
T2 List/table: header with count and actions; segmented status filters; search; filter chips;
   table (or card list on mobile); pagination; bulk actions; empty and loading states.
T3 Detail: hero header (avatar, name, status pill, key actions); tabs; main column plus a summary
   side card; activity timeline.
T4 Form/wizard: stepper with progress; sectioned glass cards; inline validation; sticky footer actions;
   review step.
T5 Settings: left section nav on desktop (tabs on mobile); section cards; unsaved-changes bar.
T6 Kiosk/touch: full-screen, language-first, huge targets (56px or more), progress dots, one task per
   screen, idle reset, calm premium look, readable from 1 meter.
T7 Auth: split layout. Left brand panel with gradient, glow, logo and 3 value highlights; right a
   clean form card. Mobile: single column with the brand header.
T8 Public/token pages (pass, feedback, pre-register, desk display): mobile-first card, org branding,
   the pass designed like a boarding pass (QR, name, host, time), print-friendly.
T9 Emergency/Muster: urgent but premium; red-tinted surface with glow, large status buttons, sticky
   counts, always unmistakable; DRILL clearly labeled.

## 5. Premium checklist (every phase must pass ALL, otherwise it is not done)
1 No square corners. 2 No thick or bright borders on cards, chips, buttons, nav. 3 Controls 40px with
14px text. 4 Primary content above the fold at 1440x900 and 360x800. 5 KPI numbers tabular. 6 Hover,
focus, active, disabled states exist. 7 Loading skeletons match real shapes. 8 Empty states are
designed and useful. 9 Light and dark both look premium. 10 360px, 820px, 1440px all clean, no
horizontal scroll. 11 Gujarati and Hindi do not clip or break. 12 Text AA (pnpm check:contrast).
13 Reduced-motion respected. 14 Icons consistent size and stroke. 15 No hard-coded colors or English
strings. 16 No layout shift on load. 17 Existing Playwright selectors still work.

## 6. Anti-patterns (rejected on sight)
Heavy white borders on everything; square or boxy cards; 18px text inside controls; giant onboarding
or checklist cards above KPIs; solid saturated blocks for active nav; boxed double-border topbar
buttons; raw zeros and empty charts without an empty state; inconsistent icon sizes; all-caps
everywhere; dark-only hard-coded colors; decoration that hurts readability.

## 7. Brand
Refine the logo mark (SVG, indigo-violet gradient shield), favicon, app and PWA icons, splash,
OG image, and a consistent wordmark "ENTRIVO". Microcopy: short, human, confident; no jargon.

## 8. Execution protocol (every phase)
1 Plan (10 lines) plus an ASCII wireframe of the template instance, then continue.
2 Implement with primitives only, tokens only, i18n (en/gu/hi, glossary), no behavior change.
3 Capture screenshots with a CAPTURE=1 Playwright spec: 1440, 820, 360 wide, light and dark, for the
  roles that see the page, saved to test-results/visual/ (git-ignored).
4 Self-review against section 5: list each failing item and fix it before reporting.
5 Run lint, tsc, test, i18n:check, build, check:contrast. Say what ran, what was only written.
6 Update docs/PROGRESS.md. Do not commit. Stop and wait for "next".

## 9. Phase order
P0 foundation (R2-FIX) / P1 shell + home / P2 desk pages: visitors, new walk-in, check-in, security,
muster / P3 auth + public pages: login family, pass, badge, feedback, pre-register / P4 kiosk and
self-check-in / P5 invitations, pre-registrations, approvals / P6 parking, deliveries, contractors,
documents, meeting rooms / P7 analytics, reports, feedback inbox, audit logs / P8 employees,
organization, integrations, notifications, settings / P9 polish: 404, error, offline, legal pages,
email templates, PDFs, brand assets, microcopy, performance and a final accessibility sweep.
