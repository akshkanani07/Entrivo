"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import {
  AlertTriangle,
  Building2,
  Check,
  ChevronDown,
  Clock3,
  History,
  LoaderCircle,
  MapPin,
  Printer,
  RefreshCw,
  Search,
  Siren,
  UserRound,
  Users,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/Dialog";
import { EmptyState, Skeleton } from "@/components/ui/Feedback";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface BranchLocation {
  id: string;
  name: string;
  offices: {
    id: string;
    name: string;
    floors: {
      id: string;
      name: string;
      number: number;
      zones: { id: string; name: string }[];
    }[];
  }[];
}

interface MusterEntry {
  id: string;
  name: string;
  company: string | null;
  host: { name: string };
  hostPhone?: string | null;
  badgeNumber: string | null;
  checkInTime: string;
  photoUrl: string | null;
  vehicle: string | null;
  office: { id: string; name: string; branch: { id: string; name: string } } | null;
  floor: { id: string; name: string | null; number: number | null } | null;
  zone: { id: string; name: string | null } | null;
  contractor: boolean;
}

interface MusterEvent {
  id: string;
  type: "REAL" | "DRILL";
  kind: string;
  message: string;
  startedAt: string;
  _count: { entries: number };
}

interface DeliveryChannel {
  channel: "EMAIL" | "IN_APP" | "WEB_PUSH" | "SLACK" | "TEAMS";
  sent: number;
  failed: number;
  pending: number;
  sending: number;
}

interface Props {
  branches: BranchLocation[];
  canBroadcast: boolean;
  canReadHostPhone: boolean;
}

function formatTime(value: string) {
  return new Date(value).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

function formatDateTime(value: string) {
  return new Date(value).toLocaleString([], { dateStyle: "medium", timeStyle: "short" });
}

function isApiSuccess<T>(value: unknown): value is { success: true; data: T } {
  return Boolean(value && typeof value === "object" && "success" in value && value.success === true && "data" in value);
}

export function MusterLiveClient({ branches, canBroadcast, canReadHostPhone }: Props) {
  const t = useTranslations("muster");
  const deliveryChannelLabels: Record<DeliveryChannel["channel"], string> = {
    EMAIL: t("deliveryChannel.EMAIL"),
    IN_APP: t("deliveryChannel.IN_APP"),
    WEB_PUSH: t("deliveryChannel.WEB_PUSH"),
    SLACK: t("deliveryChannel.SLACK"),
    TEAMS: t("deliveryChannel.TEAMS"),
  };
  const [entries, setEntries] = useState<MusterEntry[]>([]);
  const [activeEvents, setActiveEvents] = useState<MusterEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [eventsLoading, setEventsLoading] = useState(true);
  const [deliveryLoading, setDeliveryLoading] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [rosterError, setRosterError] = useState("");
  const [eventError, setEventError] = useState("");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [officeFilter, setOfficeFilter] = useState("");
  const [floorFilter, setFloorFilter] = useState("");
  const [zoneFilter, setZoneFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [startOpen, setStartOpen] = useState(false);
  const [startStep, setStartStep] = useState<"form" | "confirm">("form");
  const [eventType, setEventType] = useState<"REAL" | "DRILL">("REAL");
  const [eventKind, setEventKind] = useState("FIRE");
  const [message, setMessage] = useState("");
  const [scopeLevel, setScopeLevel] = useState<"organization" | "office" | "floor" | "zone">("organization");
  const [branchId, setBranchId] = useState("");
  const [scopeOfficeId, setScopeOfficeId] = useState("");
  const [scopeFloorId, setScopeFloorId] = useState("");
  const [scopeZoneId, setScopeZoneId] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState("");
  const [deliveryEventId, setDeliveryEventId] = useState("");
  const [deliveries, setDeliveries] = useState<DeliveryChannel[]>([]);
  const [deliveryError, setDeliveryError] = useState("");
  const [retrying, setRetrying] = useState(false);
  const etagRef = useRef("");
  const rosterRequestId = useRef(0);

  const offices = useMemo(
    () => branches.flatMap((branch) => branch.offices.map((office) => ({ ...office, branchId: branch.id }))),
    [branches]
  );
  const selectedBranch = branches.find((branch) => branch.id === branchId);
  const scopeOffices = selectedBranch?.offices ?? [];
  const selectedScopeOffice = scopeOffices.find((office) => office.id === scopeOfficeId);
  const scopeFloors = selectedScopeOffice?.floors ?? [];
  const selectedScopeFloor = scopeFloors.find((floor) => floor.id === scopeFloorId);
  const scopeZones = selectedScopeFloor?.zones ?? [];
  const filterFloors = officeFilter ? offices.find((office) => office.id === officeFilter)?.floors ?? [] : offices.flatMap((office) => office.floors);
  const filterZones = floorFilter ? filterFloors.find((floor) => floor.id === floorFilter)?.zones ?? [] : filterFloors.flatMap((floor) => floor.zones);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search.trim()), 250);
    return () => window.clearTimeout(timer);
  }, [search]);

  const loadRoster = useCallback(async () => {
    const requestId = ++rosterRequestId.current;
    const params = new URLSearchParams();
    if (debouncedSearch) params.set("search", debouncedSearch);
    if (officeFilter) params.set("officeId", officeFilter);
    if (floorFilter) params.set("floorId", floorFilter);
    if (zoneFilter) params.set("zoneId", zoneFilter);
    try {
      const response = await fetch(`/api/muster${params.size ? `?${params.toString()}` : ""}`, {
        headers: etagRef.current ? { "If-None-Match": etagRef.current } : {},
        cache: "no-store",
      });
      if (response.status === 304) {
        if (requestId === rosterRequestId.current) {
          setLastUpdated(new Date());
          setRosterError("");
        }
        return;
      }
      const body: unknown = await response.json();
      if (!response.ok || !isApiSuccess<{ entries: MusterEntry[] }>(body)) {
        const error = body && typeof body === "object" && "error" in body ? String(body.error) : t("rosterLoadFailed");
        throw new Error(error);
      }
      if (requestId !== rosterRequestId.current) return;
      const etag = response.headers.get("ETag");
      if (etag) etagRef.current = etag;
      setEntries(body.data.entries);
      setLastUpdated(new Date());
      setRosterError("");
    } catch (error) {
      if (requestId !== rosterRequestId.current) return;
      setRosterError(error instanceof Error ? error.message : t("rosterLoadFailed"));
    } finally {
      if (requestId === rosterRequestId.current) setLoading(false);
    }
  }, [debouncedSearch, floorFilter, officeFilter, t, zoneFilter]);

  const loadActiveEvents = useCallback(async () => {
    try {
      const response = await fetch("/api/muster/events?status=ACTIVE&limit=100", { cache: "no-store" });
      const body: unknown = await response.json();
      if (!response.ok || !isApiSuccess<MusterEvent[]>(body)) {
        const error = body && typeof body === "object" && "error" in body ? String(body.error) : t("eventsLoadFailed");
        throw new Error(error);
      }
      setActiveEvents(body.data);
      setEventError("");
    } catch (error) {
      setEventError(error instanceof Error ? error.message : t("eventsLoadFailed"));
    } finally {
      setEventsLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void loadRoster();
    void loadActiveEvents();
    const timer = window.setInterval(() => {
      void loadRoster();
      void loadActiveEvents();
    }, 10_000);
    return () => window.clearInterval(timer);
  }, [loadActiveEvents, loadRoster]);

  const loadDeliveries = useCallback(async () => {
    if (!deliveryEventId) return;
    try {
      const response = await fetch(`/api/muster/events/${encodeURIComponent(deliveryEventId)}/deliveries?action=ALERT`, {
        cache: "no-store",
      });
      const body: unknown = await response.json();
      if (!response.ok || !isApiSuccess<{ channels: DeliveryChannel[] }>(body)) {
        const error = body && typeof body === "object" && "error" in body ? String(body.error) : t("deliveryLoadFailed");
        throw new Error(error);
      }
      setDeliveries(body.data.channels);
      setDeliveryError("");
    } catch (error) {
      setDeliveryError(error instanceof Error ? error.message : t("deliveryLoadFailed"));
    } finally {
      setDeliveryLoading(false);
    }
  }, [deliveryEventId, t]);

  useEffect(() => {
    if (!deliveryEventId) return;
    setDeliveryLoading(true);
    void loadDeliveries();
    const timer = window.setInterval(() => void loadDeliveries(), 3_000);
    return () => window.clearInterval(timer);
  }, [deliveryEventId, loadDeliveries]);

  const visibleEntries = useMemo(
    () => entries.filter((entry) => typeFilter === "ALL" || (typeFilter === "CONTRACTOR" ? entry.contractor : !entry.contractor)),
    [entries, typeFilter]
  );
  const groupedEntries = useMemo(() => {
    const officesMap = new Map<string, { label: string; floors: Map<string, { label: string; zones: Map<string, { label: string; entries: MusterEntry[] }> }> }>();
    for (const entry of visibleEntries) {
      const officeKey = entry.office?.id ?? "unassigned-office";
      const officeLabel = entry.office?.name ?? t("unassignedOffice");
      let office = officesMap.get(officeKey);
      if (!office) {
        office = { label: officeLabel, floors: new Map() };
        officesMap.set(officeKey, office);
      }
      const floorKey = entry.floor?.id ?? "unassigned-floor";
      const floorLabel = entry.floor?.name ?? t("unassignedFloor");
      let floor = office.floors.get(floorKey);
      if (!floor) {
        floor = { label: floorLabel, zones: new Map() };
        office.floors.set(floorKey, floor);
      }
      const zoneKey = entry.zone?.id ?? "unassigned-zone";
      const zoneLabel = entry.zone?.name ?? t("unassignedZone");
      let zone = floor.zones.get(zoneKey);
      if (!zone) {
        zone = { label: zoneLabel, entries: [] };
        floor.zones.set(zoneKey, zone);
      }
      zone.entries.push(entry);
    }
    return Array.from(officesMap, ([key, value]) => ({ key, ...value }));
  }, [t, visibleEntries]);

  const countsByFloor = useMemo(() => {
    const counts = new Map<string, number>();
    for (const entry of entries) {
      const label = entry.floor?.name ?? t("unassignedFloor");
      counts.set(label, (counts.get(label) ?? 0) + 1);
    }
    return Array.from(counts, ([name, count]) => ({ name, count })).sort((a, b) => a.name.localeCompare(b.name));
  }, [entries, t]);

  const resetStartDialog = () => {
    setStartOpen(false);
    setStartStep("form");
    setConfirmation("");
    setStartError("");
  };

  const submitEmergency = async () => {
    if (confirmation !== "START") return;
    setStarting(true);
    setStartError("");
    const payload: Record<string, string> = { type: eventType, kind: eventKind, message: message.trim() };
    if (scopeLevel !== "organization" && branchId) payload.branchId = branchId;
    if (["office", "floor", "zone"].includes(scopeLevel)) payload.officeId = scopeOfficeId;
    if (["floor", "zone"].includes(scopeLevel)) payload.floorId = scopeFloorId;
    if (scopeLevel === "zone") payload.zoneId = scopeZoneId;
    try {
      const response = await fetch("/api/muster/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const body: unknown = await response.json();
      const eventId = body && typeof body === "object" && "data" in body && body.data && typeof body.data === "object" && "event" in body.data
        ? String(body.data.event && typeof body.data.event === "object" && "id" in body.data.event ? body.data.event.id : "")
        : body && typeof body === "object" && "data" in body && body.data && typeof body.data === "object" && "eventId" in body.data
          ? String(body.data.eventId)
          : "";
      if (eventId) setDeliveryEventId(eventId);
      if (!response.ok || !isApiSuccess<unknown>(body)) {
        const error = body && typeof body === "object" && "error" in body ? String(body.error) : t("emergencyStartFailed");
        throw new Error(error);
      }
      resetStartDialog();
      await Promise.all([loadActiveEvents(), loadRoster()]);
    } catch (error) {
      setStartError(error instanceof Error ? error.message : t("emergencyStartFailed"));
    } finally {
      setStarting(false);
    }
  };

  const retryDeliveries = async () => {
    if (!deliveryEventId) return;
    setRetrying(true);
    setDeliveryError("");
    try {
      const response = await fetch(`/api/muster/events/${encodeURIComponent(deliveryEventId)}/deliveries`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "ALERT" }),
      });
      const body: unknown = await response.json();
      if (!response.ok || !isApiSuccess<unknown>(body)) {
        const error = body && typeof body === "object" && "error" in body ? String(body.error) : t("deliveryRetryFailed");
        throw new Error(error);
      }
      await loadDeliveries();
    } catch (error) {
      setDeliveryError(error instanceof Error ? error.message : t("deliveryRetryFailed"));
    } finally {
      setRetrying(false);
    }
  };

  const deliveryTotal = deliveries.reduce((sum, channel) => sum + channel.sent + channel.failed + channel.pending + channel.sending, 0);
  const deliverySent = deliveries.reduce((sum, channel) => sum + channel.sent, 0);
  const deliveryProgress = deliveryTotal ? Math.round((deliverySent / deliveryTotal) * 100) : 0;

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between print:hidden">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight text-foreground">
            <Siren aria-hidden="true" className="h-6 w-6 text-destructive" />
            {t("liveTitle")}
          </h1>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">{t("liveDescription")}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild size="touch" variant="secondary" className="rounded-xl">
            <Link href="/muster/history"><History aria-hidden="true" />{t("historyTitle")}</Link>
          </Button>
          <Button asChild size="touch" variant="secondary" className="rounded-xl">
            <Link href="/muster/points"><MapPin aria-hidden="true" />{t("pointsTitle")}</Link>
          </Button>
          <Button type="button" size="touch" variant="secondary" className="rounded-xl" onClick={() => window.print()}>
            <Printer aria-hidden="true" />{t("print")}
          </Button>
          {canBroadcast && (
            <Button type="button" size="touch" variant="danger" className="rounded-xl font-bold" onClick={() => setStartOpen(true)}>
              <Siren aria-hidden="true" />{t("startEmergency")}
            </Button>
          )}
        </div>
      </header>

      {eventsLoading && activeEvents.length === 0 && (
        <Skeleton label={t("eventsLoading")} className="h-20 rounded-xl print:hidden" />
      )}
      {activeEvents.map((event) => (
        <Link
          key={event.id}
          href={`/muster/events/${encodeURIComponent(event.id)}`}
          className="flex min-h-20 items-center justify-between gap-4 rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-destructive-foreground shadow-sm transition-colors hover:bg-destructive/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring print:hidden"
        >
          <span className="flex min-w-0 items-center gap-3">
            <AlertTriangle aria-hidden="true" className="h-6 w-6 shrink-0 text-destructive" />
            <span className="min-w-0">
              <span className="mb-1 flex flex-wrap items-center gap-2">
                <Badge variant={event.type === "DRILL" ? "secondary" : "destructive"} className={event.type === "DRILL" ? "border-warning/30 bg-warning/10 text-warning" : "font-bold"}>
                  {event.type === "DRILL" ? t("drill") : t("activeEmergency")}
                </Badge>
              </span>
              <span className="block text-sm font-medium">{event.message}</span>
              <span className="mt-1 block text-xs text-muted-foreground">
                {t("eventCount", { count: event._count.entries, time: formatDateTime(event.startedAt) })}
              </span>
            </span>
          </span>
          <span className="shrink-0 text-sm font-semibold text-foreground">{t("openRollCall")} <span aria-hidden="true">→</span></span>
        </Link>
      ))}
      {eventError && (
        <Card role="alert" className="flex flex-col gap-3 border-warning/30 bg-warning/10 p-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-foreground">{eventError}</p>
          <Button type="button" size="touch" variant="secondary" onClick={() => void loadActiveEvents()}>
            <RefreshCw aria-hidden="true" />{t("retry")}
          </Button>
        </Card>
      )}

      {deliveryEventId && (
        <Card aria-labelledby="broadcast-delivery-title" className="space-y-4 border-primary/30 bg-primary/5 p-4 sm:p-5 print:hidden">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 id="broadcast-delivery-title" className="text-base font-semibold text-foreground">{t("broadcastDelivery")}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{t("broadcastChannels")}</p>
            </div>
            <Button type="button" size="touch" variant="secondary" onClick={() => void retryDeliveries()} disabled={retrying}>
              {retrying ? <LoaderCircle aria-hidden="true" className="animate-spin" /> : <RefreshCw aria-hidden="true" />}
              {t("retryFailedDeliveries")}
            </Button>
          </div>
          <Progress value={deliveryProgress} aria-label={t("deliveryProgress")} />
          {deliveryLoading ? (
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5" aria-label={t("deliveryProgress")}>
              {Array.from({ length: 5 }, (_, index) => <Skeleton key={index} className="h-20 rounded-lg" />)}
            </div>
          ) : deliveries.length > 0 ? (
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
              {deliveries.map((channel) => (
                <Card key={channel.channel} className="space-y-1 rounded-xl p-3 shadow-none">
                  <p className="text-sm font-semibold text-foreground">{deliveryChannelLabels[channel.channel]}</p>
                  <p className="text-xs leading-5 text-muted-foreground">
                    {t("deliveryCounts", {
                      sent: channel.sent,
                      pending: channel.pending + channel.sending,
                      failed: channel.failed,
                    })}
                  </p>
                </Card>
              ))}
            </div>
          ) : null}
          {deliveryError && (
            <div role="alert" className="flex flex-col gap-3 rounded-lg bg-destructive/10 p-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-destructive">{deliveryError}</p>
              <Button type="button" size="touch" variant="secondary" onClick={() => void loadDeliveries()}>
                <RefreshCw aria-hidden="true" />{t("retry")}
              </Button>
            </div>
          )}
        </Card>
      )}

      <section aria-label={t("summaryLabel")} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <SummaryTile label={t("peopleInBuilding")} value={entries.length} icon={<Users aria-hidden="true" />} />
        <SummaryTile label={t("visitors")} value={entries.filter((entry) => !entry.contractor).length} icon={<UserRound aria-hidden="true" />} />
        <SummaryTile label={t("contractors")} value={entries.filter((entry) => entry.contractor).length} icon={<Building2 aria-hidden="true" />} />
        <SummaryTile label={t("floorsRepresented")} value={countsByFloor.length} icon={<Building2 aria-hidden="true" />} />
      </section>

      <Card className="space-y-4 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-foreground">{t("peopleByFloor")}</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {t("rosterRefreshInfo")}{lastUpdated ? ` · ${t("updatedAt", { time: lastUpdated.toLocaleTimeString() })}` : ""}
            </p>
          </div>
          <Button type="button" size="touch" variant="secondary" onClick={() => void loadRoster()}>
            <RefreshCw aria-hidden="true" />{t("refresh")}
          </Button>
        </div>
        {countsByFloor.length ? (
          <div className="flex flex-wrap gap-2">
            {countsByFloor.map(({ name, count }) => (
              <Badge key={name} variant="secondary" className="gap-2 rounded-lg px-3 py-2 text-sm">
                {name}<strong className="tabular-nums text-foreground">{count}</strong>
              </Badge>
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">{t("noCheckedInPeople")}</p>
        )}
      </Card>

      <section aria-labelledby="live-roster-heading" className="space-y-4">
        <h2 id="live-roster-heading" className="sr-only">{t("liveRosterTitle")}</h2>
        <Card className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5 print:hidden">
          <div className="relative sm:col-span-2 lg:col-span-1">
            <Label htmlFor="muster-search" className="mb-1.5 block">{t("searchRoster")}</Label>
            <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-[calc(50%+0.4rem)] h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="muster-search"
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={t("searchRoster")}
              className="h-12 rounded-xl pl-10"
            />
          </div>
          <MusterSelect
            label={t("filterByOffice")}
            placeholder={t("allOffices")}
            emptyOption={t("allOffices")}
            value={officeFilter}
            onValueChange={(value) => { setOfficeFilter(value); setFloorFilter(""); setZoneFilter(""); }}
            options={offices.map((office) => ({ value: office.id, label: office.name }))}
          />
          <MusterSelect
            label={t("filterByFloor")}
            placeholder={t("allFloors")}
            emptyOption={t("allFloors")}
            value={floorFilter}
            onValueChange={(value) => { setFloorFilter(value); setZoneFilter(""); }}
            options={filterFloors.map((floor) => ({ value: floor.id, label: floor.name }))}
          />
          <MusterSelect
            label={t("filterByZone")}
            placeholder={t("allZones")}
            emptyOption={t("allZones")}
            value={zoneFilter}
            onValueChange={setZoneFilter}
            options={filterZones.map((zone) => ({ value: zone.id, label: zone.name }))}
          />
          <MusterSelect
            label={t("filterByPersonType")}
            value={typeFilter}
            onValueChange={setTypeFilter}
            options={[
              { value: "ALL", label: t("everyone") },
              { value: "VISITOR", label: t("visitors") },
              { value: "CONTRACTOR", label: t("contractors") },
            ]}
          />
        </Card>
        {rosterError && (
          <Card role="alert" className="flex flex-col gap-3 border-destructive/30 bg-destructive/10 p-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-destructive">{rosterError}</p>
            <Button type="button" size="touch" variant="secondary" onClick={() => void loadRoster()}>
              <RefreshCw aria-hidden="true" />{t("retry")}
            </Button>
          </Card>
        )}
        {loading ? (
          <div className="space-y-3" role="status" aria-label={t("loadingRoster")}>
            {Array.from({ length: 3 }, (_, index) => (
              <Card key={index} className="space-y-3 p-4">
                <Skeleton className="h-5 w-1/3" />
                <Skeleton className="h-16 w-full" />
              </Card>
            ))}
          </div>
        ) : visibleEntries.length === 0 ? (
          <Card className="p-4 sm:p-6">
            <EmptyState
              title={t("noMatchingPeopleTitle")}
              description={t("noMatchingPeopleDescription")}
              icon={<Users aria-hidden="true" className="h-6 w-6" />}
              actions={
                <Button
                  type="button"
                  size="touch"
                  variant="secondary"
                  onClick={() => {
                    setSearch("");
                    setOfficeFilter("");
                    setFloorFilter("");
                    setZoneFilter("");
                    setTypeFilter("ALL");
                  }}
                >
                  {t("clearFilters")}
                </Button>
              }
            />
          </Card>
        ) : (
          <div className="space-y-4">
            {groupedEntries.map((office) => (
              <Card key={office.key} className="overflow-hidden p-0">
                <h3 className="border-b border-border bg-muted/40 px-4 py-3 text-base font-semibold text-foreground">{office.label}</h3>
                <div className="space-y-5 p-3 sm:p-4">
                  {Array.from(office.floors, ([floorKey, floor]) => (
                    <section key={floorKey} aria-labelledby={`floor-${floorKey}`}>
                      <h4 id={`floor-${floorKey}`} className="mb-3 flex items-center gap-2 text-sm font-semibold text-primary">
                        <ChevronDown aria-hidden="true" className="h-4 w-4" />{floor.label}
                      </h4>
                      <div className="space-y-4">
                        {Array.from(floor.zones, ([zoneKey, zone]) => (
                          <section key={zoneKey} aria-labelledby={`zone-${zoneKey}`}>
                            <h5 id={`zone-${zoneKey}`} className="mb-2 pl-6 text-sm font-medium text-muted-foreground">{zone.label}</h5>
                            <div className="grid gap-2">
                              {zone.entries.map((entry) => (
                                <article key={entry.id} className="flex min-w-0 items-center gap-3 rounded-xl border border-border/70 bg-background/70 p-3 shadow-sm">
                                  {entry.photoUrl ? (
                                    // Signed URLs are short-lived and scoped by the roster endpoint.
                                    // eslint-disable-next-line @next/next/no-img-element
                                    <img src={entry.photoUrl} alt="" className="h-12 w-12 shrink-0 rounded-xl object-cover" />
                                  ) : (
                                    <div aria-hidden="true" className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground">
                                      <UserRound className="h-5 w-5" />
                                    </div>
                                  )}
                                  <div className="min-w-0 flex-1">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <h6 className="truncate text-sm font-semibold text-foreground">{entry.name}</h6>
                                      {entry.contractor && (
                                        <Badge variant="secondary" className="border-warning/30 bg-warning/10 text-xs text-warning">{t("contractors")}</Badge>
                                      )}
                                    </div>
                                    <p className="mt-0.5 truncate text-sm text-muted-foreground">
                                      {entry.company || t("visitor")} · {t("hostLabel", { name: entry.host.name })}{canReadHostPhone && entry.hostPhone ? ` · ${entry.hostPhone}` : ""}
                                    </p>
                                    <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                                      <span>{t("badgeLabel", { number: entry.badgeNumber || "—" })}</span>
                                      <span className="inline-flex items-center gap-1"><Clock3 aria-hidden="true" className="h-3.5 w-3.5" />{t("checkedInAt", { time: formatTime(entry.checkInTime) })}</span>
                                      <span>{t("vehicleLabel", { vehicle: entry.vehicle || "—" })}</span>
                                    </p>
                                  </div>
                                </article>
                              ))}
                            </div>
                          </section>
                        ))}
                      </div>
                    </section>
                  ))}
                </div>
              </Card>
            ))}
          </div>
        )}
      </section>

      <Dialog
        open={startOpen}
        onOpenChange={(open) => {
          if (!open && !starting) resetStartDialog();
        }}
      >
        <DialogContent className="max-h-[92dvh] w-full max-w-xl overflow-y-auto rounded-2xl border-border bg-card p-5 shadow-xl [&>button]:hidden sm:rounded-2xl">
          <div className="flex items-start justify-between gap-4">
            <div>
              <DialogTitle className="flex items-center gap-2 text-lg font-bold text-foreground">
                <Siren aria-hidden="true" className="h-5 w-5 text-destructive" />{t("startDialogTitle")}
              </DialogTitle>
              <DialogDescription className="mt-2 text-sm leading-6">{t("startDialogDescription")}</DialogDescription>
            </div>
            <Button type="button" size="icon" variant="ghost" aria-label={t("closeDialog")} onClick={resetStartDialog} disabled={starting} className="h-12 w-12 shrink-0 rounded-xl">
              <X aria-hidden="true" className="h-5 w-5" />
            </Button>
          </div>
          {startStep === "form" ? (
            <div className="mt-2 space-y-4">
              <MusterSelect
                label={t("eventTypeLabel")}
                value={eventType}
                onValueChange={(value) => setEventType(value as "REAL" | "DRILL")}
                options={[
                  { value: "REAL", label: t("type.REAL") },
                  { value: "DRILL", label: t("type.DRILL") },
                ]}
              />
              {eventType === "DRILL" && (
                <div role="status" className="rounded-xl border border-warning/40 bg-warning/10 p-3 text-sm font-bold text-warning">
                  {t("drillNotice")}
                </div>
              )}
              <MusterSelect
                label={t("emergencyKindLabel")}
                value={eventKind}
                onValueChange={setEventKind}
                options={[
                  { value: "FIRE", label: t("kind.FIRE") },
                  { value: "EARTHQUAKE", label: t("kind.EARTHQUAKE") },
                  { value: "SECURITY", label: t("kind.SECURITY") },
                  { value: "MEDICAL", label: t("kind.MEDICAL") },
                  { value: "OTHER", label: t("kind.OTHER") },
                ]}
              />
              <MusterSelect
                label={t("scopeLabel")}
                value={scopeLevel}
                onValueChange={(value) => {
                  setScopeLevel(value as typeof scopeLevel);
                  setBranchId("");
                  setScopeOfficeId("");
                  setScopeFloorId("");
                  setScopeZoneId("");
                }}
                options={[
                  { value: "organization", label: t("entireOrganization") },
                  { value: "office", label: t("officeLabel") },
                  { value: "floor", label: t("floorLabel") },
                  { value: "zone", label: t("zoneLabel") },
                ]}
              />
              {scopeLevel !== "organization" && (
                <>
                  <MusterSelect
                    label={t("branchLabel")}
                    placeholder={t("selectBranch")}
                    emptyOption={t("selectBranch")}
                    value={branchId}
                    onValueChange={(value) => {
                      setBranchId(value);
                      setScopeOfficeId("");
                      setScopeFloorId("");
                      setScopeZoneId("");
                    }}
                    options={branches.map((branch) => ({ value: branch.id, label: branch.name }))}
                    required
                  />
                  <MusterSelect
                    label={t("officeLabel")}
                    placeholder={t("selectOffice")}
                    emptyOption={t("selectOffice")}
                    value={scopeOfficeId}
                    onValueChange={(value) => {
                      setScopeOfficeId(value);
                      setScopeFloorId("");
                      setScopeZoneId("");
                    }}
                    options={scopeOffices.map((office) => ({ value: office.id, label: office.name }))}
                    disabled={!branchId}
                    required
                  />
                  {["floor", "zone"].includes(scopeLevel) && (
                    <MusterSelect
                      label={t("floorLabel")}
                      placeholder={t("selectFloor")}
                      emptyOption={t("selectFloor")}
                      value={scopeFloorId}
                      onValueChange={(value) => {
                        setScopeFloorId(value);
                        setScopeZoneId("");
                      }}
                      options={scopeFloors.map((floor) => ({ value: floor.id, label: floor.name }))}
                      disabled={!scopeOfficeId}
                      required
                    />
                  )}
                  {scopeLevel === "zone" && (
                    <MusterSelect
                      label={t("zoneLabel")}
                      placeholder={t("selectZone")}
                      emptyOption={t("selectZone")}
                      value={scopeZoneId}
                      onValueChange={setScopeZoneId}
                      options={scopeZones.map((zone) => ({ value: zone.id, label: zone.name }))}
                      disabled={!scopeFloorId}
                      required
                    />
                  )}
                </>
              )}
              <div className="grid gap-1.5">
                <Label htmlFor="muster-emergency-message">{t("messageLabel")}</Label>
                <Textarea
                  id="muster-emergency-message"
                  required
                  minLength={3}
                  maxLength={1000}
                  value={message}
                  onChange={(event) => setMessage(event.target.value)}
                  rows={3}
                  placeholder={t("messagePlaceholder")}
                  className="min-h-24 rounded-xl bg-background"
                />
              </div>
              {startError && <p role="alert" className="text-sm text-destructive">{startError}</p>}
              <Button
                type="button"
                size="touch"
                variant="danger"
                className="w-full rounded-xl font-bold"
                disabled={!message.trim() || message.trim().length < 3 || (scopeLevel !== "organization" && !branchId) || (["office", "floor", "zone"].includes(scopeLevel) && !scopeOfficeId) || (["floor", "zone"].includes(scopeLevel) && !scopeFloorId) || (scopeLevel === "zone" && !scopeZoneId)}
                onClick={() => { setStartError(""); setStartStep("confirm"); }}
              >
                {t("reviewAndConfirmEmergency")}
              </Button>
            </div>
          ) : (
            <div className="mt-2 space-y-4">
              <Card className={`rounded-xl p-4 shadow-none ${eventType === "DRILL" ? "border-warning/40 bg-warning/10" : "border-destructive/40 bg-destructive/10"}`}>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={eventType === "DRILL" ? "secondary" : "destructive"} className={eventType === "DRILL" ? "border-warning/30 bg-warning/10 text-warning" : "font-bold"}>
                    {eventType === "DRILL" ? t("drill") : t("confirmRealEmergency")}
                  </Badge>
                  <span className="text-sm font-semibold text-foreground">{t(`kind.${eventKind}`)}</span>
                </div>
                <p className="mt-3 text-sm font-semibold text-foreground">{message}</p>
                <p className="mt-2 text-sm text-muted-foreground">
                  {t("scopeSummary", {
                    scope: scopeLevel === "organization"
                      ? t("entireOrganization")
                      : [selectedBranch?.name, selectedScopeOffice?.name, selectedScopeFloor?.name, scopeZones.find((zone) => zone.id === scopeZoneId)?.name].filter(Boolean).join(" / "),
                  })}
                </p>
              </Card>
              <div className="grid gap-1.5">
                <Label htmlFor="muster-emergency-confirmation">
                    {t("typeStartToConfirm")}
                </Label>
                <Input
                  id="muster-emergency-confirmation"
                  autoComplete="off"
                  value={confirmation}
                  onChange={(event) => setConfirmation(event.target.value.toUpperCase())}
                  className="h-14 rounded-xl text-lg font-bold tracking-widest"
                />
              </div>
              {startError && <p role="alert" className="text-sm text-destructive">{startError}</p>}
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <Button type="button" size="touch" variant="secondary" disabled={starting} onClick={() => setStartStep("form")}>
                  {t("back")}
                </Button>
                <Button type="button" size="touch" variant="danger" className="rounded-xl font-bold" disabled={starting || confirmation !== "START"} onClick={() => void submitEmergency()}>
                  {starting ? <LoaderCircle aria-hidden="true" className="animate-spin" /> : <Check aria-hidden="true" />}
                  {starting
                    ? t("startingEmergency")
                    : eventType === "DRILL"
                      ? t("startDrillAndBroadcast")
                      : t("startAndBroadcast")}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function SummaryTile({ label, value, icon }: { label: string; value: number; icon: React.ReactNode }) {
  return (
    <Card className="p-4 sm:p-5">
      <div className="flex items-center justify-between gap-3 text-muted-foreground">
        <span className="text-sm font-medium">{label}</span>
        <span aria-hidden="true" className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary">{icon}</span>
      </div>
      <p className="mt-3 text-3xl font-semibold tabular-nums tracking-tight text-foreground">{value}</p>
    </Card>
  );
}

function MusterSelect({
  label,
  placeholder,
  emptyOption,
  value,
  onValueChange,
  options,
  disabled = false,
  required = false,
}: {
  label: string;
  placeholder?: string;
  emptyOption?: string;
  value: string;
  onValueChange: (value: string) => void;
  options: { value: string; label: string }[];
  disabled?: boolean;
  required?: boolean;
}) {
  const generatedId = useId();
  const id = `muster-select-${generatedId}`;
  return (
    <div className="grid min-w-0 gap-1.5">
      <Label htmlFor={id}>{label}{required && <span aria-hidden="true" className="ml-1 text-destructive">*</span>}</Label>
      <Select
        value={value || (emptyOption ? "__all" : undefined)}
        onValueChange={(selected) => onValueChange(selected === "__all" ? "" : selected)}
        disabled={disabled}
      >
        <SelectTrigger id={id} aria-required={required} className="h-12 rounded-xl bg-background">
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent>
          {emptyOption && <SelectItem value="__all">{emptyOption}</SelectItem>}
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
