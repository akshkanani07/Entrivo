"use client";

import type { LucideIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import type { KpiMetric } from "@/lib/dashboard/stats-types";
import { StatCard } from "@/components/ui/StatCard";

export interface KpiCardProps {
  title: string;
  metric?: KpiMetric;
  href: string;
  icon: LucideIcon;
  invertTrend?: boolean;
  loading: boolean;
}

export function KpiCard(props: KpiCardProps) {
  const t = useTranslations("dashboard");
  return (
    <StatCard
      {...props}
      loadingLabel={t("loadingTitle", { title: props.title })}
      noMetricLabel={t("noMetricData")}
      trendLabel={
        props.metric
          ? t("deltaPreviousPeriod", {
              delta: `${Math.abs(props.metric.deltaPercent)}%`,
            })
          : undefined
      }
      trendDescription={t("sevenDayTrend", { title: props.title })}
    />
  );
}
