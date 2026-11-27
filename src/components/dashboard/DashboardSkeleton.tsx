"use client";

import { useTranslations } from "next-intl";
import { useReducedMotion } from "framer-motion";

export function ChartSkeleton() {
  const t = useTranslations("dashboard");
  const reduceMotion = useReducedMotion();
  const pulseClass = reduceMotion ? "" : "animate-pulse";
  return (
    <div aria-label={t("loadingVisitorCharts")} aria-busy="true" className="space-y-5">
      <div className="grid gap-5 lg:grid-cols-[2fr_1fr]">
        <div className={`h-[340px] rounded-xl bg-slate-800/60 ${pulseClass}`} />
        <div className={`h-[340px] rounded-xl bg-slate-800/60 ${pulseClass}`} />
      </div>
      <div className="grid gap-5 md:grid-cols-3">
        {[...Array(3)].map((_, index) => (
          <div key={index} className={`h-[280px] rounded-xl bg-slate-800/60 ${pulseClass}`} />
        ))}
      </div>
    </div>
  );
}

export function AnalyticsSkeleton() {
  const t = useTranslations("dashboard");
  const reduceMotion = useReducedMotion();
  const pulseClass = reduceMotion ? "" : "animate-pulse";
  return (
    <div
      aria-label={t("loadingAnalytics")}
      aria-busy="true"
      className="grid gap-4 lg:grid-cols-[1.2fr_.8fr]"
    >
      <div className={`h-72 rounded-2xl border border-slate-800 bg-slate-900 ${pulseClass}`} />
      <div className={`h-72 rounded-2xl border border-slate-800 bg-slate-900 ${pulseClass}`} />
    </div>
  );
}

export function DashboardSkeleton({ userRole }: { userRole: string }) {
  const t = useTranslations("dashboard");
  const reduceMotion = useReducedMotion();
  const pulseClass = reduceMotion ? "" : "animate-pulse";
  const isGuard = userRole === "SECURITY_GUARD";
  const isReception = userRole === "RECEPTIONIST";
  const isEmployee = userRole === "EMPLOYEE";
  return (
    <div aria-label={t("loadingDashboard")} className="space-y-4" aria-busy="true">
      {isGuard ? (
        <>
          <div className="grid gap-4 lg:grid-cols-[.8fr_1.2fr]">
            <div className={`h-[300px] rounded-2xl border border-slate-800 bg-slate-900 ${pulseClass}`} />
            <div className={`h-[300px] rounded-2xl border border-slate-800 bg-slate-900 ${pulseClass}`} />
          </div>
          <div className={`h-56 rounded-2xl border border-slate-800 bg-slate-900 ${pulseClass}`} />
        </>
      ) : isReception ? (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            {[...Array(3)].map((_, index) => (
              <div
                key={index}
                className={`h-28 rounded-2xl border border-slate-800 bg-slate-900 ${pulseClass}`}
              />
            ))}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {[...Array(2)].map((_, index) => (
              <div
                key={index}
                className={`h-28 rounded-2xl border border-slate-800 bg-slate-900 ${pulseClass}`}
              />
            ))}
          </div>
        </>
      ) : isEmployee ? (
        <>
          <div className={`h-44 rounded-2xl border border-slate-800 bg-slate-900 ${pulseClass}`} />
          <div className="grid gap-4 lg:grid-cols-2">
            {[...Array(2)].map((_, index) => (
              <div
                key={index}
                className={`h-64 rounded-2xl border border-slate-800 bg-slate-900 ${pulseClass}`}
              />
            ))}
          </div>
          <div className={`h-28 rounded-2xl border border-slate-800 bg-slate-900 ${pulseClass}`} />
        </>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {[...Array(6)].map((_, index) => (
              <div
                key={index}
                className={`h-[148px] rounded-2xl border border-slate-800 bg-slate-900 ${pulseClass}`}
              />
            ))}
          </div>
          <div className={`h-72 rounded-2xl border border-slate-800 bg-slate-900 ${pulseClass}`} />
        </>
      )}
    </div>
  );
}
