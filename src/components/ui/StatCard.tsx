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
import {
  ArrowDownRight,
  ArrowUpRight,
  Minus,
  type LucideIcon,
} from "lucide-react";
import type { KpiMetric } from "@/lib/dashboard/stats-types";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";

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

  const sparkline = metric?.sparkline.length === 7 ? metric.sparkline : [];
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
  const isPositive = invertTrend ? direction === "down" : direction === "up";
  const trendTone =
    direction === "flat" ? "neutral" : isPositive ? "success" : "danger";
  const TrendIcon =
    direction === "up" ? ArrowUpRight : direction === "down" ? ArrowDownRight : Minus;

  return (
    <motion.div
      className="h-full"
      initial={reduceMotion ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reduceMotion ? 0 : 0.2 }}
    >
      <Card
        variant="interactive"
        className="h-full min-h-36 p-4"
      >
        <Link
          href={href}
          className="group block rounded-control focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
        >
          <div className="flex items-start justify-between gap-3">
            <span className="text-sm font-medium leading-6 text-text-muted">
              {title}
            </span>
            <Icon
              className="h-5 w-5 shrink-0 text-brand-fg"
              aria-hidden="true"
            />
          </div>
          <div className="mt-4 flex items-end justify-between gap-3">
            {loading ? (
              <div
                role="status"
                aria-label={loadingLabel}
                className="h-8 w-24 rounded-control bg-surface-secondary motion-safe:animate-pulse"
              />
            ) : metric ? (
              <motion.span className="text-2xl font-bold tabular-nums text-text">
                {displayedCount}
              </motion.span>
            ) : (
              <span className="text-sm font-medium text-text-muted">
                {noMetricLabel}
              </span>
            )}
            {sparkline.length === 7 && !loading && (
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
            )}
          </div>
          {!loading && metric && trendLabel && (
            <div className="mt-3">
              <Badge tone={trendTone}>
                <TrendIcon className="h-3 w-3" aria-hidden="true" />
                {trendLabel}
              </Badge>
            </div>
          )}
        </Link>
      </Card>
    </motion.div>
  );
}
