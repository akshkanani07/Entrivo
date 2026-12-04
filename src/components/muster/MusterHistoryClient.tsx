"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { z } from "zod";
import { ChevronLeft, ChevronRight, Clock3 } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/alert";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/Feedback";

const historyResponseSchema = z.object({
  success: z.literal(true),
  data: z.array(z.object({
    id: z.string(),
    type: z.enum(["REAL", "DRILL"]),
    kind: z.enum(["FIRE", "EARTHQUAKE", "SECURITY", "MEDICAL", "OTHER"]),
    status: z.enum(["ACTIVE", "ALL_CLEAR", "CLOSED"]),
    startedAt: z.string(),
    endedAt: z.string().nullable(),
    branch: z.object({ name: z.string() }).nullable(),
    office: z.object({ name: z.string() }).nullable(),
    floor: z.object({ name: z.string() }).nullable(),
    zone: z.object({ name: z.string() }).nullable(),
    _count: z.object({ entries: z.number() }),
    statusCounts: z.object({
      UNACCOUNTED: z.number(),
      SAFE: z.number(),
      MISSING: z.number(),
      HOSPITAL: z.number(),
    }),
  })),
  nextCursor: z.string().nullable(),
});

type HistoryEvent = z.infer<typeof historyResponseSchema>["data"][number];
type EventStatus = "ALL" | "ACTIVE" | "ALL_CLEAR" | "CLOSED";
type EventType = "ALL" | "REAL" | "DRILL";

function durationLabel(startedAt: string, endedAt: string | null, now: number) {
  const durationMs = Math.max(0, (endedAt ? new Date(endedAt).getTime() : now) - new Date(startedAt).getTime());
  const totalMinutes = Math.floor(durationMs / 60_000);
  return { hours: Math.floor(totalMinutes / 60), minutes: totalMinutes % 60 };
}

export function MusterHistoryClient() {
  const t = useTranslations("muster");
  const [events, setEvents] = useState<HistoryEvent[]>([]);
  const [status, setStatus] = useState<EventStatus>("ALL");
  const [type, setType] = useState<EventType>("ALL");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [clock, setClock] = useState(Date.now());

  const statusLabels = useMemo(() => ({
    ACTIVE: t("eventStatus.ACTIVE"),
    ALL_CLEAR: t("eventStatus.ALL_CLEAR"),
    CLOSED: t("eventStatus.CLOSED"),
  }), [t]);
  const kindLabels = useMemo(() => ({
    FIRE: t("kind.FIRE"),
    EARTHQUAKE: t("kind.EARTHQUAKE"),
    SECURITY: t("kind.SECURITY"),
    MEDICAL: t("kind.MEDICAL"),
    OTHER: t("kind.OTHER"),
  }), [t]);
  const typeLabels = useMemo(() => ({
    REAL: t("type.REAL"),
    DRILL: t("type.DRILL"),
  }), [t]);

  const loadPage = useCallback(async (cursor: string | null, append: boolean) => {
    setLoading(true);
    setError("");
    if (!append) setEvents([]);
    try {
      const query = new URLSearchParams({ limit: "30" });
      if (status !== "ALL") query.set("status", status);
      if (type !== "ALL") query.set("type", type);
      if (from) query.set("from", from);
      if (to) query.set("to", to);
      if (cursor) query.set("cursor", cursor);
      const response = await fetch(`/api/muster/events?${query.toString()}`, { cache: "no-store" });
      const body: unknown = await response.json();
      if (!response.ok) throw new Error(t("historyLoadFailed"));
      const result = historyResponseSchema.parse(body);
      setEvents((current) => append ? [...current, ...result.data] : result.data);
      setNextCursor(result.nextCursor);
    } catch {
      setError(t("historyLoadFailed"));
      if (!append) {
        setEvents([]);
        setNextCursor(null);
      }
    } finally {
      setLoading(false);
    }
  }, [from, status, t, to, type]);

  useEffect(() => {
    void loadPage(null, false);
  }, [loadPage]);

  useEffect(() => {
    const timer = window.setInterval(() => setClock(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <main className="space-y-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Link href="/muster" className="mb-3 inline-flex min-h-10 items-center gap-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground">
            <ChevronLeft className="h-4 w-4" /> {t("backToMuster")}
          </Link>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">{t("historyTitle")}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{t("historyDescription")}</p>
        </div>
      </header>

      <section aria-label={t("historyFiltersLabel")} className="grid gap-3 rounded-2xl border border-border bg-card p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-4">
        <label htmlFor="muster-history-status" className="space-y-1 text-xs font-semibold text-muted-foreground">
          {t("historyStatusFilter")}
          <Select value={status} onValueChange={(value) => setStatus(value as EventStatus)}>
            <SelectTrigger id="muster-history-status" className="h-10 rounded-xl bg-background text-foreground">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">{t("historyAllStatuses")}</SelectItem>
              <SelectItem value="ACTIVE">{statusLabels.ACTIVE}</SelectItem>
              <SelectItem value="ALL_CLEAR">{statusLabels.ALL_CLEAR}</SelectItem>
              <SelectItem value="CLOSED">{statusLabels.CLOSED}</SelectItem>
            </SelectContent>
          </Select>
        </label>
        <label htmlFor="muster-history-type" className="space-y-1 text-xs font-semibold text-muted-foreground">
          {t("historyTypeFilter")}
          <Select value={type} onValueChange={(value) => setType(value as EventType)}>
            <SelectTrigger id="muster-history-type" className="h-10 rounded-xl bg-background text-foreground">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">{t("historyAllTypes")}</SelectItem>
              <SelectItem value="REAL">{t("realEmergency")}</SelectItem>
              <SelectItem value="DRILL">{t("drill")}</SelectItem>
            </SelectContent>
          </Select>
        </label>
        <label htmlFor="muster-history-from" className="space-y-1 text-xs font-semibold text-muted-foreground">
          {t("historyFrom")}
          <Input id="muster-history-from" type="date" value={from} onChange={(event) => setFrom(event.target.value)} className="h-10 rounded-xl bg-background text-sm" />
        </label>
        <label htmlFor="muster-history-to" className="space-y-1 text-xs font-semibold text-muted-foreground">
          {t("historyTo")}
          <Input id="muster-history-to" type="date" value={to} onChange={(event) => setTo(event.target.value)} className="h-10 rounded-xl bg-background text-sm" />
        </label>
      </section>

      {from && to && from > to && (
        <p role="alert" className="rounded-xl border border-warning/30 bg-warning/10 px-4 py-3 text-sm text-warning">{t("historyInvalidDateRange")}</p>
      )}
      {error && (
        <Alert variant="destructive" className="flex flex-col gap-3 rounded-xl border-destructive/30 bg-destructive/10 sm:flex-row sm:items-center sm:justify-between">
          <p>{error}</p>
          <Button type="button" variant="secondary" onClick={() => void loadPage(null, false)}>{t("retry")}</Button>
        </Alert>
      )}

      <section className="space-y-3">
        {events.map((event) => {
          const scope = [event.branch?.name, event.office?.name, event.floor?.name, event.zone?.name].filter(Boolean).join(" / ");
          const duration = durationLabel(event.startedAt, event.endedAt, clock);
          return (
            <article key={event.id} className="rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-foreground">
                    <Badge tone={event.type === "DRILL" ? "warning" : "info"} className="rounded-full">
                      {typeLabels[event.type]}
                    </Badge>
                    {kindLabels[event.kind]}
                    <Badge tone={event.status === "ACTIVE" ? "danger" : "success"} className="rounded-full">{statusLabels[event.status]}</Badge>
                  </p>
                  <p className="mt-2 text-xs text-muted-foreground">{scope || t("organizationScope")}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {new Date(event.startedAt).toLocaleString()} · {event.endedAt ? new Date(event.endedAt).toLocaleString() : t("historyInProgress")}
                  </p>
                  <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                    <Clock3 className="h-3.5 w-3.5" /> {t("historyDuration", duration)} · {t("countTotal")}: {event._count.entries}
                  </p>
                  <p className="mt-2 text-xs text-muted-foreground">
                    {t("countUnaccounted")}: {event.statusCounts.UNACCOUNTED} · {t("countSafe")}: {event.statusCounts.SAFE} · {t("countMissing")}: {event.statusCounts.MISSING} · {t("countHospital")}: {event.statusCounts.HOSPITAL}
                  </p>
                </div>
                <Button asChild variant="outline" className="h-10 rounded-xl">
                  <Link href={`/muster/events/${encodeURIComponent(event.id)}`}>
                  {t("historyOpenReport")}
                  </Link>
                </Button>
              </div>
            </article>
          );
        })}
        {!loading && events.length === 0 && !error && (
          <div className="rounded-2xl border border-border bg-card">
            <p className="p-8 text-center text-sm text-muted-foreground">{t("historyEmpty")}</p>
          </div>
        )}
      </section>

      {loading && (
        <div className="space-y-3" aria-label={t("historyLoading")} role="status">
          <Skeleton className="h-28 rounded-2xl" />
          <Skeleton className="h-28 rounded-2xl" />
        </div>
      )}
      {!loading && nextCursor && (
        <Button type="button" variant="secondary" className="h-11 w-full rounded-xl" onClick={() => void loadPage(nextCursor, true)}>
          {t("historyLoadMore")} <ChevronRight className="h-4 w-4" />
        </Button>
      )}
    </main>
  );
}
