"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import {
  CalendarDays,
  CarFront,
  CheckCircle2,
  Check,
  ChevronDown,
  Download,
  DoorOpen,
  Layers3,
  ParkingCircle,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  TicketCheck,
} from "lucide-react";
import { enUS, gu, hi } from "date-fns/locale";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Calendar } from "@/components/ui/calendar";
import { Checkbox } from "@/components/ui/checkbox";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { EmptyState, FilterBar, Skeleton } from "@/components/ui/Feedback";
import { Input } from "@/components/ui/input";
import { PageShell } from "@/components/ui/PageShell";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { StatusPill } from "@/components/ui/StatusPill";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/Tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { CapturedVehicle, VehicleCaptureFields } from "@/components/visitor/VehicleCaptureFields";
import {
  defaultParkingWindow,
  getParkingAssignmentDisabledReasonKeys,
  validateParkingWindow,
} from "@/lib/visit-predicates";

type OfficeOption = { id: string; label: string };
type Slot = { id: string; code: string; type: string; isActive: boolean; assignments: Array<{ status: string }> };
type Lot = { id: string; name: string; isActive: boolean; office: { id: string; name: string }; slots: Slot[] };
type CheckInVisit = {
  id: string;
  invitationId: string | null;
  status: string;
  checkInTime: string;
  expectedCheckout: string | null;
  badgeNumber: string | null;
  hostEmployee: { user: { name: string } };
};
type InvitationVisit = {
  id: string;
  scheduledDate: string;
  startTime: string;
  endTime: string;
  status: string;
  hostEmployee: { user: { name: string } };
};
type InvitationMemberVisit = { invitation: InvitationVisit };
type Vehicle = {
  id: string;
  plateDisplay: string;
  type: string;
  make: string | null;
  color: string | null;
  visitor: {
    id: string;
    name: string;
    company: string | null;
    checkIns: CheckInVisit[];
    invitations: InvitationVisit[];
    invitationVisitors: InvitationMemberVisit[];
  } | null;
};
type Assignment = {
  id: string;
  invitationId: string | null;
  status: string;
  reservedFrom: string;
  reservedUntil: string;
  slot: { code: string; lot: { name: string } };
  vehicle: { id: string; plateDisplay: string; visitor?: { id: string; name: string } | null };
  checkIn: { id: string; visitor: { id: string; name: string }; hostEmployee: { user: { name: string } } } | null;
};
type VisitTarget = {
  id: string;
  visitorName: string;
  badgeNumber: string | null;
  status: "INSIDE" | "EXPECTED";
  hostName: string;
  arrivalAt: Date;
  expectedDepartureAt: Date | null;
};
type Permit = {
  id: string;
  validFrom: string;
  validUntil: string;
  vehicle: { plateDisplay: string; type: string; make: string | null; color: string | null };
  visitor: { name: string; company: string | null } | null;
};
type Availability = {
  totals: Array<{ lotId: string; lotName: string; officeName: string; type: string; total: number; available: number; occupied: number; occupancyPercent: number }>;
  occupiedSlots: Array<{ slotId: string; slotCode: string; lotName: string; type: string; plateDisplay: string; visitorName: string | null; hostName: string | null; status: string }>;
};
type VisitSource = {
  inside: Array<{
    selectionId: string;
    checkInId: string;
    invitationId: string | null;
    visitorId: string;
    visitorName: string;
    company: string | null;
    badgeNumber: string | null;
    status: "CHECKED_IN" | "OVERSTAYED";
    host: string;
    arrivalTime: string;
    vehicle: { id: string; plateDisplay: string; type: string } | null;
    assignment: { id: string; slotCode: string; lotName: string } | null;
  }>;
  expected: Array<{
    selectionId: string;
    checkInId: null;
    invitationId: string;
    visitorId: string;
    visitorName: string;
    company: string | null;
    badgeNumber: null;
    status: "EXPECTED";
    host: string;
    arrivalTime: string;
    arrivalTimeLabel?: string;
    vehicle: { id: string; plateDisplay: string; type: string } | null;
    assignment: { id: string; slotCode: string; lotName: string } | null;
  }>;
};

function localDateTime(hoursFromNow: number): string {
  const date = new Date(Date.now() + hoursFromNow * 60 * 60 * 1000);
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 16);
}

function scheduledVisitTime(date: string, time: string): Date {
  const result = new Date(date);
  const [hours, minutes] = time.split(":").map(Number);
  result.setHours(hours, minutes, 0, 0);
  return result;
}

function timeValue(value: Date): string {
  return `${String(value.getHours()).padStart(2, "0")}:${String(value.getMinutes()).padStart(2, "0")}`;
}

function withDateAndTime(date: Date, time: string): Date {
  const next = new Date(date);
  const [hours, minutes] = time.split(":").map(Number);
  next.setHours(hours, minutes, 0, 0);
  return next;
}

export function ParkingManagementClient({
  offices,
  canManage,
  canAssign,
  canExport,
}: {
  offices: OfficeOption[];
  canManage: boolean;
  canAssign: boolean;
  canExport: boolean;
}) {
  const t = useTranslations("parking");
  const locale = useLocale();
  const dateLocale = locale === "gu" ? gu : locale === "hi" ? hi : enUS;
  const [lots, setLots] = useState<Lot[]>([]);
  const [availability, setAvailability] = useState<Availability>({ totals: [], occupiedSlots: [] });
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [visitSource, setVisitSource] = useState<VisitSource>({ inside: [], expected: [] });
  const [permits, setPermits] = useState<Permit[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [assignmentSearch, setAssignmentSearch] = useState("");
  const [releasing, setReleasing] = useState<Assignment | null>(null);
  const [activeTab, setActiveTab] = useState("overview");
  const [lotName, setLotName] = useState("");
  const [officeId, setOfficeId] = useState(offices[0]?.id ?? "");
  const [selectedLotId, setSelectedLotId] = useState("");
  const [slotPrefix, setSlotPrefix] = useState("A-");
  const [slotStart, setSlotStart] = useState("1");
  const [slotEnd, setSlotEnd] = useState("20");
  const [slotPadding, setSlotPadding] = useState("2");
  const [slotType, setSlotType] = useState("CAR");
  const [assignmentVehicleId, setAssignmentVehicleId] = useState("");
  const [assignmentVisitId, setAssignmentVisitId] = useState("");
  const [assignmentTarget, setAssignmentTarget] = useState("");
  const [assignmentSlotId, setAssignmentSlotId] = useState("");
  const [reservationWindow, setReservationWindow] = useState<{ from: Date; until: Date } | null>(null);
  const [visitPickerOpen, setVisitPickerOpen] = useState(false);
  const [fromCalendarOpen, setFromCalendarOpen] = useState(false);
  const [untilCalendarOpen, setUntilCalendarOpen] = useState(false);
  const [gatePlate, setGatePlate] = useState("");
  const [gateType, setGateType] = useState<"ENTRY" | "EXIT">("ENTRY");
  const [gateName, setGateName] = useState("");
  const [gatePlateOpen, setGatePlateOpen] = useState(false);
  const [parkingInlineVehicleEnabled, setParkingInlineVehicleEnabled] = useState(false);
  const [parkingInlineVehicle, setParkingInlineVehicle] = useState<CapturedVehicle | null>(null);
  const [foreignPlate, setForeignPlate] = useState(false);
  const [permitVehicleId, setPermitVehicleId] = useState("");
  const [permitFrom, setPermitFrom] = useState(localDateTime(0));
  const [permitUntil, setPermitUntil] = useState(localDateTime(24 * 30));

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const responses = await Promise.all([
        fetch("/api/parking/lots", { cache: "no-store" }),
        fetch("/api/parking/availability", { cache: "no-store" }),
        fetch("/api/parking/assignments", { cache: "no-store" }),
        fetch("/api/parking/vehicles", { cache: "no-store" }),
        fetch("/api/parking/vehicles?view=visits", { cache: "no-store" }),
        fetch("/api/parking/permits", { cache: "no-store" }),
      ]);
      const results = await Promise.all(responses.map(async (response) => {
        const result = await response.json();
        if (!response.ok || !result.success) throw new Error(result.error || t("loadFailed"));
        return result.data;
      }));
      setLots(results[0]);
      setAvailability(results[1]);
      setAssignments(results[2]);
      setVehicles(results[3]);
      setVisitSource(results[4] as VisitSource);
      setPermits(results[5]);
      setSelectedLotId((current) => current || results[0][0]?.id || "");
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : t("loadFailed");
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => { setReservationWindow(defaultParkingWindow(new Date())); }, []);
  useEffect(() => { void load(); }, [load]);

  const selectedVehicle = vehicles.find((vehicle) => vehicle.id === assignmentVehicleId);
  const visitOptions = useMemo(
    () => [...visitSource.inside, ...visitSource.expected],
    [visitSource]
  );
  const selectedVisitOption = visitOptions.find((visit) => visit.selectionId === assignmentVisitId);
  const vehicleTargets = useMemo(() => {
    const visitor = selectedVehicle?.visitor;
    if (!visitor) return [];
    const checkIns: VisitTarget[] = visitor.checkIns.map((checkIn) => ({
      id: `checkin:${checkIn.id}`,
      visitorName: visitor.name,
      badgeNumber: checkIn.badgeNumber,
      status: "INSIDE",
      hostName: checkIn.hostEmployee.user.name,
      arrivalAt: new Date(checkIn.checkInTime),
      expectedDepartureAt: checkIn.expectedCheckout ? new Date(checkIn.expectedCheckout) : null,
    }));
    const invitations: VisitTarget[] = [
      ...visitor.invitations,
      ...visitor.invitationVisitors.map(({ invitation }) => invitation),
    ].map((invitation) => ({
      id: `invitation:${invitation.id}`,
      visitorName: visitor.name,
      badgeNumber: null,
      status: "EXPECTED",
      hostName: invitation.hostEmployee.user.name,
      arrivalAt: scheduledVisitTime(invitation.scheduledDate, invitation.startTime),
      expectedDepartureAt: scheduledVisitTime(invitation.scheduledDate, invitation.endTime),
    }));
    return [...checkIns, ...invitations].filter(
      (target, index, list) => list.findIndex((item) => item.id === target.id) === index
    );
  }, [selectedVehicle]);

  const selectedVisit = useMemo(() => {
    if (selectedVisitOption) {
      return {
        id: selectedVisitOption.selectionId,
        visitorName: selectedVisitOption.visitorName,
        badgeNumber: selectedVisitOption.badgeNumber,
        status: selectedVisitOption.status === "EXPECTED" ? "EXPECTED" as const : "INSIDE" as const,
        hostName: selectedVisitOption.host,
        arrivalAt: new Date(selectedVisitOption.arrivalTime),
        expectedDepartureAt: null,
      };
    }
    return vehicleTargets.find((target) => target.id === assignmentTarget);
  }, [assignmentTarget, selectedVisitOption, vehicleTargets]);
  const reservationErrors = useMemo(() => {
    if (!reservationWindow) return { from: null, until: null };
    return validateParkingWindow(
      reservationWindow.from,
      reservationWindow.until,
      selectedVisit ? {
        arrivalAt: selectedVisit.arrivalAt,
        expectedDepartureAt: selectedVisit.expectedDepartureAt,
      } : undefined,
      {
        invalidDate: t("invalidDateTime"),
        untilAfterFrom: t("windowOrderError"),
        windowBeforeArrival: t("windowBeforeArrivalError"),
        windowAfterDeparture: t("windowAfterDepartureError"),
      }
    );
  }, [reservationWindow, selectedVisit, t]);

  const occupiedIds = new Set(availability.occupiedSlots.map((slot) => slot.slotId));
  const assignmentVehicleType = selectedVisitOption?.vehicle?.type
    ?? parkingInlineVehicle?.type
    ?? selectedVehicle?.type;
  const compatibleSlotType = assignmentVehicleType === "BIKE" ? "BIKE" : assignmentVehicleType === "EV" ? "EV" : "CAR";
  const availableSlots = lots.flatMap((lot) => lot.slots
    .filter((slot) => slot.isActive && lot.isActive && !occupiedIds.has(slot.id) &&
      (slot.type === compatibleSlotType || slot.type === "RESERVED" || slot.type === "VIP"))
    .map((slot) => ({ ...slot, lotName: lot.name })));
  const activeAssignments = assignments.filter((assignment) => {
    const query = assignmentSearch.trim().toLowerCase();
    return !query || [assignment.vehicle.plateDisplay, assignment.vehicle.visitor?.name, assignment.checkIn?.visitor.name,
      assignment.slot.code, assignment.slot.lot.name, assignment.status].some((value) => value?.toLowerCase().includes(query));
  });
  const totalCapacity = availability.totals.reduce((sum, item) => sum + item.total, 0);
  const occupiedCapacity = availability.totals.reduce((sum, item) => sum + item.occupied, 0);
  const availableCapacity = availability.totals.reduce((sum, item) => sum + item.available, 0);
  const operationalIssues = assignments.filter((assignment) => assignment.status === "OVERSTAY").length;
  const relatedAssignments = assignments.filter((assignment) =>
    assignment.vehicle.id === selectedVehicle?.id ||
    (selectedVehicle?.visitor && (
      assignment.checkIn?.visitor.id === selectedVehicle.visitor.id ||
      Boolean(assignment.invitationId && [
        ...selectedVehicle.visitor.invitations.map((item) => item.id),
        ...selectedVehicle.visitor.invitationVisitors.map(({ invitation }) => invitation.id),
      ].includes(assignment.invitationId))
    ))
  );
  const disabledReasons = getParkingAssignmentDisabledReasonKeys({
    loading,
    hasWindow: Boolean(reservationWindow),
    hasVehicle: Boolean(assignmentVehicleId || parkingInlineVehicle),
    hasVisit: Boolean(assignmentTarget),
    fromError: reservationErrors.from,
    untilError: reservationErrors.until,
    hasCapacity: Boolean(totalCapacity),
    hasCompatibleSpace: Boolean(availableSlots.length),
  }).map((reason) => {
    if (reason === "loading") return t("parkingDataLoading");
    if (reason === "window-loading") return t("windowInitializing");
    if (reason === "vehicle") return t("chooseVehicleReason");
    if (reason === "visit") return t("chooseVisitReason");
    if (reason === "from") return reservationErrors.from ?? "";
    if (reason === "until") return reservationErrors.until ?? "";
    if (reason === "capacity") return t("noCapacityReason");
    return t("noCompatibleSpaceReason");
  });
  const canSubmitAssignment = disabledReasons.length === 0;
  const timeOptions = useMemo(() => Array.from({ length: 96 }, (_, index) =>
    `${String(Math.floor(index / 4)).padStart(2, "0")}:${String((index % 4) * 15).padStart(2, "0")}`
  ), []);

  async function send(url: string, method: string, body?: unknown) {
    const response = await fetch(url, {
      method,
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
    const result = await response.json();
    if (!response.ok || !result.success) throw new Error(result.error || t("requestFailed"));
    return result.data;
  }

  async function releaseAssignment() {
    if (!releasing) return;
    try {
      const result = await send(`/api/parking/assignments/${releasing.id}`, "PATCH", { action: "RELEASE" });
      toast.success(result.warning ? t("releasedWithWarning", { warning: result.warning }) : t("released"));
      setReleasing(null);
      await load();
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : t("releaseFailed"));
    }
  }

  async function createLot(event: React.FormEvent) {
    event.preventDefault();
    try {
      await send("/api/parking/lots", "POST", { name: lotName, officeId });
      setLotName("");
      toast.success(t("lotCreated"));
      await load();
    } catch (cause) { toast.error(cause instanceof Error ? cause.message : t("lotCreateFailed")); }
  }

  async function createSlots(event: React.FormEvent) {
    event.preventDefault();
    const first = Number(slotStart);
    const last = Number(slotEnd);
    const padding = Number(slotPadding);
    if (!selectedLotId || !Number.isInteger(first) || !Number.isInteger(last) || last < first || last - first >= 250) {
      toast.error(t("invalidSlotRange"));
      return;
    }
    const codes = Array.from({ length: last - first + 1 }, (_, index) =>
      `${slotPrefix}${String(first + index).padStart(Math.max(1, Math.min(4, padding)), "0")}`);
    try {
      await send("/api/parking/slots", "POST", { lotId: selectedLotId, codes, type: slotType });
      toast.success(t("slotsCreated", { count: codes.length }));
      await load();
    } catch (cause) { toast.error(cause instanceof Error ? cause.message : t("slotsCreateFailed")); }
  }

  async function submitAssignment(event: React.FormEvent) {
    event.preventDefault();
    if (!canSubmitAssignment || !reservationWindow) {
      toast.error(disabledReasons[0] ?? t("selectVehicleVisit"));
      return;
    }
    const [targetType, targetId] = assignmentTarget.split(":");
    try {
      let vehicleId = assignmentVehicleId;
      if (!vehicleId && selectedVisitOption && parkingInlineVehicle) {
        const registered = await send("/api/parking/vehicles", "POST", {
          visitorId: selectedVisitOption.visitorId,
          plateNumber: parkingInlineVehicle.plateNumber,
          type: parkingInlineVehicle.type,
          otherPlate: parkingInlineVehicle.otherPlate,
        });
        vehicleId = registered.id;
        setAssignmentVehicleId(vehicleId);
      }
      if (!vehicleId) throw new Error(t("chooseVehicleReason"));
      const result = await send("/api/parking/assignments", "POST", {
        vehicleId,
        slotId: assignmentSlotId || undefined,
        checkInId: targetType === "checkin" ? targetId : undefined,
        invitationId: targetType === "invitation" ? targetId : undefined,
        reservedFrom: reservationWindow.from.toISOString(),
        reservedUntil: reservationWindow.until.toISOString(),
      });
      toast.success(t("assigned", { slot: result.slot.code, lot: result.slot.lot.name }));
      setAssignmentTarget("");
      setAssignmentSlotId("");
      setReservationWindow(defaultParkingWindow(new Date()));
      await load();
    } catch (cause) { toast.error(cause instanceof Error ? cause.message : t("assignmentFailed")); }
  }

  async function submitGateEvent(event: React.FormEvent) {
    event.preventDefault();
    try {
      await send("/api/parking/events", "POST", { type: gateType, plateNumber: gatePlate, foreignPlate, gate: gateName || undefined });
      toast.success(t("gateRecorded", { type: gateType.toLowerCase() }));
      setGatePlate("");
      await load();
    } catch (cause) { toast.error(cause instanceof Error ? cause.message : t("gateFailed")); }
  }

  async function submitPermit(event: React.FormEvent) {
    event.preventDefault();
    const vehicle = vehicles.find((item) => item.id === permitVehicleId);
    if (!vehicle) { toast.error(t("selectVehicle")); return; }
    try {
      await send("/api/parking/permits", "POST", {
        plateNumber: vehicle.plateDisplay,
        foreignPlate: !/^[A-Z]{2}\s?\d{2}/i.test(vehicle.plateDisplay),
        type: vehicle.type,
        make: vehicle.make ?? undefined,
        color: vehicle.color ?? undefined,
        visitorId: vehicle.visitor?.id,
        validFrom: new Date(permitFrom).toISOString(),
        validUntil: new Date(permitUntil).toISOString(),
      });
      toast.success(t("permitCreated"));
      await load();
    } catch (cause) { toast.error(cause instanceof Error ? cause.message : t("permitFailed")); }
  }

  async function toggleSlot(slot: Slot) {
    try {
      await send(`/api/parking/slots/${slot.id}`, "PATCH", { isActive: !slot.isActive });
      await load();
    } catch (cause) { toast.error(cause instanceof Error ? cause.message : t("slotUpdateFailed")); }
  }

  async function toggleLot(lot: Lot) {
    try {
      await send(`/api/parking/lots/${lot.id}`, "PATCH", { isActive: !lot.isActive });
      await load();
    } catch (cause) { toast.error(cause instanceof Error ? cause.message : t("lotUpdateFailed")); }
  }

  const tabs = [
    { value: "overview", label: t("tabs.overview") },
    ...(canAssign ? [{ value: "operations", label: t("tabs.operations") }] : []),
    ...(canManage ? [{ value: "capacity", label: t("tabs.capacity") }, { value: "permits", label: t("tabs.permits") }] : []),
  ];

  return (
    <PageShell
      title={t("title")}
      description={t("description")}
      breadcrumbs={[{ label: t("mobility"), href: "/parking" }, { label: t("title") }]}
      actions={
        <>
          {canExport && (
            <>
              <Button asChild variant="outline" size="sm"><a href="/api/parking/report"><Download />{t("exportCsv")}</a></Button>
              <Button asChild variant="outline" size="sm"><a href="/api/parking/report?format=excel"><Download />{t("exportExcel")}</a></Button>
            </>
          )}
          <Button variant="primary" size="sm" onClick={() => void load()} disabled={loading}>
            <RefreshCw className={loading ? "animate-spin" : ""} />{loading ? t("refreshing") : t("refresh")}
          </Button>
        </>
      }
    >
      {error && (
        <Card className="flex items-center justify-between gap-3 border-destructive/30 bg-destructive/10 p-4">
          <div className="flex items-center gap-3"><ShieldAlert className="h-5 w-5 text-destructive" /><p className="text-sm text-destructive">{error}</p></div>
          <Button variant="outline" size="sm" onClick={() => void load()}>{t("retry")}</Button>
        </Card>
      )}

      <section aria-label={t("kpis")} className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {loading ? Array.from({ length: 4 }).map((_, index) => (
          <Card key={index} className="min-h-32 p-5"><Skeleton className="h-4 w-28" /><Skeleton className="mt-4 h-9 w-16" /><Skeleton className="mt-3 h-3 w-36" /></Card>
        )) : [
          { label: t("totalCapacity"), value: totalCapacity, foot: t("activeLots"), icon: ParkingCircle, tone: "text-foreground" },
          { label: t("availableNow"), value: availableCapacity, foot: t("readyForArrival"), icon: CheckCircle2, tone: "text-success" },
          { label: t("inUse"), value: occupiedCapacity, foot: t("utilization", { percent: totalCapacity ? Math.round(occupiedCapacity / totalCapacity * 100) : 0 }), icon: CarFront, tone: "text-primary" },
          { label: t("needsAttention"), value: operationalIssues, foot: t("overstays"), icon: ShieldAlert, tone: operationalIssues ? "text-destructive" : "text-success" },
        ].map((metric) => (
          <Card key={metric.label} className="min-h-32 p-5">
            <div className="flex items-start justify-between gap-3">
              <div><p className="text-xs font-medium text-muted-foreground">{metric.label}</p><p className={`mt-3 text-3xl font-semibold tabular-nums ${metric.tone}`}>{metric.value}</p></div>
              <span className="flex h-10 w-10 items-center justify-center rounded-[10px] bg-muted text-foreground"><metric.icon className="h-[18px] w-[18px]" /></span>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">{metric.foot}</p>
          </Card>
        ))}
      </section>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="h-auto w-full justify-start overflow-x-auto rounded-xl border border-border bg-muted/60 p-1">
          {tabs.map((tab) => <TabsTrigger key={tab.value} value={tab.value} className="h-10 shrink-0 px-4">{tab.label}</TabsTrigger>)}
        </TabsList>

        <TabsContent value="overview" className="mt-4 space-y-4">
          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {availability.totals.map((item) => (
              <Card key={`${item.lotId}-${item.type}`} className="p-5">
                <p className="text-xs text-muted-foreground">{item.officeName} / {item.lotName} · {item.type}</p>
                <p className="mt-2 text-xl font-semibold text-foreground">{item.available} <span className="text-sm font-normal text-muted-foreground">{t("freeOf", { total: item.total })}</span></p>
                <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary transition-all" style={{ width: `${item.occupancyPercent}%` }} /></div>
                {item.occupancyPercent >= 90 && <p className="mt-2 text-xs text-warning">{t("capacityWarning", { percent: item.occupancyPercent })}</p>}
              </Card>
            ))}
            {!totalCapacity && !loading && <Card className="sm:col-span-2 xl:col-span-3 border-warning/40 bg-warning/10 p-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-3"><Layers3 className="mt-0.5 h-5 w-5 shrink-0 text-warning" /><div><h2 className="text-sm font-semibold text-warning">{t("noCapacityTitle")}</h2><p className="mt-1 text-sm text-muted-foreground">{t("noCapacityDescription")}</p></div></div>
                {canManage ? <Button variant="outline" onClick={() => setActiveTab("capacity")}>{t("createCapacity")}</Button> : <p className="text-sm text-muted-foreground">{t("contactParkingManager")}</p>}
              </div>
            </Card>}
          </section>
          <section className="grid gap-4 xl:grid-cols-2">
            <Card className="p-5">
              <div className="flex items-center justify-between gap-3"><div><h2 className="text-sm font-semibold">{t("liveOccupancy")}</h2><p className="mt-1 text-xs text-muted-foreground">{t("liveOccupancyDescription")}</p></div><StatusPill tone="info" dot>{t("inUseCount", { count: availability.occupiedSlots.length })}</StatusPill></div>
              <div className="mt-4 space-y-2">
                {availability.occupiedSlots.slice(0, 6).map((slot) => (
                  <div key={slot.slotId} className="flex items-center justify-between gap-3 rounded-xl border border-border bg-background p-3">
                    <div className="min-w-0"><p className="text-sm font-semibold">{slot.lotName} / {slot.slotCode}</p><p className="truncate text-xs text-muted-foreground">{slot.visitorName ?? t("contractor")} / {slot.hostName ?? t("noHost")}</p></div>
                    <StatusPill tone="neutral">{slot.plateDisplay}</StatusPill>
                  </div>
                ))}
                {!availability.occupiedSlots.length && <EmptyState title={t("parkingEmptyTitle")} description={t("parkingEmptyDescription")} icon={<CarFront />} />}
              </div>
            </Card>
            <Card className="flex min-h-64 flex-col justify-center p-6">
              <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary"><DoorOpen /></span>
              <h2 className="mt-4 text-base font-semibold">{t("workflowTitle")}</h2>
              <p className="mt-2 max-w-md text-sm leading-6 text-muted-foreground">{t("workflowDescription")}</p>
              <div className="mt-5 flex flex-wrap gap-2">
                {canAssign && <Button onClick={() => setActiveTab("operations")}><Plus />{t("openArrivals")}</Button>}
                {canManage && <Button variant="outline" onClick={() => setActiveTab("capacity")}>{t("manageCapacity")}</Button>}
                {canManage && <Button variant="outline" onClick={() => setActiveTab("permits")}><TicketCheck />{t("viewPermits")}</Button>}
              </div>
            </Card>
          </section>
        </TabsContent>

        {canAssign && <TabsContent value="operations" className="mt-4 space-y-4">
          {!totalCapacity && !loading && <Card className="border-warning/40 bg-warning/10 p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3"><Layers3 className="mt-0.5 h-5 w-5 shrink-0 text-warning" /><div><h2 className="text-sm font-semibold text-warning">{t("noCapacityTitle")}</h2><p className="mt-1 text-sm text-muted-foreground">{t("noCapacityDescription")}</p></div></div>
              {canManage ? <Button variant="outline" onClick={() => setActiveTab("capacity")}>{t("createCapacity")}</Button> : <p className="text-sm text-muted-foreground">{t("contactParkingManager")}</p>}
            </div>
          </Card>}
          <section className="grid gap-4 xl:grid-cols-2">
            <Card className="p-5">
              <form onSubmit={submitAssignment} className="space-y-4">
                <div><h2 className="text-sm font-semibold">{t("reserveTitle")}</h2><p className="mt-1 text-xs text-muted-foreground">{t("reserveDescription")}</p></div>
                {error && <div role="alert" className="flex items-center justify-between gap-3 rounded-xl bg-destructive/10 p-3 text-sm text-destructive"><span>{error}</span><Button type="button" variant="outline" size="sm" onClick={() => void load()}>{t("retry")}</Button></div>}
                {loading ? <Skeleton label={t("loadingVisits")} className="h-11 w-full" /> : (
                  <Popover open={visitPickerOpen} onOpenChange={setVisitPickerOpen}>
                    <PopoverTrigger asChild>
                      <Button type="button" variant="outline" role="combobox" aria-expanded={visitPickerOpen} aria-label={t("visitForAssignment")} className="h-11 w-full justify-between px-3 font-normal">
                        <span className="truncate">
                          {selectedVisitOption
                            ? `${selectedVisitOption.visitorName} · ${selectedVisitOption.status === "EXPECTED" ? t("expected") : t("inside")}${selectedVisitOption.vehicle ? ` · ${selectedVisitOption.vehicle.plateDisplay}` : ""}`
                            : t("chooseVisit")}
                        </span>
                        <ChevronDown className="ml-2 h-4 w-4 shrink-0 text-muted-foreground" />
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent align="start" className="w-[--radix-popover-trigger-width] p-0">
                      <Command>
                        <CommandInput placeholder={t("searchVisit")} />
                        <CommandList>
                          <CommandEmpty>
                            <div className="space-y-2 px-4">
                              <p className="font-medium text-foreground">{t("noActiveVisitOptions")}</p>
                              <Button asChild size="sm" variant="outline"><Link href="/checkin">{t("openCheckinDesk")}</Link></Button>
                            </div>
                          </CommandEmpty>
                          <CommandGroup heading={t("inside")}>
                            {visitSource.inside.map((visit) => (
                              <CommandItem
                                key={visit.selectionId}
                                value={`${visit.visitorName} ${visit.badgeNumber ?? ""} ${visit.host} ${visit.status} ${visit.vehicle?.plateDisplay ?? ""} ${visit.company ?? ""}`}
                                onSelect={() => {
                                  setAssignmentVisitId(visit.selectionId);
                                  setAssignmentVehicleId(visit.vehicle?.id ?? "");
                                  setAssignmentTarget(visit.checkInId ? `checkin:${visit.checkInId}` : `invitation:${visit.invitationId}`);
                                  setAssignmentSlotId("");
                                  setParkingInlineVehicleEnabled(false);
                                  setParkingInlineVehicle(null);
                                  setVisitPickerOpen(false);
                                }}
                                className="items-start py-3"
                              >
                                <span className="min-w-0 flex-1">
                                  <span className="flex flex-wrap items-center gap-2 text-sm font-medium">{visit.visitorName}<StatusPill tone="success">{t("inside")}</StatusPill></span>
                                  <span className="mt-1 block text-xs text-muted-foreground">{visit.badgeNumber ? `${t("badge")} ${visit.badgeNumber} · ` : ""}{t("hostLabel", { name: visit.host })}</span>
                                  <span className="mt-0.5 block text-xs text-muted-foreground">{visit.vehicle ? `${visit.vehicle.type} · ${visit.vehicle.plateDisplay}` : t("noVehicleGroup")}</span>
                                  {visit.assignment && <span className="mt-1 block text-xs font-medium text-info">{t("alreadyAssignedSlot", { slot: visit.assignment.slotCode })}</span>}
                                </span>
                                {assignmentVisitId === visit.selectionId && <Check className="mt-1 h-4 w-4 text-primary" />}
                              </CommandItem>
                            ))}
                          </CommandGroup>
                          <CommandGroup heading={t("expected")}>
                            {visitSource.expected.map((visit) => (
                              <CommandItem
                                key={visit.selectionId}
                                value={`${visit.visitorName} ${visit.host} EXPECTED ${visit.vehicle?.plateDisplay ?? ""} ${visit.company ?? ""}`}
                                onSelect={() => {
                                  setAssignmentVisitId(visit.selectionId);
                                  setAssignmentVehicleId(visit.vehicle?.id ?? "");
                                  setAssignmentTarget(`invitation:${visit.invitationId}`);
                                  setAssignmentSlotId("");
                                  setParkingInlineVehicleEnabled(false);
                                  setParkingInlineVehicle(null);
                                  setVisitPickerOpen(false);
                                }}
                                className="items-start py-3"
                              >
                                <span className="min-w-0 flex-1">
                                  <span className="flex flex-wrap items-center gap-2 text-sm font-medium">{visit.visitorName}<StatusPill tone="info">{t("expected")}</StatusPill></span>
                                  <span className="mt-1 block text-xs text-muted-foreground">{t("hostLabel", { name: visit.host })}</span>
                                  <span className="mt-0.5 block text-xs text-muted-foreground">{visit.vehicle ? `${visit.vehicle.type} · ${visit.vehicle.plateDisplay}` : t("noVehicleGroup")}</span>
                                </span>
                                {assignmentVisitId === visit.selectionId && <Check className="mt-1 h-4 w-4 text-primary" />}
                              </CommandItem>
                            ))}
                          </CommandGroup>
                        </CommandList>
                      </Command>
                    </PopoverContent>
                  </Popover>
                )}
                {selectedVisitOption && !selectedVisitOption.vehicle && (
                  <div className="space-y-3 rounded-xl border border-border bg-muted/30 p-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-medium text-foreground">{t("noVehicleGroup")}</p>
                        <p className="mt-1 text-xs text-muted-foreground">{t("registerVehicleFromVisitor")}</p>
                      </div>
                      <Button asChild type="button" variant="link" size="sm" className="h-auto shrink-0 p-0"><Link href={`/visitors/${selectedVisitOption.visitorId}`}>{t("openVisitorProfile")}</Link></Button>
                    </div>
                    <VehicleCaptureFields
                      enabled={parkingInlineVehicleEnabled}
                      onEnabledChange={setParkingInlineVehicleEnabled}
                      value={parkingInlineVehicle}
                      onChange={setParkingInlineVehicle}
                      copy={{
                        arrivingByVehicle: t("vehicleCapture.arrivingByVehicle"),
                        vehicleType: t("vehicleCapture.vehicleType"),
                        plateNumber: t("vehicleCapture.plateNumber"),
                        otherPlate: t("vehicleCapture.otherPlate"),
                        savedVehicle: t("vehicleCapture.savedVehicle"),
                        addNewVehicle: t("vehicleCapture.addNewVehicle"),
                        normalizationPreview: t("vehicleCapture.normalizationPreview"),
                        invalidIndianPlate: t("vehicleCapture.invalidIndianPlate"),
                        invalidForeignPlate: t("vehicleCapture.invalidForeignPlate"),
                      }}
                    />
                  </div>
                )}
                {relatedAssignments.length > 0 && (
                  <div className="space-y-2 rounded-xl border border-info/30 bg-info/10 p-3">
                    <p className="text-xs font-semibold text-info">{t("alreadyAssignedTitle")}</p>
                    {relatedAssignments.map((assignment) => (
                      <div key={assignment.id} className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-sm text-foreground">{t("alreadyAssignedSlot", { slot: assignment.slot.code })} · {assignment.vehicle.plateDisplay}</p>
                        <Button type="button" variant="outline" size="sm" onClick={() => setReleasing(assignment)}>{t("releaseSpace")}</Button>
                      </div>
                    ))}
                  </div>
                )}
                <div className="space-y-1">
                  <Select value={assignmentSlotId || "__auto"} onValueChange={(value) => setAssignmentSlotId(value === "__auto" ? "" : value)} disabled={!assignmentTarget || !availableSlots.length}>
                    <SelectTrigger aria-label={t("parkingSpace")}><SelectValue /></SelectTrigger>
                    <SelectContent><SelectItem value="__auto">{t("autoAssign")}</SelectItem>{availableSlots.map((slot) => <SelectItem key={slot.id} value={slot.id}>{slot.lotName} / {slot.code} ({slot.type})</SelectItem>)}</SelectContent>
                  </Select>
                  {!assignmentTarget && <p className="text-xs text-muted-foreground">{t("chooseVisitBeforeSpace")}</p>}
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <span className="text-xs font-medium text-muted-foreground">{t("from")}</span>
                    <div className="grid grid-cols-[minmax(0,1fr)_112px] gap-2">
                      <Popover open={fromCalendarOpen} onOpenChange={setFromCalendarOpen}>
                        <PopoverTrigger asChild><Button type="button" variant="outline" disabled={!assignmentTarget || !reservationWindow} className="min-w-0 justify-start px-2.5 font-normal"><CalendarDays className="h-4 w-4 shrink-0" /><span className="truncate">{reservationWindow?.from.toLocaleDateString(locale, { day: "numeric", month: "short", year: "numeric" }) ?? t("chooseDate")}</span></Button></PopoverTrigger>
                        <PopoverContent align="start" className="w-auto p-0"><Calendar mode="single" locale={dateLocale} selected={reservationWindow?.from} onSelect={(date) => { if (date && reservationWindow) setReservationWindow((current) => current ? { ...current, from: withDateAndTime(date, timeValue(current.from)) } : current); setFromCalendarOpen(false); }} /></PopoverContent>
                      </Popover>
                      <Select value={reservationWindow ? timeValue(reservationWindow.from) : undefined} onValueChange={(time) => setReservationWindow((current) => current ? { ...current, from: withDateAndTime(current.from, time) } : current)} disabled={!assignmentTarget || !reservationWindow}>
                        <SelectTrigger aria-label={t("fromTime")}><SelectValue placeholder={t("timePlaceholder")} /></SelectTrigger>
                        <SelectContent>{timeOptions.map((time) => <SelectItem key={time} value={time}>{time}</SelectItem>)}</SelectContent>
                      </Select>
                    </div>
                    {reservationErrors.from && <p role="alert" className="text-xs text-destructive">{reservationErrors.from}</p>}
                  </div>
                  <div className="space-y-1.5">
                    <span className="text-xs font-medium text-muted-foreground">{t("until")}</span>
                    <div className="grid grid-cols-[minmax(0,1fr)_112px] gap-2">
                      <Popover open={untilCalendarOpen} onOpenChange={setUntilCalendarOpen}>
                        <PopoverTrigger asChild><Button type="button" variant="outline" disabled={!assignmentTarget || !reservationWindow} className="min-w-0 justify-start px-2.5 font-normal"><CalendarDays className="h-4 w-4 shrink-0" /><span className="truncate">{reservationWindow?.until.toLocaleDateString(locale, { day: "numeric", month: "short", year: "numeric" }) ?? t("chooseDate")}</span></Button></PopoverTrigger>
                        <PopoverContent align="start" className="w-auto p-0"><Calendar mode="single" locale={dateLocale} selected={reservationWindow?.until} onSelect={(date) => { if (date && reservationWindow) setReservationWindow((current) => current ? { ...current, until: withDateAndTime(date, timeValue(current.until)) } : current); setUntilCalendarOpen(false); }} /></PopoverContent>
                      </Popover>
                      <Select value={reservationWindow ? timeValue(reservationWindow.until) : undefined} onValueChange={(time) => setReservationWindow((current) => current ? { ...current, until: withDateAndTime(current.until, time) } : current)} disabled={!assignmentTarget || !reservationWindow}>
                        <SelectTrigger aria-label={t("untilTime")}><SelectValue placeholder={t("timePlaceholder")} /></SelectTrigger>
                        <SelectContent>{timeOptions.map((time) => <SelectItem key={time} value={time}>{time}</SelectItem>)}</SelectContent>
                      </Select>
                    </div>
                    {reservationErrors.until && <p role="alert" className="text-xs text-destructive">{reservationErrors.until}</p>}
                  </div>
                </div>
                {!canSubmitAssignment && <ul aria-live="polite" className="space-y-1 rounded-xl bg-muted/60 p-3 text-xs text-muted-foreground">{disabledReasons.map((reason) => <li key={reason} className="flex gap-2"><span aria-hidden="true">•</span><span>{reason}</span></li>)}</ul>}
                {!availableSlots.length && assignmentTarget && totalCapacity > 0 && <div className="rounded-xl bg-warning/10 p-3 text-xs text-warning">{t("noCompatibleSpaceReason")} {canManage && <Button type="button" variant="link" size="sm" className="h-auto p-0 text-warning" onClick={() => setActiveTab("capacity")}>{t("createCapacity")}</Button>}</div>}
                <Button type="submit" disabled={!canSubmitAssignment}>{t("assignSpace")}</Button>
              </form>
            </Card>
            <Card className="p-5">
              <form onSubmit={submitGateEvent} className="space-y-4">
                <h2 className="text-sm font-semibold">{t("gateTitle")}</h2>
                <div className="inline-flex rounded-xl bg-muted p-1">
                  {(["ENTRY", "EXIT"] as const).map((type) => <Button type="button" key={type} size="sm" variant={gateType === type ? "primary" : "ghost"} onClick={() => setGateType(type)}>{type === "ENTRY" ? t("entry") : t("exit")}</Button>)}
                </div>
                <Popover open={gatePlateOpen} onOpenChange={setGatePlateOpen}>
                  <PopoverTrigger asChild>
                    <Button type="button" variant="outline" role="combobox" aria-expanded={gatePlateOpen} className="h-10 w-full justify-between font-normal">
                      <span className="truncate">{gatePlate || t("vehiclePlate")}</span>
                      <ChevronDown aria-hidden="true" className="h-4 w-4 shrink-0 text-muted-foreground" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent align="start" className="w-[--radix-popover-trigger-width] p-0">
                    <Command>
                      <CommandInput value={gatePlate} onValueChange={setGatePlate} placeholder={t("vehiclePlate")} />
                      <CommandList>
                        <CommandEmpty>
                          <div className="px-3 py-2 text-xs text-muted-foreground">{t("noPlateSuggestions")}</div>
                        </CommandEmpty>
                        <CommandGroup heading={t("inside")}>
                          {visitSource.inside.filter((visit) => visit.vehicle).map((visit) => (
                            <CommandItem
                              key={`inside-${visit.selectionId}`}
                              value={`${visit.vehicle?.plateDisplay ?? ""} ${visit.visitorName} ${visit.badgeNumber ?? ""}`}
                              onSelect={() => { setGatePlate(visit.vehicle?.plateDisplay ?? ""); setGatePlateOpen(false); }}
                            >
                              <span className="min-w-0 flex-1"><span className="block font-mono text-sm">{visit.vehicle?.plateDisplay}</span><span className="text-xs text-muted-foreground">{visit.visitorName} · {visit.badgeNumber ?? t("inside")}</span></span>
                              {gatePlate === visit.vehicle?.plateDisplay && <Check className="h-4 w-4 text-primary" />}
                            </CommandItem>
                          ))}
                        </CommandGroup>
                        <CommandGroup heading={t("registeredVehicles")}>
                          {vehicles.filter((vehicle) => vehicle.visitor).map((vehicle) => (
                            <CommandItem
                              key={`vehicle-${vehicle.id}`}
                              value={`${vehicle.plateDisplay} ${vehicle.visitor?.name ?? ""}`}
                              onSelect={() => { setGatePlate(vehicle.plateDisplay); setGatePlateOpen(false); }}
                            >
                              <span className="min-w-0 flex-1"><span className="block font-mono text-sm">{vehicle.plateDisplay}</span><span className="text-xs text-muted-foreground">{vehicle.visitor?.name ?? t("contractor")} · {vehicle.type}</span></span>
                              {gatePlate === vehicle.plateDisplay && <Check className="h-4 w-4 text-primary" />}
                            </CommandItem>
                          ))}
                        </CommandGroup>
                      </CommandList>
                    </Command>
                  </PopoverContent>
                </Popover>
                <label className="flex items-center gap-2 text-sm text-muted-foreground"><Checkbox checked={foreignPlate} onCheckedChange={(checked) => setForeignPlate(checked === true)} />{t("foreignPlate")}</label>
                <Input maxLength={80} value={gateName} onChange={(event) => setGateName(event.target.value)} aria-label={t("gateOptional")} placeholder={t("gateOptional")} />
                <Button type="submit">{gateType === "ENTRY" ? t("recordEntry") : t("recordExit")}</Button>
              </form>
            </Card>
          </section>
        </TabsContent>}

        {canManage && <TabsContent value="capacity" className="mt-4 space-y-4">
          <section className="grid gap-4 lg:grid-cols-2">
            <Card className="p-5"><form onSubmit={createLot} className="space-y-4"><div><h2 className="text-sm font-semibold">{t("createLot")}</h2><p className="mt-1 text-xs text-muted-foreground">{t("createLotDescription")}</p></div>
              <Select value={officeId || undefined} onValueChange={setOfficeId}><SelectTrigger aria-label={t("lotOffice")}><SelectValue placeholder={t("selectOffice")} /></SelectTrigger><SelectContent>{offices.map((office) => <SelectItem key={office.id} value={office.id}>{office.label}</SelectItem>)}</SelectContent></Select>
              <Input required maxLength={120} value={lotName} onChange={(event) => setLotName(event.target.value)} aria-label={t("lotName")} placeholder={t("lotName")} />
              <Button type="submit" disabled={!offices.length}><Plus />{t("createLot")}</Button>
            </form></Card>
            <Card className="p-5"><form onSubmit={createSlots} className="space-y-4"><div><h2 className="text-sm font-semibold">{t("bulkCreateSlots")}</h2><p className="mt-1 text-xs text-muted-foreground">{t("bulkCreateDescription")}</p></div>
              <Select value={selectedLotId || undefined} onValueChange={setSelectedLotId}><SelectTrigger aria-label={t("lotForSlots")}><SelectValue placeholder={t("selectLot")} /></SelectTrigger><SelectContent>{lots.map((lot) => <SelectItem key={lot.id} value={lot.id}>{lot.name} / {lot.office.name}</SelectItem>)}</SelectContent></Select>
              <div className="grid grid-cols-2 gap-3">
                <Input value={slotPrefix} maxLength={20} onChange={(event) => setSlotPrefix(event.target.value)} aria-label={t("slotPrefix")} />
                <Select value={slotType} onValueChange={setSlotType}><SelectTrigger aria-label={t("spaceType")}><SelectValue /></SelectTrigger><SelectContent>{["CAR", "BIKE", "EV", "ACCESSIBLE", "RESERVED", "VIP"].map((type) => <SelectItem key={type} value={type}>{type}</SelectItem>)}</SelectContent></Select>
                <Input type="number" min={1} value={slotStart} onChange={(event) => setSlotStart(event.target.value)} aria-label={t("firstSlot")} />
                <Input type="number" min={1} value={slotEnd} onChange={(event) => setSlotEnd(event.target.value)} aria-label={t("lastSlot")} />
              </div>
              <label className="flex items-center gap-2 text-xs text-muted-foreground">{t("numberPadding")}<Input type="number" min={1} max={4} value={slotPadding} onChange={(event) => setSlotPadding(event.target.value)} className="w-20" /></label>
              <Button type="submit" disabled={!lots.length}><Plus />{t("createRange")}</Button>
            </form></Card>
          </section>
          <Card className="p-5"><h2 className="text-sm font-semibold">{t("lotsAndSlots")}</h2>
            <div className="mt-4 space-y-3">{lots.map((lot) => (
              <div key={lot.id} className="rounded-xl border border-border p-4"><div className="flex items-center justify-between gap-3"><div><p className="text-sm font-semibold">{lot.name}</p><p className="text-xs text-muted-foreground">{lot.office.name}</p></div><Button variant="ghost" size="sm" onClick={() => void toggleLot(lot)}>{lot.isActive ? t("deactivateLot") : t("activateLot")}</Button></div>
                <div className="mt-3 flex flex-wrap gap-2">{lot.slots.map((slot) => <button type="button" key={slot.id} onClick={() => void toggleSlot(slot)} title={slot.isActive ? t("deactivateSlot") : t("activateSlot")} className={`h-8 rounded-[10px] px-2.5 text-xs font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${slot.isActive ? "bg-muted text-foreground hover:bg-accent" : "bg-destructive/10 text-destructive"}`}>{slot.code} · {slot.type}</button>)}</div>
              </div>
            ))}{!lots.length && <EmptyState title={t("noLotsTitle")} description={t("noLotsDescription")} icon={<Layers3 />} />}</div>
          </Card>
        </TabsContent>}

        {canManage && <TabsContent value="permits" className="mt-4 space-y-4">
          <Card className="p-5"><form onSubmit={submitPermit} className="grid gap-4 md:grid-cols-4 md:items-end"><div className="md:col-span-4"><h2 className="text-sm font-semibold">{t("permitTitle")}</h2><p className="mt-1 text-xs text-muted-foreground">{t("permitDescription")}</p></div>
            <Select value={permitVehicleId || undefined} onValueChange={setPermitVehicleId}><SelectTrigger aria-label={t("registeredVehicle")}><SelectValue placeholder={t("selectRegisteredVehicle")} /></SelectTrigger><SelectContent>{vehicles.map((vehicle) => <SelectItem key={vehicle.id} value={vehicle.id}>{vehicle.plateDisplay} · {vehicle.visitor?.name ?? t("contractor")}</SelectItem>)}</SelectContent></Select>
            <Input required type="datetime-local" value={permitFrom} onChange={(event) => setPermitFrom(event.target.value)} aria-label={t("validFrom")} />
            <Input required type="datetime-local" value={permitUntil} onChange={(event) => setPermitUntil(event.target.value)} aria-label={t("validUntil")} />
            <Button type="submit"><TicketCheck />{t("createPermit")}</Button>
          </form></Card>
          <Card className="p-5"><h2 className="text-sm font-semibold">{t("activePermits")}</h2><div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{permits.map((permit) => (
            <Card key={permit.id} className="p-4"><div className="flex items-start justify-between gap-3"><div><p className="font-mono text-sm font-semibold">{permit.vehicle.plateDisplay}</p><p className="mt-1 text-xs text-muted-foreground">{permit.visitor?.name ?? t("contractor")}{permit.visitor?.company ? ` · ${permit.visitor.company}` : ""}</p></div><StatusPill tone="success" dot>{t("active")}</StatusPill></div><p className="mt-4 text-xs text-muted-foreground">{t("validRange", { from: new Date(permit.validFrom).toLocaleDateString(), until: new Date(permit.validUntil).toLocaleDateString() })}</p></Card>
          ))}{!permits.length && <EmptyState className="sm:col-span-2 xl:col-span-3" title={t("noPermitsTitle")} description={t("noPermitsDescription")} icon={<TicketCheck />} />}</div></Card>
        </TabsContent>}
      </Tabs>

      {(activeTab === "overview" || activeTab === "operations") && (
        <Card className="p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between"><div><h2 className="text-sm font-semibold">{t("activeAssignments")}</h2><p className="mt-1 text-xs text-muted-foreground">{t("activeAssignmentsDescription")}</p></div><FilterBar className="w-full border-0 p-0 shadow-none sm:w-72" role="search"><label className="relative block w-full"><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><Input value={assignmentSearch} onChange={(event) => setAssignmentSearch(event.target.value)} placeholder={t("searchAssignments")} className="pl-9" /></label></FilterBar></div>
          {loading ? <div className="mt-4 space-y-2">{Array.from({ length: 3 }).map((_, index) => <Skeleton key={index} className="h-16 w-full" />)}</div> : (
            <Table className="mt-4 min-w-[660px]"><TableHeader><TableRow><TableHead>{t("vehicleVisitor")}</TableHead><TableHead>{t("space")}</TableHead><TableHead>{t("reservedWindow")}</TableHead><TableHead>{t("status")}</TableHead>{canAssign && <TableHead className="text-right">{t("action")}</TableHead>}</TableRow></TableHeader>
              <TableBody>{activeAssignments.map((assignment) => (
                <TableRow key={assignment.id}><TableCell><p className="font-mono text-xs font-semibold">{assignment.vehicle.plateDisplay}</p><p className="mt-1 text-xs text-muted-foreground">{assignment.checkIn?.visitor.name ?? assignment.vehicle.visitor?.name ?? t("contractor")}</p></TableCell><TableCell>{assignment.slot.lot.name} / {assignment.slot.code}</TableCell><TableCell className="text-muted-foreground"><span className="block">{new Date(assignment.reservedFrom).toLocaleString()}</span><span>{t("to")} {new Date(assignment.reservedUntil).toLocaleString()}</span></TableCell><TableCell><StatusPill tone={assignment.status === "OVERSTAY" ? "danger" : assignment.status === "OCCUPIED" ? "success" : "info"} dot>{assignment.status}</StatusPill></TableCell>{canAssign && <TableCell className="text-right"><Button variant="outline" size="sm" onClick={() => setReleasing(assignment)}>{t("releaseSpace")}</Button></TableCell>}</TableRow>
              ))}{!activeAssignments.length && <TableRow><TableCell colSpan={canAssign ? 5 : 4} className="py-10"><EmptyState title={assignments.length ? t("noAssignmentMatchesTitle") : t("noAssignmentsTitle")} description={assignments.length ? t("noAssignmentMatchesDescription") : t("noAssignmentsDescription")} icon={<ParkingCircle />} /></TableCell></TableRow>}</TableBody>
            </Table>
          )}
        </Card>
      )}

      <ConfirmDialog
        isOpen={Boolean(releasing)}
        onClose={() => setReleasing(null)}
        onConfirm={releaseAssignment}
        title={t("releaseDialogTitle")}
        description={releasing ? t("releaseDialogDescription", { plate: releasing.vehicle.plateDisplay, slot: releasing.slot.code }) : ""}
        confirmLabel={t("releaseSpace")}
        cancelLabel={t("cancel")}
        variant="warning"
      />
    </PageShell>
  );
}
