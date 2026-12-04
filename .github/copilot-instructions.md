# Entrivo project rules

Entrivo is an existing enterprise visitor management platform: Next.js 15 App Router, TypeScript, Prisma 6 + PostgreSQL, BullMQ/Redis, Mailjet, Web Push, Slack/Teams. Do NOT rewrite the project. Extend it and follow existing patterns.
Every UI task must follow docs/DESIGN_BRIEF.md (tokens, templates, premium checklist). Read it first.

- Validate every input with zod (src/lib/zod-helpers.ts).
- Enforce tenant isolation on every query (src/lib/tenant.ts).
- Check RBAC on every route (src/lib/rbac.ts).
- Write AuditLog entries and apply rate limiting (src/lib/rate-limit.ts) on new routes.
- Send notifications through src/services/notifications (dispatcher + channels).
- Every email uses the shared layout in src/services/email/email.templates.ts.
- Every schema change needs a Prisma migration (UTF-8, no BOM). Use pnpm.
- Never log secrets, tokens or phone numbers. Never commit .env.
- Windows PowerShell commands only. Show the complete updated file for each change.
- Work on one phase at a time, then stop and wait for "next".

## UI & Design System Rules (Entrivo Ink & Mist)
- **Single theme only**: "Entrivo Ink & Mist" HSL tokens in `src/app/globals.css`. No dark/light toggle, no `dark:` variants, no `data-theme`.
- **shadcn/ui only**: Every button, input, select, textarea, checkbox, switch, radio, dialog, sheet, dropdown, popover, tooltip, tabs, table, badge, card, alert, skeleton, toast (`sonner`), command, breadcrumb, pagination, avatar, separator, scroll-area, and sidebar MUST use `src/components/ui/*` (never raw `<button>`, `<input>`, `<select>`, `<textarea>`, `<table>`, or native `<dialog>` outside `src/components/ui`).
- **Semantic tokens only**: Use `bg-background`, `bg-card`, `text-foreground`, `text-muted-foreground`, `border-border`, `bg-primary`, `text-destructive`, `bg-success/10`, etc. No hex, `rgb()`, `bg-[#...]`, or raw Tailwind palette classes (`slate-*`, `indigo-*`, etc.) in migrated pages.
- **Variants & classes**: Use `cva` and `cn()` from `src/lib/utils.ts`. No `style={{}}` except truly dynamic numeric values (progress width, chart sizes, virtualized positions).
- **Shared patterns**: Use `StatusBadge` for all statuses, and `EmptyState`, `Skeleton`, and error states with retry on all list/table pages.
- **i18n**: No hardcoded user-facing strings; add keys to `messages/en.json`, `messages/gu.json`, and `messages/hi.json` and run `pnpm i18n:check`.
- **No seed/demo data or templates**: Never add seed data, demo placeholders, or DB-seeded templates.
- **New code**: Never use `V2_ROUTES`-excluded legacy classes (`bg-surface*`, `brand-*`, `.glass-panel`, `.glass-card`) in new code.