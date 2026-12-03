# Entrivo design system

## Enterprise DataTable

`src/components/ui/DataTable.tsx` is the shared responsive table primitive for
R3 and later modules. It uses the shadcn `Table`, `Select`, `Checkbox`, and
`DropdownMenu` primitives and semantic theme tokens.

```tsx
<DataTable<Row>
  rows={rows}
  columns={columns}
  getRowKey={(row) => row.id}
  renderMobileCard={(row) => <VisitorCard row={row} />}
  searchValue={query}
  onSearchChange={setQuery}
  caption={t("tableCaption")}
  urlState
/>
```

### Props

| Prop | Purpose |
|---|---|
| `rows`, `columns`, `getRowKey` | Current result set, column definitions, stable row identity. A sortable column supplies `sortValue`. |
| `renderMobileCard` | Card presentation below the 768px `md` breakpoint. |
| `searchValue`, `onSearchChange`, `searchPlaceholder` | Controlled, localized search field. The consumer owns filtering and can debounce remote searches. |
| `filters`, `hasActiveFilters`, `onClearFilters` | Filter controls, no-results state, and a clear-filters action. |
| `secondaryToolbar` | A second toolbar row for tabs or scoped view controls; the visitor list uses it for status/count tabs. |
| `pageSize` | Initial client page size; choices are 10, 25, 50, and 100. |
| `manualPagination`, `totalRows`, `onPageChange`, `onPageSizeChange` | Server pagination integration. Supply the current page in `rows` and the overall count in `totalRows`. |
| `manualSorting`, `onSortChange` | Server sorting integration. `sortValue` defines sortable headers and `onSortChange` receives `{ key, direction }`. |
| `urlState` | Reads/writes `page`, `pageSize`, and `sort` query parameters; consumers may serialize their own filter parameters. Back/forward restores table navigation state. |
| `loading`, `error`, `onRetry` | Column-shaped responsive skeletons and retryable error state. |
| `selectable`, `renderBulkActions` | Optional selection toolbar. Leave disabled when the feature has no existing bulk endpoint. |
| `caption` | Accessible, screen-reader-only table caption. |

The visitor list currently receives a full result set from the server page.
Its search, status/type/host/date filters, sorting, and pagination therefore
run client-side over that supplied set. The existing visitors API supports
search and type filtering but has no page/sort contract and caps its result set;
R3 does not change that API. Future consumers should use manual pagination and
sorting when their existing endpoint supports those operations.

The component includes sortable headers with `aria-sort`, column visibility,
comfortable/compact density (stored in local storage), pagination controls,
polite result counts, keyboard-focusable rows, Enter to open a row, and arrow-key
row navigation. Row selection is opt-in. Horizontal overflow is contained by
the table wrapper; mobile cards avoid page-level horizontal scrolling.

The development-only `/styleguide` demonstrates populated, loading, error, and
empty states. Keep translated state labels in all three locale message files.

## Never use raw palette colors

Use semantic theme tokens for page styling. `pnpm check:theme` enforces this
rule outside the explicitly documented kiosk, printed-pass, and email-preview
surfaces.

| Legacy style | Replacement |
| --- | --- |
| `text-white` or pale slate text on a page/card | `text-foreground` |
| Slate/gray secondary text | `text-muted-foreground` |
| Text over a solid semantic fill | matching `*-foreground` token |
| Dark page/card backgrounds | `bg-background` or `bg-card` |
| Dark row and hover backgrounds | `bg-muted` / `hover:bg-muted` |
| Dark-era white/slate borders | `border-border` |
| Dark status chips | shared `Badge` / `StatusPill` semantic tones |
| Dark-era actions | shared `Button` variants |
| Chart/SVG colors | CSS variables from `--chart-1` through `--chart-5` |

Do not add hex/RGB palette values, raw Tailwind palette colors, or `dark:`
variants to ordinary page surfaces. Keep brand and kiosk exceptions isolated.

