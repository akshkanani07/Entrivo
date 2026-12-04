"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { z } from "zod";
import { AlertTriangle, Check, ChevronLeft, Download, LoaderCircle, RefreshCw, Siren } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/alert";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/Dialog";
import { Skeleton } from "@/components/ui/Feedback";
import { Input } from "@/components/ui/input";
import {
  getMusterRollCallCounts,
  groupUnaccountedMusterEntries,
  type MusterStatus,
} from "@/services/muster/muster-core";
import { buildMusterReportTimeline } from "@/services/muster/muster-reporting";
import {
  getLatestMusterMarkByEntry,
  sanitizeMusterRosterSnapshot,
} from "@/services/muster/muster-offline";
import { musterOfflineStore } from "@/services/muster/muster-offline-store";
import { MusterOfflinePanel } from "./MusterOfflinePanel";
import { useMusterOfflineQueue } from "./useMusterOfflineQueue";

const musterEntrySchema = z.object({
  id: z.string(),
  subjectType: z.enum(["VISITOR", "CONTRACTOR"]),
  status: z.enum(["UNACCOUNTED", "SAFE", "MISSING", "HOSPITAL"]),
  snapshot: z.unknown().optional(),
  updatedAt: z.string().datetime(),
  accountedAt: z.string().nullable(),
  accountedById: z.string().nullable(),
  accountedBy: z.object({ id: z.string(), name: z.string() }).nullable(),
  musterPoint: z.object({ id: z.string(), name: z.string(), location: z.string() }).nullable(),
  note: z.string().nullable(),
  actions: z.array(z.object({
    id: z.string(),
    status: z.enum(["UNACCOUNTED", "SAFE", "MISSING", "HOSPITAL"]),
    accountedAt: z.string(),
    accountedBy: z.object({ id: z.string(), name: z.string() }).nullable(),
    musterPoint: z.object({ id: z.string(), name: z.string() }).nullable().optional(),
    note: z.string().nullable(),
  })),
});

const musterEventSchema = z.object({
  id: z.string(),
  type: z.enum(["REAL", "DRILL"]),
  status: z.enum(["ACTIVE", "ALL_CLEAR", "CLOSED"]),
  kind: z.enum(["FIRE", "EARTHQUAKE", "SECURITY", "MEDICAL", "OTHER"]),
  message: z.string(),
  startedAt: z.string(),
  endedAt: z.string().nullable(),
  branch: z.object({ id: z.string(), name: z.string() }).nullable(),
  office: z.object({ id: z.string(), name: z.string() }).nullable(),
  floor: z.object({ id: z.string(), name: z.string(), number: z.number().nullable() }).nullable(),
  zone: z.object({ id: z.string(), name: z.string() }).nullable(),
  entries: z.array(musterEntrySchema),
});

const eventResponseSchema = z.object({
  success: z.literal(true),
  data: musterEventSchema,
});
type MusterEntry = z.infer<typeof musterEntrySchema>;
type MusterEvent = z.infer<typeof musterEventSchema>;

const activeEventResponseSchema = z.object({
  success: z.literal(true),
  data: z.array(
    z.object({
      id: z.string(),
      type: z.enum(["REAL", "DRILL"]),
      kind: z.enum(["FIRE", "EARTHQUAKE", "SECURITY", "MEDICAL", "OTHER"]),
      startedAt: z.string(),
    })
  ),
});

interface Props {
  eventId: string;
  actorUserId: string;
  organizationId: string;
  canAccount: boolean;
  canDeclareAllClear: boolean;
  canExport: boolean;
}

function readSnapshot(entry: MusterEntry) {
  if (!entry.snapshot || typeof entry.snapshot !== "object" || Array.isArray(entry.snapshot)) return {};
  return entry.snapshot as Record<string, unknown>;
}

export function MusterRollCallClient({
  eventId,
  actorUserId,
  organizationId,
  canAccount,
  canDeclareAllClear,
  canExport,
}: Props) {
  const t = useTranslations("muster");
  const statusLabels = {
    UNACCOUNTED: t("status.UNACCOUNTED"),
    SAFE: t("status.SAFE"),
    MISSING: t("status.MISSING"),
    HOSPITAL: t("status.HOSPITAL"),
  };
  const kindLabels = {
    FIRE: t("kind.FIRE"),
    EARTHQUAKE: t("kind.EARTHQUAKE"),
    SECURITY: t("kind.SECURITY"),
    MEDICAL: t("kind.MEDICAL"),
    OTHER: t("kind.OTHER"),
  };
  const eventStatusLabels = {
    ACTIVE: t("eventStatus.ACTIVE"),
    ALL_CLEAR: t("eventStatus.ALL_CLEAR"),
    CLOSED: t("eventStatus.CLOSED"),
  };
  const [event, setEvent] = useState<MusterEvent | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [savingEntryId, setSavingEntryId] = useState<string | null>(null);
  const [entryError, setEntryError] = useState("");
  const [allClearStep, setAllClearStep] = useState<"closed" | "review" | "confirm">("closed");
  const [allClearText, setAllClearText] = useState("");
  const [allClearSaving, setAllClearSaving] = useState(false);
  const [allClearError, setAllClearError] = useState("");
  const savingRef = useRef(false);
  const offline = useMusterOfflineQueue({ eventId, actorUserId, organizationId });
  const { noteNetworkFailure, noteNetworkSuccess, finishEvent } = offline;

  const loadEvent = useCallback(async () => {
    try {
      let response: Response;
      try {
        response = await fetch(`/api/muster/events/${encodeURIComponent(eventId)}`, {
          cache: "no-store",
        });
      } catch (error) {
        noteNetworkFailure();
        throw error;
      }
      const body: unknown = await response.json();
      if (!response.ok) throw new Error(t("loadFailed"));
      noteNetworkSuccess();
      const loaded = eventResponseSchema.parse(body).data;
      setEvent(loaded);
      setLoadError("");
      try {
        if (loaded.status === "ACTIVE") {
          await musterOfflineStore.putSnapshot(
            sanitizeMusterRosterSnapshot(eventId, Date.now(), loaded.entries)
          );
        } else {
          await musterOfflineStore.clearSnapshot(eventId);
        }
      } catch {
        setEntryError(t("offlineStorageFailed"));
      }
    } catch {
      setLoadError(t("loadFailed"));
    } finally {
      setLoading(false);
    }
  }, [eventId, noteNetworkFailure, noteNetworkSuccess, t]);

  useEffect(() => {
    void loadEvent();
    const poll = () => {
      if (!document.hidden && !savingRef.current) void loadEvent();
    };
    const timer = window.setInterval(poll, 10_000);
    document.addEventListener("visibilitychange", poll);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", poll);
    };
  }, [loadEvent]);

  useEffect(() => {
    window.addEventListener("muster-offline-roster-changed", loadEvent);
    return () => window.removeEventListener("muster-offline-roster-changed", loadEvent);
  }, [loadEvent]);

  const eventStatus = event?.status;
  useEffect(() => {
    if (eventStatus && eventStatus !== "ACTIVE") {
      void finishEvent().catch(() => setEntryError(t("offlineStorageFailed")));
    }
  }, [eventStatus, finishEvent, t]);

  const latestLocalMarks = useMemo(
    () => getLatestMusterMarkByEntry(
      offline.eventItems,
      eventId,
      actorUserId,
      organizationId,
    ),
    [actorUserId, eventId, offline.eventItems, organizationId]
  );
  const visibleEntries = useMemo(
    () => (event?.entries ?? []).map((entry) => {
      const localMark = latestLocalMarks.get(entry.id);
      return localMark
        ? {
            ...entry,
            status: localMark.status,
            accountedAt: new Date(localMark.madeAt).toISOString(),
            localPending: true,
          }
        : entry;
    }),
    [event?.entries, latestLocalMarks]
  );
  const counts = useMemo(() => getMusterRollCallCounts(visibleEntries), [visibleEntries]);
  const unaccountedGroups = useMemo(
    () => groupUnaccountedMusterEntries(visibleEntries),
    [visibleEntries]
  );
  const accountedEntries = useMemo(
    () => visibleEntries.filter((entry) => entry.status !== "UNACCOUNTED"),
    [visibleEntries]
  );
  const timeline = useMemo(
    () => buildMusterReportTimeline(
      (event?.entries ?? []).map((entry) => ({
        id: entry.id,
        snapshot: entry.snapshot,
        actions: entry.actions.map((action) => ({
          ...action,
          musterPoint: action.musterPoint ?? null,
        })),
      }))
    ),
    [event?.entries]
  );

  const updateEntryStatus = async (entryId: string, status: Exclude<MusterStatus, "UNACCOUNTED">) => {
    if (!event || !canAccount || savingRef.current) return;
    savingRef.current = true;
    setSavingEntryId(entryId);
    setEntryError("");
    try {
      await offline.queueMark({ entryId, status });
      await offline.syncNow();
      await loadEvent();
    } catch {
      setEntryError(t("markFailed"));
    } finally {
      savingRef.current = false;
      setSavingEntryId(null);
    }
  };

  const declareAllClear = async () => {
    if (!canDeclareAllClear || allClearText !== "ALL CLEAR") return;
    setAllClearSaving(true);
    setAllClearError("");
    try {
      const response = await fetch(`/api/muster/events/${encodeURIComponent(eventId)}/all-clear`, {
        method: "POST",
        cache: "no-store",
      });
      await response.json();
      if (!response.ok) throw new Error(t("allClearFailed"));
      setAllClearStep("closed");
      setAllClearText("");
      await loadEvent();
    } catch {
      setAllClearError(t("allClearFailed"));
    } finally {
      setAllClearSaving(false);
    }
  };

  const closeAllClearDialog = () => {
    if (allClearSaving) return;
    setAllClearStep("closed");
    setAllClearText("");
    setAllClearError("");
  };

  if (loading) {
    return (
      <div className="space-y-4" role="status" aria-label={t("loadingEvent")}>
        <Skeleton className="h-8 w-64 rounded-lg" />
        <Skeleton className="h-28 rounded-2xl" />
        <Skeleton className="h-64 rounded-2xl" />
      </div>
    );
  }

  if (!event) {
    return (
      <Alert variant="destructive" className="rounded-2xl border-destructive/30 bg-destructive/10 p-5">
        <p>{loadError || t("loadFailed")}</p>
        <Button type="button" variant="secondary" onClick={() => void loadEvent()} className="mt-4 h-10 rounded-xl">
          {t("retry")}
        </Button>
      </Alert>
    );
  }

  const scope = [event.branch?.name, event.office?.name, event.floor?.name, event.zone?.name]
    .filter(Boolean)
    .join(" / ");
  const isActive = event.status === "ACTIVE";

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <Link href="/muster" className="mb-3 inline-flex min-h-10 items-center gap-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground">
            <ChevronLeft className="h-4 w-4" /> {t("backToMuster")}
          </Link>
          <h1 className="flex flex-wrap items-center gap-2 text-2xl font-semibold tracking-tight text-foreground">
            <Siren className="h-6 w-6 text-destructive" />
            {event.type === "DRILL" && <Badge tone="warning" className="rounded-full">{t("drill")}</Badge>}
            {kindLabels[event.kind]}
          </h1>
          <p className="mt-2 max-w-3xl text-sm text-muted-foreground">{event.message}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {scope || t("organizationScope")} · {new Date(event.startedAt).toLocaleString()}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={isActive ? "danger" : "success"} dot className="rounded-full px-3 py-1.5">
            {eventStatusLabels[event.status]}
          </Badge>
          {canExport && (
            <>
              <Button asChild variant="outline" className="h-10 rounded-xl">
                <a href={`/api/muster/events/${encodeURIComponent(eventId)}/export?format=csv`}>
                  <Download className="h-4 w-4" /> {t("exportCsv")}
                </a>
              </Button>
              <Button asChild variant="outline" className="h-10 rounded-xl">
                <a href={`/api/muster/events/${encodeURIComponent(eventId)}/export?format=pdf`}>
                  <Download className="h-4 w-4" /> {t("exportPdf")}
                </a>
              </Button>
            </>
          )}
          <Button type="button" variant="outline" onClick={() => void loadEvent()} className="h-10 rounded-xl">
            <RefreshCw className="h-4 w-4" /> {t("refresh")}
          </Button>
        </div>
      </header>

      {loadError && <p role="alert" className="rounded-xl border border-warning/30 bg-warning/10 px-4 py-3 text-sm text-warning">{loadError}</p>}

      <MusterOfflinePanel
        items={offline.eventItems}
        entries={event.entries}
        online={offline.isOnline}
        syncing={offline.isSyncing}
        authRequired={offline.authRequired}
        storageFailed={offline.storageFailed}
        ownedCount={offline.manualLogoutState.persistentNoticeCount}
        otherUserCount={offline.counts.foreign}
        needsReviewCount={offline.eventNeedsReviewCount}
        statusLabels={statusLabels}
        onSync={() => void offline.syncNow().then(loadEvent)}
        onKeepServer={(id) => void offline.keepServer(id)}
        onApplyMine={(id) => void offline.applyMine(id).then(loadEvent)}
        onDismiss={(id) => void offline.dismiss(id)}
      />

      <section aria-label={t("rollCallCounts")} className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <CountTile label={t("countTotal")} value={counts.total} />
        <CountTile label={t("countUnaccounted")} value={counts.unaccounted} emphasize />
        <CountTile label={t("countSafe")} value={counts.safe} />
        <CountTile label={t("countMissing")} value={counts.missing} />
        <CountTile label={t("countHospital")} value={counts.hospital} />
      </section>

      {unaccountedGroups.length > 0 ? (
        <section aria-labelledby="unaccounted-title" className="space-y-4 rounded-2xl border border-destructive/40 bg-destructive/10 p-4 sm:p-5">
          <div className="sticky top-0 z-10 -mx-1 flex items-center justify-between gap-3 rounded-xl bg-card/95 px-3 py-3 backdrop-blur">
            <h2 id="unaccounted-title" className="flex items-center gap-2 text-base font-semibold text-destructive">
              <AlertTriangle className="h-5 w-5" /> {t("unaccountedTitle")}
            </h2>
            <Badge tone="danger" className="rounded-full tabular-nums">{counts.unaccounted}</Badge>
          </div>
          {unaccountedGroups.map((group) => (
            <section key={group.key} className="space-y-2">
              <h3 className="text-xs font-semibold tracking-wide text-destructive">
                {group.floorName} · {group.zoneName}
              </h3>
              <div className="space-y-2">
                {group.entries.map((entry) => (
                  <EntryCard
                    key={entry.id}
                    entry={entry}
                    eventActive={isActive}
                    canAccount={canAccount}
                    saving={savingEntryId === entry.id}
                    savingAny={savingEntryId !== null}
                    statusLabels={statusLabels}
                    t={t}
                    onMark={(status) => void updateEntryStatus(entry.id, status)}
                  />
                ))}
              </div>
            </section>
          ))}
        </section>
      ) : (
        <p className="rounded-2xl border border-success/30 bg-success/10 p-4 text-sm font-semibold text-success">{t("allAccounted")}</p>
      )}

      {entryError && <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">{entryError}</p>}

      {accountedEntries.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-sm font-semibold text-foreground">{t("accountedTitle", { count: accountedEntries.length })}</h2>
          {accountedEntries.map((entry) => (
            <EntryCard
              key={entry.id}
              entry={entry}
              eventActive={isActive}
              canAccount={canAccount}
              saving={savingEntryId === entry.id}
              savingAny={savingEntryId !== null}
              statusLabels={statusLabels}
              t={t}
              onMark={(status) => void updateEntryStatus(entry.id, status)}
            />
          ))}
        </section>
      )}

      <section className="space-y-3 rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-5">
        <h2 className="text-sm font-semibold text-foreground">{t("reportTimelineTitle")}</h2>
        <p className="text-sm text-muted-foreground">{t("reportFinalCounts")}</p>
        {timeline.length > 0 ? (
          <ol className="space-y-2">
            {timeline.map((action) => (
              <li key={action.id} className="rounded-xl border border-border bg-background p-3 text-sm">
                <p className="font-semibold text-foreground">
                  {action.personName || t("unknownPerson")} · {statusLabels[action.status]}
                </p>
                <p className="mt-1 text-muted-foreground">
                  {action.accountedBy?.name || t("unknownPerson")} · {new Date(action.accountedAt).toLocaleString()}
                  {action.musterPoint?.name ? ` · ${action.musterPoint.name}` : ""}
                </p>
                {action.note && <p className="mt-1 text-muted-foreground">{action.note}</p>}
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-sm text-muted-foreground">{t("reportTimelineEmpty")}</p>
        )}
      </section>

      {event.status === "CLOSED" && (
        <section className="space-y-2 rounded-2xl border border-warning/30 bg-warning/10 p-4">
          <h2 className="text-sm font-semibold text-warning">{t("reportUnaccountedAtClose")}</h2>
          {event.entries.filter((entry) => entry.status === "UNACCOUNTED").length > 0 ? (
            <ul className="list-inside list-disc space-y-1 text-sm text-warning">
              {event.entries.filter((entry) => entry.status === "UNACCOUNTED").map((entry) => {
                const snapshot = readSnapshot(entry);
                return <li key={entry.id}>{typeof snapshot.name === "string" ? snapshot.name : t("unknownPerson")}</li>;
              })}
            </ul>
          ) : (
            <p className="text-sm text-warning">{t("reportNoUnaccountedAtClose")}</p>
          )}
        </section>
      )}

      {canDeclareAllClear && isActive && (
        <section className="sticky bottom-4 z-20 rounded-2xl border border-destructive/30 bg-card/95 p-4 shadow-lg backdrop-blur">
          <Button
            type="button"
            onClick={() => { setAllClearStep("review"); setAllClearError(""); }}
            variant="secondary"
            className="h-12 w-full rounded-xl bg-success text-success-foreground hover:bg-success/90"
          >
            <Check className="h-5 w-5" /> {t("allClearButton")}
          </Button>
        </section>
      )}

      <Dialog
        open={allClearStep !== "closed"}
        onOpenChange={(open) => {
          if (!open) closeAllClearDialog();
        }}
      >
        {allClearStep !== "closed" && (
          <DialogContent role="alertdialog" aria-describedby="all-clear-description" className="max-h-[92dvh] overflow-y-auto rounded-2xl border-border bg-card p-5 shadow-xl [&>button]:hidden sm:p-6">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-1 h-5 w-5 shrink-0 text-warning" />
              <DialogHeader className="space-y-1">
                <DialogTitle className="text-lg font-semibold text-foreground">{t("allClearDialogTitle")}</DialogTitle>
                <DialogDescription id="all-clear-description">{t("allClearDialogDescription")}</DialogDescription>
              </DialogHeader>
              <DialogClose asChild>
                <Button type="button" variant="ghost" size="icon" aria-label={t("closeDialog")} disabled={allClearSaving} className="ml-auto h-10 w-10 shrink-0 rounded-xl">
                  <span aria-hidden="true">×</span>
                </Button>
              </DialogClose>
            </div>
            {allClearStep === "review" ? (
              <div className="mt-5 space-y-4">
                <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-4">
                  <p className="text-xs font-semibold text-destructive">{event.type === "DRILL" ? t("drill") : t("realEmergency")} · {kindLabels[event.kind]}</p>
                  <p className="mt-2 text-sm text-foreground">{event.message}</p>
                  <p className="mt-2 text-xs text-muted-foreground">{t("unaccountedCount", { count: counts.unaccounted })} · {t("missingCount", { count: counts.missing })} · {t("hospitalCount", { count: counts.hospital })}</p>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <Button type="button" variant="outline" size="touch" className="rounded-xl px-3" onClick={closeAllClearDialog}>{t("cancel")}</Button>
                  <Button type="button" variant="secondary" size="touch" className="rounded-xl bg-warning/10 px-3 text-warning hover:bg-warning/20 hover:text-warning" onClick={() => setAllClearStep("confirm")}>{t("reviewAndConfirm")}</Button>
                </div>
              </div>
            ) : (
              <div className="mt-5 space-y-4">
                <label htmlFor="muster-all-clear-confirmation" className="block text-sm font-medium text-foreground">
                  {t("typeToConfirm")} <span className="font-semibold">{t("allClearPhrase")}</span>
                  <Input
                    id="muster-all-clear-confirmation"
                    autoComplete="off"
                    value={allClearText}
                    onChange={(inputEvent) => setAllClearText(inputEvent.target.value.toUpperCase())}
                    className="mt-1.5 h-12 rounded-xl bg-background text-lg font-semibold tracking-widest"
                  />
                </label>
                {allClearError && <p role="alert" className="text-sm text-destructive">{allClearError}</p>}
                <div className="grid grid-cols-2 gap-2">
                  <Button type="button" variant="outline" size="touch" className="rounded-xl px-3" disabled={allClearSaving} onClick={() => setAllClearStep("review")}>{t("back")}</Button>
                  <Button type="button" size="touch" className="rounded-xl bg-success px-3 text-success-foreground hover:bg-success/90" disabled={allClearSaving || allClearText !== "ALL CLEAR"} onClick={() => void declareAllClear()}>
                    {allClearSaving && <LoaderCircle aria-hidden="true" className="h-4 w-4 animate-spin" />}
                    {allClearSaving ? t("declaringAllClear") : t("confirmAllClear")}
                  </Button>
                </div>
              </div>
            )}
          </DialogContent>
        )}
      </Dialog>
    </div>
  );
}

export function MusterActiveEventNotice({ eventId }: { eventId: string }) {
  const t = useTranslations("muster");
  const [event, setEvent] = useState<z.infer<typeof activeEventResponseSchema>["data"][number] | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const loadActiveEvent = async () => {
      try {
        const response = await fetch("/api/muster/active", { cache: "no-store" });
        const body: unknown = await response.json();
        if (!response.ok) {
          if (active) setEvent(null);
          return;
        }
        const result = activeEventResponseSchema.parse(body);
        if (active) setEvent(result.data.find((item) => item.id === eventId) ?? null);
      } catch {
        if (active) setEvent(null);
      } finally {
        if (active) setLoading(false);
      }
    };
    void loadActiveEvent();
    return () => {
      active = false;
    };
  }, [eventId, t]);

  const kindLabels = {
    FIRE: t("kind.FIRE"),
    EARTHQUAKE: t("kind.EARTHQUAKE"),
    SECURITY: t("kind.SECURITY"),
    MEDICAL: t("kind.MEDICAL"),
    OTHER: t("kind.OTHER"),
  };

  return (
    <section className="mx-auto max-w-2xl space-y-5 rounded-2xl border border-destructive/30 bg-destructive/10 p-5 shadow-sm sm:p-7">
      <Link href="/" className="inline-flex min-h-10 items-center text-sm font-medium text-muted-foreground transition-colors hover:text-foreground">
        <ChevronLeft className="mr-1 h-4 w-4" /> {t("backToDashboard")}
      </Link>
      {loading ? (
        <Skeleton label={t("loadingEvent")} className="h-20 rounded-xl" />
      ) : event ? (
        <>
          <h1 className="flex flex-wrap items-center gap-2 text-xl font-semibold text-foreground">
            <Siren className="h-6 w-6 text-destructive" />
            {event.type === "DRILL" && <Badge tone="warning" className="rounded-full">{t("drill")}</Badge>}
            {event.type === "DRILL" ? t("activeDrillBanner") : t("activeEmergencyBanner")}
          </h1>
          <p className="text-sm font-semibold text-destructive">{kindLabels[event.kind]}</p>
          <p className="text-sm text-muted-foreground">{new Date(event.startedAt).toLocaleString()}</p>
          <p className="rounded-xl border border-border bg-card p-4 text-sm text-card-foreground">{t("eventNoticeDescription")}</p>
        </>
      ) : (
        <div role="status" className="space-y-2">
          <h1 className="text-xl font-semibold text-foreground">{t("eventNoticeTitle")}</h1>
          <p className="text-sm text-muted-foreground">{t("activeEventUnavailable")}</p>
        </div>
      )}
    </section>
  );
}

function CountTile({ label, value, emphasize = false }: { label: string; value: number; emphasize?: boolean }) {
  return (
    <article className={`rounded-2xl border bg-card p-4 shadow-sm ${emphasize ? "border-destructive/30 bg-destructive/10" : "border-border"}`}>
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p className={`mt-2 text-2xl font-semibold tabular-nums ${emphasize ? "text-destructive" : "text-foreground"}`}>{value}</p>
    </article>
  );
}

function EntryCard({
  entry,
  eventActive,
  canAccount,
  saving,
  savingAny,
  statusLabels,
  t,
  onMark,
}: {
  entry: MusterEntry & { localPending?: boolean };
  eventActive: boolean;
  canAccount: boolean;
  saving: boolean;
  savingAny: boolean;
  statusLabels: Record<MusterStatus, string>;
  t: ReturnType<typeof useTranslations>;
  onMark: (status: Exclude<MusterStatus, "UNACCOUNTED">) => void;
}) {
  const snapshot = readSnapshot(entry);
  const personName = typeof snapshot.name === "string" ? snapshot.name : t("unknownPerson");
  const company = typeof snapshot.company === "string" ? snapshot.company : "";
  const hostName = typeof snapshot.hostName === "string" ? snapshot.hostName : "";
  const badgeNumber = typeof snapshot.badgeNumber === "string" ? snapshot.badgeNumber : "";
  const floorName = typeof snapshot.floorName === "string" ? snapshot.floorName : "";
  const zoneName = typeof snapshot.zoneName === "string" ? snapshot.zoneName : "";
  const statuses: Exclude<MusterStatus, "UNACCOUNTED">[] = ["SAFE", "MISSING", "HOSPITAL"];

  return (
    <article className="rounded-2xl border border-border bg-card p-3 shadow-sm sm:p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-sm font-semibold text-foreground">{personName}</h3>
          <p className="mt-1 truncate text-sm text-muted-foreground">
            {[company, hostName ? t("hostName", { name: hostName }) : "", badgeNumber ? t("badgeNumber", { number: badgeNumber }) : "", [floorName, zoneName].filter(Boolean).join(" · ")].filter(Boolean).join(" · ")}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {entry.localPending
              ? `${statusLabels[entry.status]} · ${t("offlineMarkNotSynced")}`
              : `${statusLabels[entry.status]}${entry.accountedBy?.name ? ` · ${t("accountedBy", { name: entry.accountedBy.name })}` : ""}`}
          </p>
        </div>
        {canAccount && eventActive && (
          <div className="grid grid-cols-3 gap-1.5 sm:w-auto">
            {statuses.map((status) => (
              <Button
                key={status}
                type="button"
                disabled={savingAny}
                aria-pressed={entry.status === status}
                onClick={() => onMark(status)}
                variant="outline"
                className={`h-10 rounded-xl px-3 text-xs ${entry.status === status
                  ? status === "SAFE"
                    ? "border-success/40 bg-success/10 text-success hover:bg-success/20 hover:text-success"
                    : status === "MISSING"
                      ? "border-destructive/40 bg-destructive/10 text-destructive hover:bg-destructive/20 hover:text-destructive"
                      : "border-warning/40 bg-warning/10 text-warning hover:bg-warning/20 hover:text-warning"
                  : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {saving && entry.status === status ? <LoaderCircle aria-hidden="true" className="h-4 w-4 animate-spin" /> : statusLabels[status]}
              </Button>
            ))}
          </div>
        )}
      </div>
    </article>
  );
}
