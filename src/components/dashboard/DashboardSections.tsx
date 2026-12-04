"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/Feedback";
import type { DashboardOverview } from "@/components/dashboard/dashboard-types";
import { getNavigationItemKey } from "@/components/layout/navigation";

export function DashboardFreshness({
  lastUpdatedAt,
  hasRefreshError,
  isPaused = false,
}: {
  lastUpdatedAt: Date | null;
  hasRefreshError: boolean;
  isPaused?: boolean;
}) {
  const t = useTranslations("dashboard");
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const interval = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, []);

  if (!lastUpdatedAt) return null;
  const ageInSeconds = Math.max(0, Math.floor((now - lastUpdatedAt.getTime()) / 1000));
  const label =
    hasRefreshError && ageInSeconds > 2 * 60
      ? t("reconnecting")
      : ageInSeconds < 5
        ? t("updatedJustNow")
        : ageInSeconds < 60
          ? t("updatedSecondsAgo", { seconds: ageInSeconds })
          : t("updatedMinutesAgo", { minutes: Math.floor(ageInSeconds / 60) });

  return (
    <div
      className={`inline-flex min-h-8 items-center gap-2 rounded-pill border border-border/60 px-3 py-1 text-xs font-medium tabular-nums ${
        isPaused
          ? "bg-muted text-muted-foreground"
          : hasRefreshError
          ? "bg-warning-subtle text-warning-fg"
          : "bg-success-subtle text-success-fg"
      }`}
      role="status"
      aria-live="polite"
    >
      <span
        aria-hidden="true"
        className={`h-1.5 w-1.5 rounded-pill ${
          isPaused
            ? "bg-muted-foreground"
            : hasRefreshError
            ? "bg-warning-fg"
            : "bg-success-fg motion-safe:animate-pulse"
        }`}
      />
      <span>{isPaused ? t("paused") : hasRefreshError ? t("reconnecting") : t("live")}</span>
      <span className="text-text-muted">{label}</span>
    </div>
  );
}

export function AttentionStrip({ items }: { items: DashboardOverview["attention"] }) {
  const t = useTranslations("dashboard");
  const attentionLabels: Record<string, string> = {
    approvals: t("attentionApprovals"),
    overstays: t("attentionOverstays"),
    documents: t("attentionDocuments"),
    notifications: t("attentionNotifications"),
    muster: t("attentionMuster"),
  };
  if (items.length === 0) return null;
  return (
    <section
      aria-label={t("attentionNeeded")}
      className="rounded-2xl border border-divider bg-card p-4 shadow-sm"
    >
      <h2 className="mb-2 flex items-center gap-2 text-sm font-bold text-warning-fg">
        <span aria-hidden="true" className="h-2 w-2 rounded-pill bg-warning-fg" />
        {t("attentionNeeded")}
      </h2>
      <div className="flex flex-wrap gap-2">
        {items.map((item) => (
          <Link
            key={item.key}
            href={item.href}
            className="inline-flex min-h-11 items-center gap-2 rounded-control bg-surface/75 px-3 text-xs font-semibold text-text motion-safe:transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
          >
            <Badge tone="warning" className="min-w-7 justify-center">
              {item.count}
            </Badge>
            {attentionLabels[item.key] || t("attentionGeneric")}
          </Link>
        ))}
      </div>
    </section>
  );
}

export function QuickActions({
  groupId,
  actions,
}: {
  groupId: string;
  actions: Array<{ id: string; label: string; href: string; icon: LucideIcon; primary?: boolean }>;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {actions.map((action) => {
        const Icon = action.icon;
        return (
          <Link
            key={getNavigationItemKey(groupId, action.id, action.href)}
            href={action.href}
            className={`inline-flex min-h-12 items-center gap-2 rounded-control px-4 text-sm font-bold motion-safe:transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background ${
              action.primary
                ? "bg-brand-gradient text-brand-on shadow-brand-glow-sm hover:shadow-brand-glow"
                : "bg-surface-secondary/70 text-text hover:bg-surface-hover"
            }`}
          >
            <Icon aria-hidden="true" className="h-5 w-5" />
            {action.label}
          </Link>
        );
      })}
    </div>
  );
}

export function SectionTitle({
  icon: Icon,
  title,
  href,
}: {
  icon: LucideIcon;
  title: string;
  href: string;
}) {
  const t = useTranslations("dashboard");
  return (
    <div className="flex items-center justify-between gap-2">
      <h2 className="flex items-center gap-2 text-sm font-bold text-text">
        <Icon aria-hidden="true" className="h-4 w-4 text-brand-fg" />
        {title}
      </h2>
      <Link
        href={href}
        className="inline-flex min-h-11 items-center rounded-control px-2 text-xs font-semibold text-brand-fg hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
      >
        {t("viewAll")} →
      </Link>
    </div>
  );
}

export function AlertPill({
  label,
  count,
  tone,
  href,
}: {
  label: string;
  count: number;
  tone: "danger" | "warning";
  href: string;
}) {
  const toneClasses =
    tone === "danger"
      ? "bg-danger-subtle text-danger-fg"
      : "bg-warning-subtle text-warning-fg";
  return (
    <Link
      href={href}
      className={`flex min-h-12 items-center justify-between gap-3 rounded-control px-4 text-sm font-bold motion-safe:transition-colors hover:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring ${toneClasses}`}
    >
      <span>{label}</span>
      <Badge tone={tone}>{count}</Badge>
    </Link>
  );
}

export function EmptyMessage({ text }: { text: string }) {
  return (
    <EmptyState
      title={text}
      description=" "
      className="py-5 [&_h2]:text-sm [&_h2]:font-normal"
    />
  );
}
