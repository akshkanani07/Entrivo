"use client";

import type { LucideIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import type { KpiMetric } from "@/lib/dashboard/stats-types";
import { StatCard } from "@/components/ui/StatCard";
import { formatMetricDelta } from "@/lib/dashboard/metric-format";

export interface KpiCardProps {
  title: string;
  metric?: KpiMetric;
  href: string;
  icon: LucideIcon;
  invertTrend?: boolean;
  loading: boolean;
  tone?: "primary" | "success" | "warning" | "info" | "danger" | "neutral";
  neutralTrend?: boolean;
}

export function KpiCard(props: KpiCardProps) {
  const t = useTranslations("dashboard");
  const delta = props.metric
    ? formatMetricDelta(props.metric.value, props.metric.previousValue)
    : null;
  let trendLabel: string | undefined;
  if (delta) {
    const absoluteChange = delta.absoluteChange ?? 0;
    const percentage = delta.percentage ?? 0;
    if (delta.label === "no-change") {
      trendLabel = t("noChange");
    } else if (delta.label === "no-prior-data") {
      trendLabel = t("absoluteChange", {
        change: `${absoluteChange > 0 ? "+" : ""}${absoluteChange}`,
      });
    } else if (delta.label === "absolute") {
      trendLabel = t("absoluteChange", {
        change: `${absoluteChange > 0 ? "+" : ""}${absoluteChange}`,
      });
    } else {
      trendLabel = t("deltaPreviousPeriod", {
        delta: `${percentage > 0 ? "+" : ""}${percentage}%`,
      });
    }
  }
  return (
    <StatCard
      {...props}
      loadingLabel={t("loadingTitle", { title: props.title })}
      noMetricLabel={t("noMetricData")}
      trendLabel={trendLabel}
      trendDescription={t("sevenDayTrend", { title: props.title })}
    />
  );
}
