"use client";

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Award,
  BarChart2,
  Briefcase,
  Clock,
  PieChart as PieIcon,
  TrendingUp,
  Users,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { motion, useReducedMotion } from "framer-motion";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/Feedback";

export interface DashboardChartsProps {
  dailyVisitors: { date: string; fullDate: string; visitors: number; checkedIn: number }[];
  byDepartment: { name: string; value: number; color: string }[];
  visitorTypeMix: { name: string; value: number; color: string }[];
  purposeAnalysis: { name: string; value: number; color: string }[];
  hourlyFootfall: { time: string; count: number }[];
  topHosts: { name: string; office: string; visitorCount: number }[];
}

const palette = [
  "rgb(var(--color-brand))",
  "rgb(var(--color-info-fg))",
  "rgb(var(--color-success-fg))",
  "rgb(var(--color-warning-fg))",
  "rgb(var(--color-danger-fg))",
  "rgb(var(--color-accent-violet))",
];

const tooltipStyle = {
  backgroundColor: "rgb(var(--color-surface))",
  borderColor: "rgb(var(--color-border-strong))",
  borderRadius: "var(--radius-md)",
  color: "rgb(var(--color-text))",
  fontSize: 12,
};

const tickStyle = {
  fill: "rgb(var(--color-text-muted))",
  fontSize: 11,
};

function DataTable({
  caption,
  headers,
  rows,
}: {
  caption: string;
  headers: string[];
  rows: Array<Array<string | number>>;
}) {
  return (
    <table className="sr-only">
      <caption>{caption}</caption>
      <thead>
        <tr>{headers.map((header) => <th key={header} scope="col">{header}</th>)}</tr>
      </thead>
      <tbody>
        {rows.map((row, rowIndex) => (
          <tr key={rowIndex}>
            {row.map((cell, cellIndex) => <td key={cellIndex}>{cell}</td>)}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function DashboardCharts({
  dailyVisitors = [],
  byDepartment = [],
  visitorTypeMix = [],
  purposeAnalysis = [],
  hourlyFootfall = [],
  topHosts = [],
}: DashboardChartsProps) {
  const t = useTranslations("dashboard");
  const locale = useLocale();
  const numberFormat = new Intl.NumberFormat(locale);
  const reduceMotion = useReducedMotion();
  const totalVisitorsInPeriod = dailyVisitors.reduce((sum, day) => sum + day.visitors, 0);
  const totalCheckedInInPeriod = dailyVisitors.reduce((sum, day) => sum + day.checkedIn, 0);
  const totalDepartmentVisits = byDepartment.reduce((sum, department) => sum + department.value, 0);
  const totalVisitorTypes = visitorTypeMix.reduce((sum, visitorType) => sum + visitorType.value, 0);
  const totalPurposeVisits = purposeAnalysis.reduce((sum, purpose) => sum + purpose.value, 0);
  const totalHourlyFootfall = hourlyFootfall.reduce((sum, hour) => sum + hour.count, 0);
  const variants = {
    hidden: {},
    visible: { transition: { staggerChildren: reduceMotion ? 0 : 0.06 } },
  };
  const itemVariants = {
    hidden: { opacity: 0, y: reduceMotion ? 0 : 6 },
    visible: { opacity: 1, y: 0, transition: { duration: reduceMotion ? 0 : 0.18 } },
  };
  const departmentColors = byDepartment.map((_, index) => palette[index % palette.length]);
  const visitorTypeColors = visitorTypeMix.map((_, index) => palette[index % palette.length]);

  return (
    <motion.div
      className="space-y-5"
      variants={variants}
      initial={reduceMotion ? "visible" : "hidden"}
      animate="visible"
    >
      <motion.div variants={itemVariants} className="grid gap-4 lg:grid-cols-3">
        <Card variant="bordered" className="p-4 sm:col-span-2 sm:p-5">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="flex items-center gap-2 text-sm font-bold text-text">
                <TrendingUp aria-hidden="true" className="h-4 w-4 text-brand-fg" />
                {t("dailyVolumeTitle")}
              </h3>
              <p className="mt-1 text-xs text-text-muted">{t("dailyVolumeDescription")}</p>
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-2 text-xs">
              <div className="flex items-center gap-1.5">
                <span aria-hidden="true" className="h-2.5 w-2.5 rounded-sm bg-brand" />
                <span className="text-text">
                  {t("expectedVisitors")} ({numberFormat.format(totalVisitorsInPeriod)})
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <span aria-hidden="true" className="h-2.5 w-2.5 rounded-sm bg-info-fg" />
                <span className="text-text">
                  {t("checkedInVisitors")} ({numberFormat.format(totalCheckedInInPeriod)})
                </span>
              </div>
            </div>
          </div>
          <div
            className="h-64 w-full"
            role="img"
            aria-label={t("dailyVolumeAccessible", {
              expected: numberFormat.format(totalVisitorsInPeriod),
              checkedIn: numberFormat.format(totalCheckedInInPeriod),
            })}
          >
            {totalVisitorsInPeriod === 0 ? (
              <EmptyState
                title={t("noVisitorActivity")}
                description={t("noAnalyticsData")}
                icon={<BarChart2 aria-hidden="true" className="h-8 w-8" />}
                className="h-full gap-1 py-4 [&_h2]:text-sm [&_p]:text-xs"
              />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={dailyVisitors} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="daily-volume-visitors" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="rgb(var(--color-brand))" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="rgb(var(--color-brand))" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="daily-volume-checkins" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="rgb(var(--color-info-fg))" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="rgb(var(--color-info-fg))" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="rgb(var(--color-border))" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="date" tick={tickStyle} tickLine={false} axisLine={false} />
                  <YAxis tick={tickStyle} tickLine={false} axisLine={false} allowDecimals={false} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Area
                    type="monotone"
                    dataKey="visitors"
                    stroke="rgb(var(--color-brand))"
                    strokeWidth={2}
                    fill="url(#daily-volume-visitors)"
                    name={t("expectedVisitors")}
                    isAnimationActive={false}
                  />
                  <Area
                    type="monotone"
                    dataKey="checkedIn"
                    stroke="rgb(var(--color-info-fg))"
                    strokeWidth={2}
                    fill="url(#daily-volume-checkins)"
                    name={t("checkedInVisitors")}
                    isAnimationActive={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
          <DataTable
            caption={t("dailyVolumeTableCaption")}
            headers={[t("dailyDate"), t("expectedVisitorCount"), t("checkedInCount")]}
            rows={dailyVisitors.map((item) => [item.fullDate, item.visitors, item.checkedIn])}
          />
        </Card>

        <Card variant="bordered" className="p-4 sm:p-5">
          <div className="mb-3">
            <h3 className="flex items-center gap-2 text-sm font-bold text-text">
              <Briefcase aria-hidden="true" className="h-4 w-4 text-brand-fg" />
              {t("departmentTitle")}
            </h3>
            <p className="mt-1 text-xs text-text-muted">{t("departmentDescription")}</p>
          </div>
          <div
            className="relative flex h-44 items-center justify-center"
            role="img"
            aria-label={t("departmentChartAccessible", {
              count: numberFormat.format(totalDepartmentVisits),
              departments: numberFormat.format(byDepartment.length),
            })}
          >
            {totalDepartmentVisits === 0 ? (
              <EmptyState
                title={t("noAnalyticsData")}
                description={t("departmentDescription")}
                icon={<PieIcon aria-hidden="true" className="h-8 w-8" />}
                className="h-full gap-1 py-4 [&_h2]:text-sm [&_p]:text-xs"
              />
            ) : (
              <>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={byDepartment} innerRadius={48} outerRadius={70} paddingAngle={4} dataKey="value" isAnimationActive={false}>
                      {byDepartment.map((_, index) => (
                        <Cell key={`department-${index}`} fill={departmentColors[index]} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={tooltipStyle} />
                  </PieChart>
                </ResponsiveContainer>
                <div aria-hidden="true" className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-lg font-bold text-text">{numberFormat.format(totalDepartmentVisits)}</span>
                  <span className="text-[10px] uppercase tracking-wider text-text-muted">{t("visitCount")}</span>
                </div>
              </>
            )}
          </div>
          <DataTable
            caption={t("departmentTableCaption")}
            headers={[t("department"), t("visitCount")]}
            rows={byDepartment.map((item) => [item.name, item.value])}
          />
          <div className="mt-3 max-h-28 space-y-2 overflow-y-auto border-t border-border pt-3">
            {byDepartment.map((department, index) => (
              <div key={department.name} className="flex items-center justify-between gap-2 text-xs">
                <div className="flex min-w-0 items-center gap-2">
                  <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-sm" style={{ backgroundColor: departmentColors[index] }} />
                  <span className="truncate text-text">{department.name}</span>
                </div>
                <span className="shrink-0 font-semibold tabular-nums text-text-muted">{numberFormat.format(department.value)}</span>
              </div>
            ))}
          </div>
        </Card>
      </motion.div>

      <motion.div variants={itemVariants} className="grid gap-4 md:grid-cols-3">
        <Card variant="bordered" className="p-4 sm:p-5">
          <h3 className="flex items-center gap-2 text-sm font-bold text-text">
            <Users aria-hidden="true" className="h-4 w-4 text-success-fg" />
            {t("visitorTypesTitle")}
          </h3>
          <p className="mt-1 text-xs text-text-muted">{t("visitorTypesDescription")}</p>
          <div
            className="relative mt-3 flex h-40 items-center justify-center"
            role="img"
            aria-label={t("visitorTypesAccessible", {
              count: numberFormat.format(totalVisitorTypes),
              types: numberFormat.format(visitorTypeMix.length),
            })}
          >
            {totalVisitorTypes === 0 ? (
              <EmptyState
                title={t("noAnalyticsData")}
                description={t("visitorTypesDescription")}
                icon={<Users aria-hidden="true" className="h-7 w-7" />}
                className="h-full gap-1 py-3 [&_h2]:text-sm [&_p]:text-xs"
              />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={visitorTypeMix} innerRadius={42} outerRadius={65} paddingAngle={3} dataKey="value" isAnimationActive={false}>
                    {visitorTypeMix.map((_, index) => (
                      <Cell key={`visitor-type-${index}`} fill={visitorTypeColors[index]} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={tooltipStyle} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
          <DataTable
            caption={t("visitorTypesTableCaption")}
            headers={[t("visitorType"), t("visitorCount")]}
            rows={visitorTypeMix.map((item) => [item.name, item.value])}
          />
          <div className="mt-3 max-h-24 space-y-2 overflow-y-auto border-t border-border pt-3">
            {visitorTypeMix.map((visitorType, index) => (
              <div key={visitorType.name} className="flex items-center justify-between gap-2 text-xs">
                <div className="flex min-w-0 items-center gap-2">
                  <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-sm" style={{ backgroundColor: visitorTypeColors[index] }} />
                  <span className="truncate text-text">{visitorType.name}</span>
                </div>
                <span className="shrink-0 font-semibold tabular-nums text-text-muted">{numberFormat.format(visitorType.value)}</span>
              </div>
            ))}
          </div>
        </Card>

        <Card variant="bordered" className="p-4 sm:p-5">
          <h3 className="flex items-center gap-2 text-sm font-bold text-text">
            <BarChart2 aria-hidden="true" className="h-4 w-4 text-warning-fg" />
            {t("purposeTitle")}
          </h3>
          <p className="mt-1 text-xs text-text-muted">{t("purposeDescription")}</p>
          <div
            className="mt-3 h-40 w-full"
            role="img"
            aria-label={t("purposeChartAccessible", {
              count: numberFormat.format(totalPurposeVisits),
              purposes: numberFormat.format(purposeAnalysis.length),
            })}
          >
            {purposeAnalysis.length === 0 ? (
              <EmptyState
                title={t("noPurposeData")}
                description={t("purposeDescription")}
                icon={<BarChart2 aria-hidden="true" className="h-7 w-7" />}
                className="h-full gap-1 py-3 [&_h2]:text-sm [&_p]:text-xs"
              />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={purposeAnalysis} layout="vertical" margin={{ top: 5, right: 10, left: 10, bottom: 5 }}>
                  <CartesianGrid stroke="rgb(var(--color-border))" strokeDasharray="3 3" horizontal={false} />
                  <XAxis type="number" tick={tickStyle} tickLine={false} axisLine={false} allowDecimals={false} />
                  <YAxis type="category" dataKey="name" tick={tickStyle} tickLine={false} axisLine={false} width={80} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="value" fill="rgb(var(--color-warning-fg))" radius={[0, 4, 4, 0]} isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
          <DataTable
            caption={t("purposeTableCaption")}
            headers={[t("purpose"), t("visitCount")]}
            rows={purposeAnalysis.map((item) => [item.name, item.value])}
          />
          <p className="mt-3 border-t border-border pt-3 text-center text-xs text-text-muted">{t("topVisitPurposes")}</p>
        </Card>

        <Card variant="bordered" className="p-4 sm:p-5">
          <h3 className="flex items-center gap-2 text-sm font-bold text-text">
            <Clock aria-hidden="true" className="h-4 w-4 text-info-fg" />
            {t("hourlyFootfallTitle")}
          </h3>
          <p className="mt-1 text-xs text-text-muted">{t("hourlyFootfallDescription")}</p>
          <div
            className="mt-3 h-40 w-full"
            role="img"
            aria-label={t("hourlyFootfallAccessible", {
              count: numberFormat.format(totalHourlyFootfall),
              hours: numberFormat.format(hourlyFootfall.length),
            })}
          >
            {totalHourlyFootfall === 0 ? (
              <EmptyState
                title={t("noAnalyticsData")}
                description={t("hourlyFootfallDescription")}
                icon={<Clock aria-hidden="true" className="h-7 w-7" />}
                className="h-full gap-1 py-3 [&_h2]:text-sm [&_p]:text-xs"
              />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={hourlyFootfall} margin={{ top: 5, right: 5, left: -25, bottom: 0 }}>
                  <CartesianGrid stroke="rgb(var(--color-border))" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="time" tick={tickStyle} tickLine={false} axisLine={false} />
                  <YAxis tick={tickStyle} tickLine={false} axisLine={false} allowDecimals={false} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="count" fill="rgb(var(--color-info-fg))" radius={[4, 4, 0, 0]} isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
          <DataTable
            caption={t("hourlyTableCaption")}
            headers={[t("hour"), t("checkins")]}
            rows={hourlyFootfall.map((item) => [item.time, item.count])}
          />
          <p className="mt-3 border-t border-border pt-3 text-center text-xs text-text-muted">{t("staffingActivitySummary")}</p>
        </Card>
      </motion.div>

      <motion.div variants={itemVariants}>
        <Card variant="bordered" className="p-4 sm:p-5">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
            <div>
              <h3 className="flex items-center gap-2 text-sm font-bold text-text">
                <Award aria-hidden="true" className="h-4 w-4 text-warning-fg" />
                {t("topHostsTitle")}
              </h3>
              <p className="mt-1 text-xs text-text-muted">{t("topHostsDescription")}</p>
            </div>
            <span className="text-xs text-text-muted">{t("liveTelemetry")}</span>
          </div>
          {topHosts.length === 0 ? (
            <EmptyState
              title={t("noAnalyticsData")}
              description={t("topHostsDescription")}
              icon={<Award aria-hidden="true" className="h-8 w-8" />}
              className="py-5 [&_h2]:text-sm [&_p]:text-xs"
            />
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {topHosts.map((host, index) => (
                <div key={`${host.name}-${index}`} className="flex min-w-0 items-center justify-between gap-2 rounded-xl border border-surface-border bg-surface-secondary p-3">
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-control border border-brand-fg/50 bg-brand/10 text-xs font-bold text-brand-fg">
                      {index + 1}
                    </span>
                    <div className="min-w-0">
                      <span className="block truncate text-xs font-bold text-text">{host.name}</span>
                      <span className="block truncate text-[10px] text-text-muted">{host.office}</span>
                    </div>
                  </div>
                  <span className="shrink-0 text-right text-xs font-semibold tabular-nums text-brand-fg">
                    {t("visitsCount", { count: host.visitorCount })}
                  </span>
                </div>
              ))}
            </div>
          )}
        </Card>
      </motion.div>
    </motion.div>
  );
}
