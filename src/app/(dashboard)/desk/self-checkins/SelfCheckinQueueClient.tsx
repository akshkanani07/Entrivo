"use client";

import { useCallback, useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { CheckCircle2, Clock3, RefreshCw, ShieldAlert, Users } from "lucide-react";
import { z } from "zod";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { EmptyState, Skeleton } from "@/components/ui/Feedback";
import { StatusPill } from "@/components/ui/StatusPill";

const pendingSessionSchema = z.object({
  id: z.string(),
  method: z.string(),
  startedAt: z.string(),
  expiresAt: z.string(),
  escalatedAt: z.string().nullable(),
  visitorName: z.string(),
  visitorCompany: z.string().nullable(),
  hostName: z.string(),
  officeName: z.string(),
});

const sessionsResponseSchema = z.object({
  success: z.boolean().optional(),
  error: z.string().optional(),
  data: z.array(pendingSessionSchema).optional(),
});

const decisionResponseSchema = z.object({
  success: z.boolean().optional(),
  error: z.string().optional(),
});

type PendingSession = z.infer<typeof pendingSessionSchema>;

export function SelfCheckinQueueClient() {
  const t = useTranslations("selfCheckinQueue");
  const locale = useLocale();
  const [sessions, setSessions] = useState<PendingSession[]>([]);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState("");
  const [isInitialLoading, setIsInitialLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const response = await fetch("/api/self-checkin/sessions", { cache: "no-store" });
      const parsed = sessionsResponseSchema.safeParse(await response.json());
      if (!response.ok || !parsed.success || !parsed.data.success || !parsed.data.data) {
        throw new Error(parsed.success ? parsed.data.error ?? t("loadFailedFallback") : t("loadFailedFallback"));
      }
      setSessions(parsed.data.data);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : t("loadFailedFallback"));
    } finally {
      setIsInitialLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => void refresh(), 6000);
    return () => window.clearInterval(timer);
  }, [refresh]);

  const decide = async (id: string, action: "APPROVE" | "REJECT") => {
    setBusyId(id);
    setError("");
    try {
      const response = await fetch(`/api/self-checkin/sessions/${encodeURIComponent(id)}/decision`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const result = await response.json();
      const parsed = decisionResponseSchema.safeParse(result);
      if (!response.ok || !parsed.success || !parsed.data.success) {
        throw new Error(parsed.success ? parsed.data.error ?? t("decisionFailedFallback") : t("decisionFailedFallback"));
      }
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("decisionFailedFallback"));
    } finally {
      setBusyId("");
    }
  };

  const escalatedCount = sessions.filter((session) => Boolean(session.escalatedAt)).length;
  const waitingCount = sessions.length;

  return (
    <main className="mx-auto w-full max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-primary">{t("eyebrow")}</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">{t("title")}</h1>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">{t("description")}</p>
        </div>
        <Button
          type="button"
          variant="outline"
          className="min-h-11 shrink-0"
          onClick={() => void refresh()}
          disabled={Boolean(busyId)}
        >
          <RefreshCw aria-hidden="true" className="h-4 w-4" />
          {t("refresh")}
        </Button>
      </header>
      <section aria-label={t("queueSummary")} className="grid gap-3 sm:grid-cols-2">
        <Card>
          <CardContent className="flex items-center gap-4 p-5">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Users aria-hidden="true" className="h-5 w-5" />
            </span>
            <div>
              <p className="text-sm text-muted-foreground">{t("waitingCount")}</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums text-foreground">{waitingCount}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-4 p-5">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-warning/10 text-warning">
              <ShieldAlert aria-hidden="true" className="h-5 w-5" />
            </span>
            <div>
              <p className="text-sm text-muted-foreground">{t("escalatedCount")}</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums text-foreground">{escalatedCount}</p>
            </div>
          </CardContent>
        </Card>
      </section>

      <section aria-labelledby="queue-title" className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2 id="queue-title" className="text-lg font-semibold text-foreground">{t("priorityWork")}</h2>
          {!isInitialLoading && (
            <StatusPill tone={waitingCount > 0 ? "warning" : "success"} dot>
              {waitingCount > 0 ? t("waitingStatus") : t("clearStatus")}
            </StatusPill>
          )}
        </div>
        {error && (
          <div role="alert" className="flex flex-col gap-3 rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive sm:flex-row sm:items-center sm:justify-between">
            <p>{error}</p>
            <Button type="button" variant="outline" className="min-h-11 shrink-0" onClick={() => void refresh()}>
              {t("retry")}
            </Button>
          </div>
        )}
        {isInitialLoading ? (
          <div className="grid gap-3" aria-label={t("loadingLabel")} aria-busy="true">
            {[0, 1, 2].map((item) => (
              <Card key={item}>
                <CardContent className="space-y-3 p-5">
                  <Skeleton className="h-5 w-48" />
                  <Skeleton className="h-4 w-64 max-w-full" />
                  <Skeleton className="h-4 w-40" />
                </CardContent>
              </Card>
            ))}
          </div>
        ) : sessions.length === 0 ? (
          <Card>
            <EmptyState
              icon={<CheckCircle2 aria-hidden="true" className="h-6 w-6" />}
              title={t("emptyTitle")}
              description={t("emptyDescription")}
            />
          </Card>
        ) : (
          <div className="grid gap-3">
            {sessions.map((session) => (
              <Card key={session.id} className="transition-colors hover:border-primary/40">
                <CardContent className="flex flex-col gap-4 p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between">
                  <div className="min-w-0 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-semibold text-foreground">{session.visitorName}</h3>
                      <StatusPill tone={session.escalatedAt ? "warning" : "neutral"}>
                        {session.escalatedAt ? t("escalated") : t("awaitingDecision")}
                      </StatusPill>
                    </div>
                    <p className="text-sm text-muted-foreground">
                      {session.visitorCompany || t("visitor")} <span aria-hidden="true">·</span> {session.officeName}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {t("hostAndMethod", {
                        host: session.hostName,
                        method: session.method === "WALKIN" ? t("walkIn") : t("preRegistered"),
                      })}
                    </p>
                    <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <Clock3 aria-hidden="true" className="h-3.5 w-3.5" />
                      {t("waitingSince", {
                        time: new Intl.DateTimeFormat(locale, { hour: "numeric", minute: "2-digit" }).format(new Date(session.startedAt)),
                      })}
                      {session.escalatedAt && <span>{t("escalatedToReception")}</span>}
                    </p>
                  </div>
                  <div className="flex w-full flex-col gap-2 sm:flex-row lg:w-auto">
                    <Button
                      type="button"
                      variant="outline"
                      className="min-h-11 flex-1 border-destructive/40 text-destructive hover:bg-destructive/10 sm:flex-none"
                      disabled={Boolean(busyId)}
                      onClick={() => void decide(session.id, "REJECT")}
                    >
                      {t("reject")}
                    </Button>
                    <Button
                      type="button"
                      className="min-h-11 flex-1 sm:flex-none"
                      disabled={Boolean(busyId)}
                      onClick={() => void decide(session.id, "APPROVE")}
                    >
                      <CheckCircle2 aria-hidden="true" className="h-4 w-4" />
                      {busyId === session.id ? t("processing") : t("approve")}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
