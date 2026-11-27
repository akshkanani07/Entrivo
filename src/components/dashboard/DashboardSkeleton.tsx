"use client";

import { useTranslations } from "next-intl";
import { Skeleton } from "@/components/ui/Feedback";

function SkeletonBlock({ className }: { className: string }) {
  return <Skeleton className={className} />;
}

export function ChartSkeleton() {
  const t = useTranslations("dashboard");
  return (
    <div aria-label={t("loadingVisitorCharts")} role="status" aria-busy="true" className="space-y-5">
      <div className="grid gap-5 lg:grid-cols-[2fr_1fr]">
        <SkeletonBlock className="h-[340px]" />
        <SkeletonBlock className="h-[340px]" />
      </div>
      <div className="grid gap-5 md:grid-cols-3">
        {[...Array(3)].map((_, index) => (
          <SkeletonBlock key={index} className="h-[280px]" />
        ))}
      </div>
    </div>
  );
}

export function AnalyticsSkeleton() {
  const t = useTranslations("dashboard");
  return (
    <div
      aria-label={t("loadingAnalytics")}
      role="status"
      aria-busy="true"
      className="grid gap-4 lg:grid-cols-[1.2fr_.8fr]"
    >
      <SkeletonBlock className="h-72 rounded-card" />
      <SkeletonBlock className="h-72 rounded-card" />
    </div>
  );
}

export function DashboardSkeleton({ userRole }: { userRole: string }) {
  const t = useTranslations("dashboard");
  const isGuard = userRole === "SECURITY_GUARD";
  const isReception = userRole === "RECEPTIONIST";
  const isEmployee = userRole === "EMPLOYEE";
  return (
    <div aria-label={t("loadingDashboard")} role="status" className="space-y-4" aria-busy="true">
      {isGuard ? (
        <>
          <div className="grid gap-4 lg:grid-cols-[.8fr_1.2fr]">
            <SkeletonBlock className="h-[300px] rounded-card" />
            <SkeletonBlock className="h-[300px] rounded-card" />
          </div>
          <SkeletonBlock className="h-56 rounded-card" />
        </>
      ) : isReception ? (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            {[...Array(3)].map((_, index) => (
              <SkeletonBlock key={index} className="h-28 rounded-card" />
            ))}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {[...Array(2)].map((_, index) => (
              <SkeletonBlock key={index} className="h-28 rounded-card" />
            ))}
          </div>
        </>
      ) : isEmployee ? (
        <>
          <SkeletonBlock className="h-44 rounded-card" />
          <div className="grid gap-4 lg:grid-cols-2">
            {[...Array(2)].map((_, index) => (
              <SkeletonBlock key={index} className="h-64 rounded-card" />
            ))}
          </div>
          <SkeletonBlock className="h-28 rounded-card" />
        </>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {[...Array(6)].map((_, index) => (
              <SkeletonBlock key={index} className="h-[148px] rounded-card" />
            ))}
          </div>
          <SkeletonBlock className="h-72 rounded-card" />
        </>
      )}
    </div>
  );
}
