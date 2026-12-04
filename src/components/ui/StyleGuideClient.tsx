"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import {
  Activity,
  MoreHorizontal,
  Search,
  ShieldCheck,
  UserRound,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { UserAvatar } from "@/components/ui/UserAvatar";
import { Badge } from "@/components/ui/Badge";
import { Button, IconButton } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import { DeltaChip } from "@/components/ui/DeltaChip";
import { Dialog, Drawer } from "@/components/ui/Dialog";
import { Dropdown } from "@/components/ui/Dropdown";
import {
  Checkbox,
  Input,
  Switch,
  Textarea,
} from "@/components/ui/FormControls";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import {
  EmptyState,
  FilterBar,
  Skeleton,
  Toolbar,
} from "@/components/ui/Feedback";
import { PageShell } from "@/components/ui/PageShell";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { StatCard } from "@/components/ui/StatCard";
import { StatusPill } from "@/components/ui/StatusPill";
import { Tabs } from "@/components/ui/Tabs";
import { Tooltip } from "@/components/ui/Tooltip";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Progress } from "@/components/ui/progress";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { KpiMetric } from "@/lib/dashboard/stats-types";

interface SampleRow {
  id: string;
  name: string;
  status: string;
}

const sampleMetric: KpiMetric = {
  value: 128,
  previousValue: 123,
  deltaPercent: 4,
  direction: "up",
  sparkline: [9, 12, 10, 15, 13, 17, 20],
};

export function StyleGuideClient() {
  const t = useTranslations("styleguide");
  const [activeTab, setActiveTab] = useState("details");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [dropdownSelection, setDropdownSelection] = useState("");
  const [searchValue, setSearchValue] = useState("");
  const [compositionSearch, setCompositionSearch] = useState("");
  const [segment, setSegment] = useState("week");

  const rows: SampleRow[] = [
    { id: "sample-visitor", name: t("tableVisitor"), status: t("tableCheckedIn") },
  ];
  const visibleRows = rows.filter((row) =>
    row.name.toLocaleLowerCase().includes(searchValue.toLocaleLowerCase())
  );
  const columns: DataTableColumn<SampleRow>[] = [
    { key: "name", label: t("tableName"), render: (row) => row.name },
    {
      key: "status",
      label: t("tableStatus"),
      render: (row) => <StatusPill tone="success">{row.status}</StatusPill>,
    },
  ];
  const dashboardRows: SampleRow[] = [
    { id: "visitor-1", name: t("tableVisitor"), status: t("tableCheckedIn") },
    { id: "visitor-2", name: t("tableVisitorTwo"), status: t("tableCheckedIn") },
    { id: "visitor-3", name: t("tableVisitorThree"), status: t("tableCheckedIn") },
  ];
  const visibleDashboardRows = dashboardRows.filter((row) =>
    row.name.toLocaleLowerCase().includes(compositionSearch.toLocaleLowerCase())
  );
  const dashboardMetrics = [
    {
      title: t("statVisitors"),
      metric: sampleMetric,
      icon: Users,
      trendLabel: t("statTrend"),
    },
    {
      title: t("statHosts"),
      metric: { ...sampleMetric, value: 18, previousValue: 17 },
      icon: ShieldCheck,
      trendLabel: t("hostsTrend"),
    },
    {
      title: t("statCheckinRate"),
      metric: { ...sampleMetric, value: 96, previousValue: 94 },
      icon: Activity,
      trendLabel: t("checkinTrend"),
    },
  ] as const;
  const swatches = [
    { label: t("swatchPage"), color: "var(--color-background)" },
    { label: t("swatchSurface"), color: "var(--color-surface)" },
    {
      label: t("swatchHairline"),
      color: "var(--color-hairline) / var(--opacity-hairline)",
    },
    { label: t("swatchControlBorder"), color: "var(--color-control-border)" },
    { label: t("swatchFocus"), color: "var(--color-focus-ring)" },
    { label: t("swatchPrimary"), color: "var(--color-brand)" },
    { label: t("swatchDecorative"), color: "var(--color-brand-decor-start)" },
    { label: t("swatchSuccess"), color: "var(--color-success-fg)" },
    { label: t("swatchWarning"), color: "var(--color-warning-fg)" },
    { label: t("swatchDanger"), color: "var(--color-danger-fg)" },
    { label: t("chartIndigo"), color: "var(--chart-indigo)" },
    { label: t("chartViolet"), color: "var(--chart-violet)" },
    { label: t("chartCyan"), color: "var(--chart-cyan)" },
    { label: t("chartEmerald"), color: "var(--chart-emerald)" },
    { label: t("chartAmber"), color: "var(--chart-amber)" },
    { label: t("chartRose"), color: "var(--chart-rose)" },
  ];
  const cardVariants = [
    { variant: "surface", label: t("surface") },
    { variant: "bordered", label: t("bordered") },
    { variant: "interactive", label: t("interactive") },
    { variant: "elevated", label: t("elevated") },
  ] as const;

  return (
    <main className="min-h-screen bg-transparent px-4 py-6 text-text sm:px-6 sm:py-8">
      <div className="mx-auto max-w-7xl">
        <PageShell
          title={t("title")}
          description={t("description")}
          actions={
            <Button
              variant="secondary"
              onClick={() => toast.success(t("toastSuccess"))}
            >
              {t("showToast")}
            </Button>
          }
          className="space-y-8"
        >
          <section aria-labelledby="styleguide-colors">
            <h2 id="styleguide-colors" className="mb-3 text-section-title font-semibold">
              {t("colors")}
            </h2>
            <Card variant="surface" className="space-y-5 p-4 sm:p-5">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
                {swatches.map(({ label, color }) => (
                  <div key={label} className="space-y-2">
                    <div
                      aria-label={label}
                      className="h-12 rounded-control border border-hairline shadow-sm"
                      style={{ backgroundColor: `rgb(${color})` }}
                    />
                    <p className="text-xs text-text-muted">{label}</p>
                  </div>
                ))}
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="space-y-2">
                  <div
                    aria-hidden="true"
                    className="h-12 rounded-card bg-brand-decorative-gradient shadow-glow"
                  />
                  <p className="text-xs text-text-muted">{t("glowDecorative")}</p>
                </div>
                <div className="space-y-2">
                  <div
                    aria-hidden="true"
                    className="h-12 rounded-card bg-brand-decorative-gradient shadow-brand-glow"
                  />
                  <p className="text-xs text-text-muted">{t("glowBrand")}</p>
                </div>
                <div className="space-y-2">
                  <div
                    aria-hidden="true"
                    className="h-12 rounded-card border border-hairline bg-surface shadow-focus-glow"
                  />
                  <p className="text-xs text-text-muted">{t("glowFocus")}</p>
                </div>
              </div>
            </Card>
          </section>

          <section aria-labelledby="styleguide-type-scale">
            <h2 id="styleguide-type-scale" className="mb-3 text-section-title font-semibold">
              {t("typeScale")}
            </h2>
            <Card variant="bordered" className="grid gap-4 p-4">
              <p className="text-page-title font-semibold">{t("typePageTitle")}</p>
              <p className="text-section-title font-semibold">{t("typeSectionTitle")}</p>
              <p className="text-body">{t("typeBody")}</p>
              <p className="text-caption text-text-muted">{t("typeCaption")}</p>
              <p className="text-overline text-text-muted">{t("typeOverline")}</p>
              <p className="text-kpi tabular-nums">{t("typeKpi")}</p>
            </Card>
          </section>

          <section aria-labelledby="styleguide-buttons">
            <h2 id="styleguide-buttons" className="mb-3 text-base font-semibold">
              {t("buttons")}
            </h2>
            <Card variant="bordered" className="flex flex-wrap items-center gap-3 p-4">
              <Button>{t("primary")}</Button>
              <Button variant="secondary">{t("secondary")}</Button>
              <Button variant="ghost">{t("ghost")}</Button>
              <Button variant="danger">{t("danger")}</Button>
              <Button size="sm">{t("small")}</Button>
              <Button size="md">{t("medium")}</Button>
              <Button size="lg">{t("large")}</Button>
              <Button size="touch">{t("touch")}</Button>
              <Button loading>{t("loading")}</Button>
              <Button disabled>{t("disabled")}</Button>
              <div className="flex items-center gap-2">
                <span className="text-sm text-text-muted">{t("iconButton")}</span>
                <IconButton
                  label={t("iconButtonLabel")}
                  variant="secondary"
                  size="touch"
                >
                  <Search aria-hidden="true" className="h-5 w-5" />
                </IconButton>
              </div>
            </Card>
          </section>

          <section aria-labelledby="styleguide-cards">
            <h2 id="styleguide-cards" className="mb-3 text-base font-semibold">
              {t("cards")}
            </h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {cardVariants.map(({ variant, label }) => (
                <Card
                  key={variant}
                  variant={variant}
                  className="p-4"
                >
                  <h3 className="font-semibold">{label}</h3>
                  <p className="mt-1 text-sm leading-6 text-text-muted">
                    {t("description")}
                  </p>
                </Card>
              ))}
            </div>
          </section>

          <section aria-labelledby="styleguide-stat-card">
            <h2 id="styleguide-stat-card" className="mb-3 text-base font-semibold">
              {t("statCard")}
            </h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <StatCard
                title={t("statVisitors")}
                metric={sampleMetric}
                href="#styleguide-stat-card"
                icon={UserRound}
                loading={false}
                loadingLabel={t("metricLoading")}
                noMetricLabel={t("noMetric")}
                trendLabel={t("statTrend")}
                trendDescription={t("trendDescription")}
              />
              <StatCard
                title={t("statVisitors")}
                href="#styleguide-stat-card"
                icon={UserRound}
                loading={false}
                loadingLabel={t("metricLoading")}
                noMetricLabel={t("noMetric")}
                trendDescription={t("trendDescription")}
              />
              <StatCard
                title={t("statVisitors")}
                metric={sampleMetric}
                href="#styleguide-stat-card"
                icon={UserRound}
                loading
                loadingLabel={t("metricLoading")}
                noMetricLabel={t("noMetric")}
                trendDescription={t("trendDescription")}
              />
            </div>
          </section>

          <section aria-labelledby="styleguide-form-controls">
            <h2 id="styleguide-form-controls" className="mb-3 text-base font-semibold">
              {t("formControls")}
            </h2>
            <Card variant="bordered" className="grid gap-5 p-4 sm:grid-cols-2">
              <Input
                type="email"
                label={t("emailLabel")}
                hint={t("emailHint")}
                defaultValue="reception@example.com"
                required
              />
              <Input
                type="email"
                label={t("emailLabel")}
                error={t("emailError")}
                defaultValue="invalid"
                required
              />
              <div className="space-y-1.5"><Label htmlFor="styleguide-select">{t("selectLabel")}</Label><Select defaultValue="guest"><SelectTrigger id="styleguide-select"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="guest">{t("selectOption")}</SelectItem></SelectContent></Select></div>
              <div className="space-y-1.5"><Label htmlFor="styleguide-select-error">{t("selectLabel")}</Label><Select defaultValue="guest"><SelectTrigger id="styleguide-select-error" aria-invalid="true" aria-describedby="styleguide-select-error-message"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="guest">{t("selectOption")}</SelectItem></SelectContent></Select><p id="styleguide-select-error-message" className="text-xs text-destructive">{t("emailError")}</p></div>
              <div className="space-y-1.5"><Label htmlFor="styleguide-select-disabled">{t("disabledField")}</Label><Select defaultValue="guest" disabled><SelectTrigger id="styleguide-select-disabled"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="guest">{t("selectOption")}</SelectItem></SelectContent></Select></div>
              <Textarea
                label={t("textareaLabel")}
                hint={t("emailHint")}
                defaultValue={t("dialogBody")}
              />
              <Textarea
                label={t("textareaLabel")}
                error={t("emailError")}
                defaultValue={t("dialogBody")}
              />
              <Input
                label={t("disabledField")}
                disabled
                defaultValue={t("disabled")}
              />
              <Textarea
                label={t("disabledField")}
                disabled
                defaultValue={t("disabled")}
              />
              <Checkbox label={t("checkboxLabel")} defaultChecked />
              <Checkbox label={t("disabledCheckbox")} disabled />
              <Switch label={t("switchLabel")} defaultChecked />
              <Switch label={t("disabledSwitch")} disabled />
            </Card>
          </section>

          <section aria-labelledby="styleguide-badges">
            <h2 id="styleguide-badges" className="mb-3 text-base font-semibold">
              {t("badges")}
            </h2>
            <Card variant="bordered" className="flex flex-wrap items-center gap-2 p-4">
              <Badge>{t("neutral")}</Badge>
              <Badge tone="success">{t("success")}</Badge>
              <Badge tone="warning">{t("warning")}</Badge>
              <Badge tone="danger">{t("dangerStatus")}</Badge>
              <Badge tone="info">{t("info")}</Badge>
              <StatusPill tone="success">{t("success")}</StatusPill>
              <StatusPill tone="warning">{t("warning")}</StatusPill>
              <StatusPill tone="danger">{t("dangerStatus")}</StatusPill>
              <StatusPill tone="info">{t("info")}</StatusPill>
              <DeltaChip
                value="4%"
                direction="up"
                description={t("statTrend")}
              />
              <DeltaChip
                value="2%"
                direction="down"
                description={t("deltaDown")}
              />
              <DeltaChip
                value="0%"
                direction="flat"
                description={t("deltaFlat")}
              />
            </Card>
          </section>

          <section aria-labelledby="styleguide-avatars">
            <h2 id="styleguide-avatars" className="mb-3 text-section-title font-semibold">
              {t("avatars")}
            </h2>
            <Card variant="bordered" className="flex flex-wrap items-center gap-4 p-4">
              <UserAvatar name={t("avatarName")} size="sm" />
              <UserAvatar name={t("avatarName")} size="md" />
              <UserAvatar name={t("avatarName")} size="lg" />
              <span className="text-sm text-text-muted">{t("avatarCaption")}</span>
            </Card>
          </section>

          <section aria-labelledby="styleguide-tabs">
            <h2 id="styleguide-tabs" className="mb-3 text-base font-semibold">
              {t("tabs")}
            </h2>
            <Card variant="bordered" className="p-4">
              <Tabs
                label={t("tabs")}
                value={activeTab}
                onValueChange={setActiveTab}
                tabs={[
                  {
                    id: "details",
                    label: t("details"),
                    content: <p>{t("detailsContent")}</p>,
                  },
                  {
                    id: "activity",
                    label: t("activity"),
                    content: <p>{t("activityContent")}</p>,
                  },
                  {
                    id: "disabled",
                    label: t("disabled"),
                    content: <p>{t("disabled")}</p>,
                    disabled: true,
                  },
                ]}
              />
            </Card>
          </section>

          <section aria-labelledby="styleguide-segmented">
            <h2 id="styleguide-segmented" className="mb-3 text-section-title font-semibold">
              {t("segmentedControl")}
            </h2>
            <Card variant="bordered" className="flex flex-wrap items-center gap-4 p-4">
              <SegmentedControl
                label={t("segmentLabel")}
                value={segment}
                onValueChange={setSegment}
                options={[
                  { value: "week", label: t("segmentWeek") },
                  { value: "month", label: t("segmentMonth") },
                  { value: "year", label: t("segmentYear") },
                  { value: "disabled", label: t("disabled"), disabled: true },
                ]}
              />
            </Card>
          </section>

          <section aria-labelledby="styleguide-overlays">
            <h2 id="styleguide-overlays" className="mb-3 text-base font-semibold">
              {t("dialogTitle")}
            </h2>
            <Card variant="bordered" className="flex flex-wrap gap-3 p-4">
              <Button onClick={() => setDialogOpen(true)}>
                {t("openDialog")}
              </Button>
              <Button variant="secondary" onClick={() => setDrawerOpen(true)}>
                {t("openDrawer")}
              </Button>
              <Dialog
                open={dialogOpen}
                onClose={() => setDialogOpen(false)}
                title={t("dialogTitle")}
                description={t("dialogDescription")}
                closeLabel={t("close")}
              >
                <p className="leading-6 text-text">{t("dialogBody")}</p>
              </Dialog>
              <Drawer
                open={drawerOpen}
                onClose={() => setDrawerOpen(false)}
                title={t("drawerTitle")}
                description={t("drawerDescription")}
                closeLabel={t("close")}
                side="right"
              >
                <p className="leading-6 text-text">{t("drawerBody")}</p>
              </Drawer>
            </Card>
          </section>

          <section aria-labelledby="styleguide-dropdown">
            <h2 id="styleguide-dropdown" className="mb-3 text-base font-semibold">
              {t("dropdown")}
            </h2>
            <Card variant="bordered" className="flex flex-wrap items-center gap-3 p-4">
              <Dropdown
                label={t("dropdownLabel")}
                trigger={t("dropdownLabel")}
                items={[
                  {
                    id: "edit",
                    label: t("edit"),
                    onSelect: () => setDropdownSelection(t("edit")),
                  },
                  {
                    id: "archive",
                    label: t("archive"),
                    onSelect: () => setDropdownSelection(t("archive")),
                    danger: true,
                  },
                  {
                    id: "disabled",
                    label: t("disabled"),
                    onSelect: () => setDropdownSelection(t("disabled")),
                    disabled: true,
                  },
                ]}
              />
              <Dropdown
                label={t("primaryDropdown")}
                trigger={t("primaryDropdown")}
                variant="primary"
                items={[
                  {
                    id: "primary-option",
                    label: t("edit"),
                    onSelect: () => setDropdownSelection(t("edit")),
                  },
                ]}
              />
              <Dropdown
                label={t("ghostDropdown")}
                trigger={t("ghostDropdown")}
                variant="ghost"
                items={[
                  {
                    id: "ghost-option",
                    label: t("archive"),
                    onSelect: () => setDropdownSelection(t("archive")),
                  },
                ]}
              />
              {dropdownSelection && (
                <p role="status" className="text-sm text-text-muted">
                  {dropdownSelection}
                </p>
              )}
            </Card>
          </section>

          <section aria-labelledby="styleguide-tooltip">
            <h2 id="styleguide-tooltip" className="mb-3 text-base font-semibold">
              {t("tooltip")}
            </h2>
            <Card variant="bordered" className="p-4">
              <Tooltip content={t("tooltipContent")}>
                <Button variant="secondary">{t("tooltipTrigger")}</Button>
              </Tooltip>
            </Card>
          </section>

          <section aria-labelledby="styleguide-overlay-primitives">
            <h2 id="styleguide-overlay-primitives" className="mb-3 text-base font-semibold">
              {t("overlays")}
            </h2>
            <Card variant="bordered" className="grid gap-4 p-4 sm:grid-cols-3">
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="secondary">{t("openPopover")}</Button>
                </PopoverTrigger>
                <PopoverContent align="end" sideOffset={8}>
                  {t("popoverContent")}
                </PopoverContent>
              </Popover>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="secondary">{t("dropdownMenu")}</Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" sideOffset={8} className="w-48">
                  <DropdownMenuItem className="min-h-10">{t("details")}</DropdownMenuItem>
                  <DropdownMenuItem className="min-h-10">{t("activity")}</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
              <div className="space-y-2">
                <Progress value={75} aria-label={t("progress")} />
                <ScrollArea className="h-20 rounded-[10px] border border-divider p-2">
                  <p className="text-sm text-muted-foreground">{t("scrollAreaContent")}</p>
                </ScrollArea>
              </div>
            </Card>
          </section>

          <section aria-labelledby="styleguide-toasts">
            <h2 id="styleguide-toasts" className="mb-3 text-section-title font-semibold">
              {t("toasts")}
            </h2>
            <Card variant="bordered" className="flex flex-wrap gap-3 p-4">
              <Button onClick={() => toast.success(t("toastSuccess"))}>
                {t("toastSuccessAction")}
              </Button>
              <Button
                variant="danger"
                onClick={() => toast.error(t("toastError"))}
              >
                {t("toastErrorAction")}
              </Button>
              <Button
                variant="secondary"
                onClick={() => toast(t("toastNeutral"))}
              >
                {t("toastNeutralAction")}
              </Button>
            </Card>
          </section>

          <section aria-labelledby="styleguide-empty-state">
            <h2 id="styleguide-empty-state" className="mb-3 text-base font-semibold">
              {t("emptyState")}
            </h2>
            <Card variant="bordered">
              <EmptyState
                title={t("emptyTitle")}
                description={t("emptyDescription")}
                icon={<UserRound aria-hidden="true" className="h-8 w-8" />}
                actions={<Button>{t("emptyAction")}</Button>}
              />
            </Card>
          </section>

          <section aria-labelledby="styleguide-skeletons">
            <h2 id="styleguide-skeletons" className="mb-3 text-base font-semibold">
              {t("skeletons")}
            </h2>
            <Card variant="bordered" className="grid gap-3 p-4">
              <Skeleton label={t("loading")} className="h-5 w-1/3" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-24 w-full" />
            </Card>
          </section>

          <section aria-labelledby="styleguide-filter-bar">
            <h2 id="styleguide-filter-bar" className="mb-3 text-base font-semibold">
              {t("filters")}
            </h2>
            <FilterBar label={t("filters")}>
              <Input
                label={t("filterSearch")}
                type="search"
                value={searchValue}
                onChange={(event) => setSearchValue(event.target.value)}
              />
              <div className="space-y-2"><span className="text-sm font-medium">{t("selectLabel")}</span><Select defaultValue="guest"><SelectTrigger aria-label={t("selectLabel")}><SelectValue /></SelectTrigger><SelectContent><SelectItem value="guest">{t("selectOption")}</SelectItem></SelectContent></Select></div>
              <Button variant="secondary">{t("secondary")}</Button>
            </FilterBar>
            <div className="mt-3">
              <Toolbar label={t("toolbar")}>
                <Button variant="secondary">{t("secondary")}</Button>
                <Button>{t("primary")}</Button>
              </Toolbar>
            </div>
          </section>

          <section aria-labelledby="styleguide-table">
            <h2 id="styleguide-table" className="mb-3 text-base font-semibold">
              {t("table")}
            </h2>
            <DataTable
              rows={visibleRows}
              columns={columns}
              getRowKey={(row) => row.id}
              renderMobileCard={(row) => (
                <div className="flex items-center justify-between gap-3">
                  <span>{row.name}</span>
                  <StatusPill tone="success">{row.status}</StatusPill>
                </div>
              )}
              searchValue={searchValue}
              onSearchChange={setSearchValue}
              searchPlaceholder={t("filterSearch")}
              emptyTitle={t("emptyTitle")}
              emptyDescription={t("emptyDescription")}
            />
            <div className="grid gap-4 lg:grid-cols-3">
              <div className="min-w-0 space-y-2"><h3 className="text-sm font-semibold">{t("tableLoading")}</h3><DataTable rows={rows} columns={columns} getRowKey={(row) => row.id} renderMobileCard={(row) => <span>{row.name}</span>} searchValue="" onSearchChange={() => undefined} loading caption={t("tableCaption")}/></div>
              <div className="min-w-0 space-y-2"><h3 className="text-sm font-semibold">{t("tableError")}</h3><DataTable rows={rows} columns={columns} getRowKey={(row) => row.id} renderMobileCard={(row) => <span>{row.name}</span>} searchValue="" onSearchChange={() => undefined} error={t("tableErrorMessage")} onRetry={() => toast.info(t("tableRetry"))} caption={t("tableCaption")}/></div>
              <div className="min-w-0 space-y-2"><h3 className="text-sm font-semibold">{t("tableEmpty")}</h3><DataTable rows={[]} columns={columns} getRowKey={(row) => row.id} renderMobileCard={(row) => <span>{row.name}</span>} searchValue="" onSearchChange={() => undefined} emptyTitle={t("emptyTitle")} emptyDescription={t("emptyDescription")} caption={t("tableCaption")}/></div>
            </div>
          </section>

          <section
            id="styleguide-composition"
            aria-labelledby="styleguide-premium-composition"
            className="space-y-4"
          >
            <h2
              id="styleguide-premium-composition"
              className="text-section-title font-semibold"
            >
              {t("premiumComposition")}
            </h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {dashboardMetrics.map(({ title, metric, icon, trendLabel }) => (
                <StatCard
                  key={title}
                  title={title}
                  metric={metric}
                  href="#styleguide-composition"
                  icon={icon}
                  loading={false}
                  loadingLabel={t("metricLoading")}
                  noMetricLabel={t("noMetric")}
                  trendLabel={trendLabel}
                  trendDescription={t("trendDescription")}
                />
              ))}
            </div>

            <Card variant="elevated" className="p-4 sm:p-5">
              <div className="mb-4 flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-semibold text-text">{t("chartTitle")}</h3>
                  <p className="mt-1 text-sm text-text-muted">
                    {t("chartDescription")}
                  </p>
                </div>
                <Dropdown
                  label={t("chartActions")}
                  trigger={<MoreHorizontal aria-hidden="true" className="h-5 w-5" />}
                  variant="ghost"
                  items={[
                    {
                      id: "chart-export",
                      label: t("chartAction"),
                      onSelect: () => setDropdownSelection(t("chartAction")),
                    },
                  ]}
                />
              </div>
              <div className="overflow-hidden rounded-control">
                <svg
                  viewBox="0 0 720 220"
                  preserveAspectRatio="none"
                  className="h-48 w-full"
                  role="img"
                  aria-label={t("chartDescription")}
                >
                  <defs>
                    <linearGradient id="styleguide-area" x1="0" x2="0" y1="0" y2="1">
                      <stop
                        offset="0%"
                        stopColor="rgb(var(--chart-indigo))"
                        stopOpacity="0.35"
                      />
                      <stop
                        offset="100%"
                        stopColor="rgb(var(--chart-indigo))"
                        stopOpacity="0"
                      />
                    </linearGradient>
                  </defs>
                  {[48, 96, 144, 192].map((y) => (
                    <line
                      key={y}
                      x1="0"
                      x2="720"
                      y1={y}
                      y2={y}
                      stroke="rgb(var(--color-hairline) / 0.12)"
                      strokeDasharray="3 6"
                    />
                  ))}
                  <path
                    d="M0 166 C72 154 86 122 144 132 S222 161 288 112 S374 83 432 98 S512 65 576 76 S659 36 720 28 L720 220 L0 220 Z"
                    fill="url(#styleguide-area)"
                  />
                  <path
                    d="M0 166 C72 154 86 122 144 132 S222 161 288 112 S374 83 432 98 S512 65 576 76 S659 36 720 28"
                    fill="none"
                    stroke="rgb(var(--chart-indigo))"
                    strokeWidth="3"
                    strokeLinecap="round"
                  />
                </svg>
              </div>
              <div className="mt-3 flex justify-between text-xs text-text-muted">
                <span>{t("chartPeriodStart")}</span>
                <span>{t("chartPeriodMiddle")}</span>
                <span>{t("chartPeriodEnd")}</span>
              </div>
            </Card>

            <div className="grid gap-3 lg:grid-cols-3">
              <div className="space-y-3 lg:col-span-2">
                <div className="flex items-start justify-between gap-3 px-1">
                  <div>
                    <h3 className="font-semibold text-text">{t("tableTitle")}</h3>
                    <p className="mt-1 text-sm text-text-muted">
                      {t("tableDescription")}
                    </p>
                  </div>
                  <Dropdown
                    label={t("tableActions")}
                    trigger={<MoreHorizontal aria-hidden="true" className="h-5 w-5" />}
                    variant="ghost"
                    items={[
                      {
                        id: "table-export",
                        label: t("tableAction"),
                        onSelect: () => setDropdownSelection(t("tableAction")),
                      },
                    ]}
                  />
                </div>
                <DataTable
                  rows={visibleDashboardRows}
                  columns={columns}
                  getRowKey={(row) => row.id}
                  renderMobileCard={(row) => (
                    <div className="flex items-center justify-between gap-3">
                      <span>{row.name}</span>
                      <StatusPill tone="success">{row.status}</StatusPill>
                    </div>
                  )}
                  searchValue={compositionSearch}
                  onSearchChange={setCompositionSearch}
                  searchPlaceholder={t("filterSearch")}
                  emptyTitle={t("emptyTitle")}
                  emptyDescription={t("emptyDescription")}
                />
              </div>
              <Card variant="surface" className="flex items-center">
                <EmptyState
                  title={t("compositionEmptyTitle")}
                  description={t("compositionEmptyDescription")}
                  icon={<Activity aria-hidden="true" className="h-7 w-7" />}
                  actions={
                    <Button size="sm">
                      {t("compositionEmptyAction")}
                    </Button>
                  }
                />
              </Card>
            </div>
          </section>

          <section aria-labelledby="styleguide-locale-samples">
            <h2
              id="styleguide-locale-samples"
              className="mb-3 text-base font-semibold"
            >
              {t("localeSamples")}
            </h2>
            <Card variant="bordered" className="grid gap-4 p-4 sm:grid-cols-2">
              <p lang="gu" className="text-base leading-[1.6] text-text">
                {t("gujaratiSample")}
              </p>
              <p lang="hi" className="text-base leading-[1.6] text-text">
                {t("hindiSample")}
              </p>
            </Card>
          </section>
        </PageShell>
      </div>
    </main>
  );
}
