# Entrivo design system

The current dashboard direction is dark-first Executive Glass: layered indigo-to-
violet surfaces with soft depth. Light mode uses white glass cards over a faint
indigo-tinted page background. Both themes are token-driven.

The shared UI kit lives in `src/components/ui`. New and migrated pages should use the
semantic tokens below instead of page-specific colors and control styles. The shell
sets the application theme with `data-theme="light"` or `data-theme="dark"`; when no
preference is saved, the theme follows the operating-system preference.

## Tokens

Use the Tailwind utilities backed by CSS variables in `src/app/globals.css` and
`tailwind.config.ts`:

| Purpose | Utilities |
| --- | --- |
| Page and component surfaces | `bg-background`, `bg-surface`, `bg-surface-secondary`, `bg-surface-hover`, `bg-surface-card`, `bg-surface-glass`, `bg-surface-subtle` |
| Text | `text-text`, `text-text-muted` |
| Brand actions | `bg-brand`, `text-brand-fg`, `text-brand-on`, `border-brand` |
| Semantic status | `text-success-fg` / `bg-success-subtle`, `text-warning-fg` / `bg-warning-subtle`, `text-danger-fg` / `bg-danger-subtle`, `text-info-fg` / `bg-info-subtle` |
| Boundaries | `border-border` for decorative dividers; `border-hairline` for glass surfaces; `border-strong` only for form-control boundaries |
| Keyboard focus | `ring-focus-ring` with `shadow-focus-glow` |
| Gradient and glass | `bg-brand-gradient`, `bg-page-glow`, `bg-panel-glass`, `backdrop-blur-glass` |
| Depth | `shadow-glass`, `shadow-card`, `shadow-brand-glow`, `shadow-brand-glow-sm` |

Brand palette steps (`brand-50` through `brand-900`) and accent utilities remain
available for existing callers. Semantic foreground/subtle pairs must be used together
for status messages; danger remains reserved for emergencies and destructive actions.
Do not communicate status with color alone.

Token pairs are validated in both themes by `pnpm check:contrast`: text must meet
4.5:1 and icon/control boundaries must meet 3:1. `border-strong` is reserved for
inputs, selects, textareas, checkboxes, and focus treatment; filled buttons and cards
use surface, gradient, and shadow instead. Run this check after changing token values.
Existing CSS variables and Tailwind color aliases remain available to unmigrated
pages. Legacy `.glass-card`, `.glass-panel`, and `.glass-card-interactive` classes use
the current hairline, layered shadow, subtle blur, and solid fallback.

## Shape, spacing, type, and motion

- Radius utilities: `rounded-sm`, `rounded-control`, `rounded-card`, `rounded-panel`,
  `rounded-md`, `rounded-lg`, `rounded-xl`, `rounded-2xl`, `rounded-3xl`,
  `rounded-4xl`, and `rounded-pill`. Controls use 10–12px radii, cards 16–20px,
  panels about 20px, and badges are fully rounded.
- Use Tailwind's 4px-based spacing scale; the project additionally defines `18`
  (4.5rem), `22` (5.5rem), and `30` (7.5rem).
- Use the Tailwind type scale (`text-xs` through `text-4xl`) and explicit readable
  line heights for dense or multilingual content. Inter is followed by Noto Sans
  Gujarati and Noto Sans Devanagari fallbacks. Gujarati and Hindi receive increased
  line height globally to prevent clipped glyphs and wrapped labels.
- Shadows: `shadow-sm`, `shadow-md`, `shadow-lg`, `shadow-card`, `shadow-surface`,
  `shadow-overlay`, `shadow-glass`, and brand/focus glow variants. Glass blur is
  limited to cards, sidebar, topbar, and small overlays; use a solid fallback where
  `backdrop-filter` is unavailable.
- Controls are 40px high by default and 14px text; use `size="touch"` or 44px+
  actions for kiosk, guard, and reception touch surfaces. Filled primary actions use
  the brand gradient without a strong border.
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
- Test both themes and verify Gujarati/Hindi wrapping and line height.
- Preserve emergency urgency and the meaning of success, warning, danger, and info.

## Don't

- Add hard-coded hex colors, `slate-*`, `white`, or other palette colors to migrated
  components.
- Do not use `border-strong` on decorative cards or filled buttons; reserve it for
  form controls and focus boundaries.
- Put essential information only in a tooltip, chart color, or animation.
- Add heavy blur/backdrop-filter to large surfaces or introduce UI dependencies
  without a specific need.
- Put untranslated text or hard-coded accessibility labels in shared primitives.

## Page migration checklist

- [ ] Move visible text and accessible labels to real English, Gujarati, and Hindi
  `next-intl` messages, following `docs/I18N_GLOSSARY.md`.
- [ ] Replace page-specific controls and cards with the shared primitives; preserve
  existing behavior, hooks, and selectors.
- [ ] Use semantic tokens for both themes and verify contrast with `pnpm check:contrast`.
- [ ] Check 360px, tablet, and desktop layouts; ensure multilingual text wraps without
  clipping and touch controls meet the required size.
- [ ] Verify keyboard navigation, visible focus, reduced motion, and status semantics.
- [ ] For dashboard visual review, run the `CAPTURE=1` visual-capture E2E matrix
  against a dedicated guarded test database; captures are written under ignored
  `test-results/visual/`.
- [ ] Run the relevant lint, type-check, unit, accessibility, and browser checks; mark
  checks as verified only after they have actually run.
