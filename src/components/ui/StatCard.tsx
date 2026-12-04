"use client";

import { useEffect } from "react";
import Link from "next/link";
import {
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
} from "framer-motion";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import type { KpiMetric } from "@/lib/dashboard/stats-types";
import { Card } from "@/components/ui/Card";
import { DeltaChip } from "@/components/ui/DeltaChip";
import { shouldRenderSparkline } from "@/lib/dashboard/metric-format";

export interface StatCardProps {
  title: string;
  metric?: KpiMetric;
  href: string;
  icon: LucideIcon;
  invertTrend?: boolean;
  loading: boolean;
  loadingLabel: string;
  noMetricLabel: string;
  trendLabel?: string;
  trendDescription: string;
  sparklineSlot?: ReactNode;
  tone?: "primary" | "success" | "warning" | "info" | "danger" | "neutral";
  neutralTrend?: boolean;
}

export function StatCard({
  title,
  metric,
  href,
  icon: Icon,
  invertTrend = false,
  loading,
  loadingLabel,
  noMetricLabel,
  trendLabel,
  trendDescription,
  sparklineSlot,
  tone = "neutral",
  neutralTrend = false,
}: StatCardProps) {
  const reduceMotion = useReducedMotion();
  const count = useMotionValue(0);
  const displayedCount = useTransform(count, (value) =>
    Math.round(value).toLocaleString()
  );
  const metricValue = metric?.value;

  useEffect(() => {
    if (metricValue === undefined) return;
    if (reduceMotion) {
      count.set(metricValue);
      return;
    }

    const controls = animate(count, metricValue, {
      duration: 0.65,
      ease: "easeOut",
    });
    return () => controls.stop();
  }, [count, metricValue, reduceMotion]);

  const sparkline = metric && shouldRenderSparkline(metric.sparkline)
    ? metric.sparkline
    : [];
  const min = sparkline.length > 0 ? Math.min(...sparkline) : 0;
  const max = sparkline.length > 0 ? Math.max(...sparkline) : 0;
  const points = sparkline
    .map((value, index) => {
      const x = (index / 6) * 100;
      const y = max === min ? 12 : 22 - ((value - min) / (max - min)) * 18;
      return `${x},${y}`;
    })
    .join(" ");

  const direction = metric?.direction ?? "flat";
  const toneClasses: Record<NonNullable<StatCardProps["tone"]>, string> = {
    primary: "bg-primary-soft text-primary",
    success: "bg-success-soft text-success",
    warning: "bg-warning-soft text-warning",
    info: "bg-info-soft text-info",
    danger: "bg-danger-soft text-destructive",
    neutral: "bg-muted text-foreground",
  };

  return (
    <motion.div
      className="h-full"
      initial={reduceMotion ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reduceMotion ? 0 : 0.2 }}
    >
      <Card
        variant="interactive"
        className="h-full min-h-[112px] p-3 sm:min-h-[120px] sm:p-4"
      >
        <Link
          href={href}
          className="group block rounded-control focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:shadow-focus-glow"
        >
          <div className="flex items-start justify-between gap-3">
            <span className="text-sm font-medium leading-5 text-foreground">
              {title}
            </span>
            <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] ${toneClasses[tone]}`}>
              <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
            </span>
          </div>
          <div className="mt-2 flex items-end justify-between gap-3">
            {loading ? (
              <div
                role="status"
                aria-label={loadingLabel}
                className="skeleton-shimmer h-8 w-24 rounded-control motion-safe:animate-shimmer"
              />
            ) : metric ? (
              <motion.span className="text-3xl font-semibold tabular-nums text-text">
                {displayedCount}
              </motion.span>
            ) : (
              <span className="text-sm font-medium text-text-muted">
                {noMetricLabel}
              </span>
            )}
            {sparklineSlot && !loading ? (
              sparklineSlot
            ) : sparkline.length === 7 && !loading ? (
              <svg
                viewBox="0 0 100 24"
                preserveAspectRatio="none"
                className="h-8 w-20 shrink-0 overflow-visible text-brand-fg"
                role="img"
                aria-label={trendDescription}
              >
                <polyline
                  points={points}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  vectorEffect="non-scaling-stroke"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            ) : null}
          </div>
          {!loading && metric && trendLabel && (
            <div className="mt-3">
              <DeltaChip
                value={trendLabel}
                direction={direction}
                invert={invertTrend}
                description={trendDescription}
                toneOverride={neutralTrend ? "neutral" : undefined}
              />
            </div>
          )}
        </Link>
      </Card>
    </motion.div>
  );
}
