# Entrivo design system

Entrivo uses one fixed light theme with an orange primary and navy brand panel. There is no light/dark switch, system-theme
preference, `dark:` variant, or `data-theme` mode. The shared UI kit lives in
`src/components/ui`; new and migrated pages use semantic tokens rather than
page-specific colors and control styles.

R2 updates the overlay contract to light theme, warm orange primary, navy auth
panel, fixed sidebar, and shadcn/Radix portals. Overlay content must use
`sideOffset={8}`, collision-aware Portal positioning, trigger-width Select content,
fixed-width aligned topbar menus, 36px+ items, visible focus, Escape close, and
trigger focus restoration. On mobile, long menu/select flows use Sheet/Drawer when
appropriate rather than stretched full-width menus.

## Tokens

Use the Tailwind utilities backed by CSS variables in `src/app/globals.css` and
`tailwind.config.ts`:

| Purpose | Utilities |
| --- | --- |
| Page and component surfaces | `bg-background`, `bg-card`, `bg-popover`, `bg-muted`, `bg-accent` |
| Text | `text-foreground`, `text-card-foreground`, `text-muted-foreground`, `text-primary`, `text-link` |
| Primary and secondary actions | `bg-primary`, `text-primary-foreground`, `bg-secondary`, `text-secondary-foreground` |
| Semantic status | `text-success` / `bg-success/10`, `text-warning` / `bg-warning/10`, `text-destructive` / `bg-destructive/10`, `text-info` / `bg-info/10` |
| Boundaries | `border-border` for surfaces and dividers; `border-input` for controls |
| Keyboard focus | `ring-ring` |

These utilities are backed by the single active HSL token set in
`src/app/globals.css` and `tailwind.config.ts`. Use semantic tokens for all new UI;
do not add raw palette colors or theme-specific variants. Status labels must retain
their text or icon meaning and never rely on color alone.

`pnpm check:contrast` reads the fixed theme's active tokens and Tailwind mappings.
Normal text must meet 4.5:1; large text and UI boundaries/focus indicators must meet
3:1. Keep these thresholds unchanged, and run the check after changing token values.
Legacy classes remain only for unmigrated code and must not be used in new work.

## Never use raw palette colors

Use the following mapping when converting legacy pages. `pnpm check:theme` and
the ESLint restriction enforce the legacy class bans outside the documented
purpose-built surfaces.

| Legacy styling | Use |
| --- | --- |
| `text-white`, `text-slate-100/200` on a page/card | `text-foreground` |
| `text-slate-300/400/500`, `text-gray-*` | `text-muted-foreground` |
| White text on a semantic fill | matching `*-foreground` token |
| Dark slate/gray page or card background | `bg-background` or `bg-card` |
| Dark/translucent row or hover surface | `bg-muted` / `hover:bg-muted` |
| White/slate dark-era borders and dividers | `border-border` |
| Dark status chip | `Badge` or `StatusPill` with success, warning, danger, or info tone |
| Dark-era primary/secondary/destructive action | shared `Button` variant |
| Hard-coded chart/SVG color | CSS variable from the chart palette |

Purpose-built dark surfaces are limited to the auth brand panel, kiosk theme,
printed visitor pass, email previews/templates, tenant-provided badge branding,
and the white Google brand tile. Keep those exceptions scoped and do not reuse
them for ordinary page/card content.

## Shape, spacing, type, and motion

- Radius utilities: `rounded-sm`, `rounded-md`, `rounded-lg`, `rounded-xl`,
  `rounded-2xl`, and `rounded-full`. Controls use 10–12px radii, cards 16–20px,
  panels about 20px, and badges are fully rounded.
- Use Tailwind's 4px-based spacing scale.
- Use the Tailwind type scale (`text-xs` through `text-4xl`) and explicit readable
  line heights for dense or multilingual content. Inter is followed by Noto Sans
  Gujarati and Noto Sans Devanagari fallbacks. Gujarati and Hindi receive increased
  line height globally to prevent clipped glyphs and wrapped labels.
- Shadows: use Tailwind's `shadow-sm`, `shadow-md`, and `shadow-lg` utilities
  sparingly. Blur is limited to small overlays; provide a solid fallback where
  `backdrop-filter` is unavailable.
- Controls are 40px high by default and 14px text; use `size="touch"` or 44px+
  actions for kiosk, guard, and reception touch surfaces. Filled primary actions use
  the semantic primary token.
- Put nonessential transitions and animations behind `motion-safe:`. Global reduced
  motion rules must remain enabled; components using Framer Motion should respect
  `useReducedMotion()`.
- Skeletons use a token-based shimmer; do not animate when reduced motion is requested.
- Responsive design is mobile first. Keep kiosk and guard/reception controls at least
  44px tall and test at 360px, tablet, and desktop widths.

## Primitives

| Primitive | Location | Use |
| --- | --- | --- |
| `Button`, `IconButton` | `Button.tsx` | Variants, sizes, loading/disabled states; icon-only controls require an accessible label. |
| `Card`, `StatCard` | `Card.tsx`, `StatCard.tsx` | Surface variants and linked KPI cards. |
| `Input`, `Select`, `Textarea`, `Checkbox`, `Switch` | `FormControls.tsx` | Labeled controls with hint/error associations and invalid state. |
| `Badge`, `StatusPill` | `Badge.tsx`, `StatusPill.tsx` | Compact status labels with semantic tones. |
| `Tabs` | `Tabs.tsx` | Keyboard-navigable tab sets with ARIA relationships. |
| `Dialog`, `Drawer`, `ConfirmDialog` | `Dialog.tsx`, `ConfirmDialog.tsx` | Modal, side-panel, and confirmation flows with keyboard/focus handling. |
| `Dropdown` | `Dropdown.tsx` | Keyboard-operable action menus. |
| `Tooltip` | `Tooltip.tsx` | Supplemental labels; never the sole source of essential information. |
| `EmptyState`, `Skeleton`, `FilterBar` | `Feedback.tsx` | Empty/loading states and grouped filters. |
| `PageHeader`, `PageShell` | `PageHeader.tsx`, `PageShell.tsx` | Consistent page title, description, breadcrumbs, actions, and content spacing. |
| `DataTable` | `DataTable.tsx` | Existing table behavior with shared token styling. |

All visible and accessible text is supplied by the caller and translated with
`next-intl`; primitives must not introduce user-facing English defaults. Prefer
`cn()` from `src/lib/utils` for Tailwind class merging.

## Do

- Use semantic surface, text, border, focus, and status tokens.
- Use the UI primitives for controls and preserve existing roles, labels, IDs, and
  `data-testid` hooks when migrating.
- Provide visible keyboard focus, a logical tab order, and accessible names.
- Test the fixed theme and verify Gujarati/Hindi wrapping and line height.
- Preserve emergency urgency and the meaning of success, warning, danger, and info.

## Don't

- Add hard-coded hex colors, `slate-*`, `white`, or other palette colors to migrated
  components.
- Do not use `border-input` on decorative cards or filled buttons; reserve it for
  form-control boundaries and use the focus token for focus indicators.
- Put essential information only in a tooltip, chart color, or animation.
- Add heavy blur/backdrop-filter to large surfaces or introduce UI dependencies
  without a specific need.
- Put untranslated text or hard-coded accessibility labels in shared primitives.

## Page migration checklist

- [ ] Move visible text and accessible labels to real English, Gujarati, and Hindi
  `next-intl` messages, following `docs/I18N_GLOSSARY.md`.
- [ ] Replace page-specific controls and cards with the shared primitives; preserve
  existing behavior, hooks, and selectors.
- [ ] Use semantic tokens and verify contrast with `pnpm check:contrast`.
- [ ] Check 360px, tablet, and desktop layouts; ensure multilingual text wraps without
  clipping and touch controls meet the required size.
- [ ] Verify keyboard navigation, visible focus, reduced motion, and status semantics.
- [ ] For dashboard visual review, run the `CAPTURE=1` visual-capture E2E matrix
  against a dedicated guarded test database; captures are written under ignored
  `test-results/visual/`.
- [ ] Run the relevant lint, type-check, unit, accessibility, and browser checks; mark
  checks as verified only after they have actually run.
