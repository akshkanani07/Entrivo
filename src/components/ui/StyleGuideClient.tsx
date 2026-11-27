"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Search, UserRound } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button, IconButton } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import { Dialog, Drawer } from "@/components/ui/Dialog";
import { Dropdown } from "@/components/ui/Dropdown";
import {
  Checkbox,
  Input,
  Select,
  Switch,
  Textarea,
} from "@/components/ui/FormControls";
import { EmptyState, FilterBar, Skeleton } from "@/components/ui/Feedback";
import { PageShell } from "@/components/ui/PageShell";
import { StatCard } from "@/components/ui/StatCard";
import { StatusPill } from "@/components/ui/StatusPill";
import { Tabs } from "@/components/ui/Tabs";
import { Tooltip } from "@/components/ui/Tooltip";
import type { KpiMetric } from "@/lib/dashboard/stats-types";

type ThemeName = "dark" | "light";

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
  const commonT = useTranslations("common");
  const [theme, setTheme] = useState<ThemeName>("dark");
  const [activeTab, setActiveTab] = useState("details");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [dropdownSelection, setDropdownSelection] = useState("");
  const [searchValue, setSearchValue] = useState("");

  useEffect(() => {
    const activeTheme = document.documentElement.dataset.theme;
    if (activeTheme === "light" || activeTheme === "dark") {
      setTheme(activeTheme);
    }
  }, []);

  const applyTheme = (nextTheme: ThemeName) => {
    document.documentElement.dataset.theme = nextTheme;
    setTheme(nextTheme);
  };

  const rows: SampleRow[] = [
    { id: "sample-visitor", name: t("tableVisitor"), status: t("tableCheckedIn") },
  ];
  const columns: DataTableColumn<SampleRow>[] = [
    { key: "name", label: t("tableName"), render: (row) => row.name },
    {
      key: "status",
      label: t("tableStatus"),
      render: (row) => <StatusPill tone="success">{row.status}</StatusPill>,
    },
  ];
  const cardVariants = [
    { variant: "surface", label: t("surface") },
    { variant: "bordered", label: t("bordered") },
    { variant: "interactive", label: t("interactive") },
    { variant: "elevated", label: t("elevated") },
  ] as const;

  return (
    <main className="min-h-screen bg-background px-4 py-6 text-text sm:px-6 sm:py-8">
      <div className="mx-auto max-w-7xl">
        <PageShell
          title={t("title")}
          description={t("description")}
          className="space-y-8"
        >
          <section
            aria-labelledby="styleguide-theme-title"
            className="flex flex-col gap-3 rounded-xl border border-surface-border bg-surface p-4 sm:flex-row sm:items-center sm:justify-between"
          >
            <h2
              id="styleguide-theme-title"
              className="text-sm font-semibold text-text"
            >
              {t("themeLabel")}
            </h2>
            <div className="flex gap-2">
              <Button
                size="md"
                variant="secondary"
                aria-pressed={theme === "light"}
                onClick={() => applyTheme("light")}
              >
                {commonT("theme.light")}
              </Button>
              <Button
                size="md"
                variant="secondary"
                aria-pressed={theme === "dark"}
                onClick={() => applyTheme("dark")}
              >
                {commonT("theme.dark")}
              </Button>
            </div>
          </section>

          <section aria-labelledby="styleguide-buttons">
            <h2 id="styleguide-buttons" className="mb-3 text-lg font-semibold">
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
            <h2 id="styleguide-cards" className="mb-3 text-lg font-semibold">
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
            <h2 id="styleguide-stat-card" className="mb-3 text-lg font-semibold">
              {t("statCard")}
            </h2>
            <div className="grid gap-3 sm:grid-cols-2">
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
            <h2 id="styleguide-form-controls" className="mb-3 text-lg font-semibold">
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
              <Select label={t("selectLabel")} defaultValue="guest" required>
                <option value="guest">{t("selectOption")}</option>
              </Select>
              <Textarea
                label={t("textareaLabel")}
                hint={t("emailHint")}
                defaultValue={t("dialogBody")}
              />
              <Checkbox label={t("checkboxLabel")} defaultChecked />
              <Switch label={t("switchLabel")} defaultChecked />
            </Card>
          </section>

          <section aria-labelledby="styleguide-badges">
            <h2 id="styleguide-badges" className="mb-3 text-lg font-semibold">
              {t("badges")}
            </h2>
            <Card variant="bordered" className="flex flex-wrap items-center gap-2 p-4">
              <Badge>{t("neutral")}</Badge>
              <Badge tone="success">{t("success")}</Badge>
              <Badge tone="warning">{t("warning")}</Badge>
              <Badge tone="danger">{t("dangerStatus")}</Badge>
              <Badge tone="info">{t("info")}</Badge>
              <StatusPill tone="success">{t("success")}</StatusPill>
            </Card>
          </section>

          <section aria-labelledby="styleguide-tabs">
            <h2 id="styleguide-tabs" className="mb-3 text-lg font-semibold">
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
                ]}
              />
            </Card>
          </section>

          <section aria-labelledby="styleguide-overlays">
            <h2 id="styleguide-overlays" className="mb-3 text-lg font-semibold">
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
            <h2 id="styleguide-dropdown" className="mb-3 text-lg font-semibold">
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
            <h2 id="styleguide-tooltip" className="mb-3 text-lg font-semibold">
              {t("tooltip")}
            </h2>
            <Card variant="bordered" className="p-4">
              <Tooltip content={t("tooltipContent")}>
                <Button variant="secondary">{t("tooltipTrigger")}</Button>
              </Tooltip>
            </Card>
          </section>

          <section aria-labelledby="styleguide-empty-state">
            <h2 id="styleguide-empty-state" className="mb-3 text-lg font-semibold">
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
            <h2 id="styleguide-skeletons" className="mb-3 text-lg font-semibold">
              {t("skeletons")}
            </h2>
            <Card variant="bordered" className="grid gap-3 p-4">
              <Skeleton label={t("loading")} className="h-5 w-1/3" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-24 w-full" />
            </Card>
          </section>

          <section aria-labelledby="styleguide-filter-bar">
            <h2 id="styleguide-filter-bar" className="mb-3 text-lg font-semibold">
              {t("filters")}
            </h2>
            <FilterBar label={t("filters")}>
              <Input
                label={t("filterSearch")}
                type="search"
                value={searchValue}
                onChange={(event) => setSearchValue(event.target.value)}
              />
              <Select label={t("selectLabel")} defaultValue="guest">
                <option value="guest">{t("selectOption")}</option>
              </Select>
              <Button variant="secondary">{t("secondary")}</Button>
            </FilterBar>
          </section>

          <section aria-labelledby="styleguide-table">
            <h2 id="styleguide-table" className="mb-3 text-lg font-semibold">
              {t("table")}
            </h2>
            <DataTable
              rows={rows}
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
          </section>

          <section aria-labelledby="styleguide-locale-samples">
            <h2
              id="styleguide-locale-samples"
              className="mb-3 text-lg font-semibold"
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
