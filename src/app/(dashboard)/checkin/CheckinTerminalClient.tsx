"use client";

import React, { useState, useEffect, useRef, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  QrCode,
  Search,
  CheckCircle2,
  LogOut,
  Loader2,
  Clock3,
  MapPin,
  UserRound,
} from "lucide-react";
import { BadgeCard, BadgeData } from "@/components/visitor/BadgeCard";
import { QRScannerModal } from "@/components/visitor/QRScannerModal";
import confetti from "canvas-confetti";
import { formatTime, formatDateTime } from "@/lib/utils";
import { toast } from "sonner";
import { StatusPill } from "@/components/ui/StatusPill";
import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { CapturedVehicle, VehicleCaptureFields } from "@/components/visitor/VehicleCaptureFields";

interface ScheduledItem {
  id: string;
  token: string;
  visitorName: string;
  company: string;
  phone: string;
  email: string;
  typeName: string;
  hostName: string;
  office?: string | null;
  room: string;
  time: string;
  purpose: string;
  isBlacklisted: boolean;
  blacklistReason?: string | null;
  vehicleId?: string | null;
  vehicleType?: string | null;
  visitorId?: string | null;
  vehicles?: Array<{ id: string; plateDisplay: string; type: string }>;
}

interface ParkingSlotOption {
  id: string;
  label: string;
  type: string;
}

interface PendingWalkinItem {
  id: string;
  visitorName: string;
  company: string;
  hostName: string;
  createdAt: string;
  escalatedAt: string | null;
}

interface ActiveItem {
  id: string;
  badgeNumber: string;
  visitorName: string;
  company: string;
  hostName: string;
  checkInTime: string;
}

export function CheckinLoadError() {
  const t = useTranslations("checkinDesk");
  const router = useRouter();
  const [isRefreshing, startTransition] = useTransition();

  return (
    <section role="alert" className="space-y-3 rounded-xl border border-destructive/30 bg-destructive/10 p-5">
      <div>
        <h2 className="font-semibold text-foreground">{t("loadErrorTitle")}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{t("loadErrorDescription")}</p>
      </div>
      <Button
        type="button"
        size="touch"
        disabled={isRefreshing}
        onClick={() => startTransition(() => router.refresh())}
      >
        {isRefreshing && <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />}
        {t("retry")}
      </Button>
    </section>
  );
}

export function CheckinTerminalClient({
  scheduledInvitations,
  activeCheckIns,
  pendingWalkins,
  parkingSlots,
  initialToken,
  canOverrideCompliance,
  canOverrideWalkin,
  walkinApprovalMode,
}: {
  scheduledInvitations: ScheduledItem[];
  activeCheckIns: ActiveItem[];
  pendingWalkins: PendingWalkinItem[];
  parkingSlots: ParkingSlotOption[];
  initialToken?: string;
  canOverrideCompliance: boolean;
  canOverrideWalkin: boolean;
  walkinApprovalMode: "REQUIRE_HOST" | "AUTO_APPROVE" | "DESK_OVERRIDE";
}) {
  const t = useTranslations("checkinDesk");
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<"SCHEDULED" | "CHECKOUT">("SCHEDULED");
  const [searchFilter, setSearchFilter] = useState("");
  const [scheduledList, setScheduledList] = useState<ScheduledItem[]>(scheduledInvitations);
  const [activeList, setActiveList] = useState<ActiveItem[]>(activeCheckIns);
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [checkoutBadgeInput, setCheckoutBadgeInput] = useState("");
  const [checkoutSearch, setCheckoutSearch] = useState("");
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [checkoutSuccess, setCheckoutSuccess] = useState<string | null>(null);
  const [issuedBadge, setIssuedBadge] = useState<BadgeData | null>(null);
  const [parkingSlotByInvitation, setParkingSlotByInvitation] = useState<Record<string, string>>({});
  const [vehicleEnabledByInvitation, setVehicleEnabledByInvitation] = useState<Record<string, boolean>>({});
  const [vehicleByInvitation, setVehicleByInvitation] = useState<Record<string, CapturedVehicle | null>>({});
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [gateResult, setGateResult] = useState<{
    status: "PASS" | "WARN" | "BLOCK";
    reason: string;
    invitationId?: string;
  } | null>(null);
  const [overrideReason, setOverrideReason] = useState("");
  const [pendingWalkinList, setPendingWalkinList] = useState(pendingWalkins);
  const [walkinOverrideTarget, setWalkinOverrideTarget] = useState<PendingWalkinItem | null>(null);
  const [walkinOverrideReason, setWalkinOverrideReason] = useState("");
  const [walkinOverrideLoading, setWalkinOverrideLoading] = useState(false);
  const initialTokenProcessed = useRef(false);

  const handleTabKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const nextTab = event.currentTarget.parentElement?.querySelector<HTMLButtonElement>(
      `[role="tab"]:not(#${event.currentTarget.id})`
    );
    nextTab?.focus();
    nextTab?.click();
  };

  const handleCheckIn = async (invitationId: string, complianceOverrideReason?: string) => {
    setLoadingId(invitationId);
    try {
      const capturedVehicle = vehicleByInvitation[invitationId];
      const vehiclePayload = vehicleEnabledByInvitation[invitationId] && capturedVehicle
        ? capturedVehicle.vehicleId
          ? { vehicleId: capturedVehicle.vehicleId }
          : {
              type: capturedVehicle.type,
              plateNumber: capturedVehicle.plateNumber,
              plateDisplay: capturedVehicle.plateDisplay,
              otherPlate: capturedVehicle.otherPlate,
            }
        : undefined;
      const res = await fetch("/api/visitors/checkin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          invitationId,
          consentGiven: true,
          consentVersion: "v1.0",
          parkingSlotId: parkingSlotByInvitation[invitationId] || undefined,
          vehicle: vehiclePayload,
          ...(complianceOverrideReason
            ? { complianceOverride: true, complianceOverrideReason }
            : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        const reason = data.error || t("checkinFailed");
        const canOverride = reason.startsWith("Contractor access denied:");
        setGateResult({
          status: canOverride && canOverrideCompliance ? "WARN" : "BLOCK",
          reason,
          invitationId,
        });
        setOverrideReason("");
        if (!canOverride || !canOverrideCompliance) toast.error(reason);
        return;
      }
      const warnings = Array.isArray(data.warnings) ? data.warnings : [];
      if (warnings.length) toast.warning(warnings.join(" "));
      setGateResult({
        status: warnings.length ? "WARN" : "PASS",
        reason: warnings.length
          ? warnings.join(" ")
          : complianceOverrideReason
            ? t("complianceOverrideRecorded")
            : t("passVerifiedBadgeIssued"),
      });

      try {
        const theme = getComputedStyle(
          document.querySelector(".legacy-dark") ?? document.documentElement
        );
        const animation = confetti({
          particleCount: 60,
          spread: 60,
          origin: { y: 0.6 },
          colors: ["--primary", "--info", "--success"].map(
            (token) =>
              `hsl(${theme.getPropertyValue(token).trim().replace(/\s+/g, ", ")})`
          ),
        });
        if (animation) {
          void animation.catch((animationError: unknown) => {
            console.error("Check-in confirmation animation failed.", animationError);
          });
        }
      } catch (animationError: unknown) {
        console.error("Check-in confirmation animation failed.", animationError);
      }

      const checkInRecord = data.checkIn || data.data;
      const vName = checkInRecord?.visitor?.name || t("visitorFallback");
      const vComp = checkInRecord?.visitor?.company || t("guest");
      const bNum = checkInRecord?.badgeNumber || t("badgeFallback");

      setIssuedBadge({
        badgeNumber: bNum,
        visitorName: vName,
        visitorCompany: vComp,
        visitorTypeName: checkInRecord?.visitor?.visitorTypeName || t("guest"),
        badgeColor: checkInRecord?.visitor?.badgeColor || "hsl(var(--primary))",
        hostName: checkInRecord?.host?.name || checkInRecord?.hostEmployee?.user?.name || t("hostFallback"),
        hostOffice: checkInRecord?.host?.office || checkInRecord?.hostEmployee?.office?.name,
        photoUrl: checkInRecord?.visitor?.avatarUrl || checkInRecord?.photoUrl,
        issueDate: formatDateTime(checkInRecord?.checkInTime || new Date()),
        parkingSlot: checkInRecord?.parkingSlot
          ? `${checkInRecord.parkingSlot.lotName} / ${checkInRecord.parkingSlot.code}`
          : undefined,
      });

      toast.success(t("checkinSuccess", { badge: bNum, name: vName }));

      setScheduledList((prev) => prev.filter((scheduled) => scheduled.id !== invitationId));
      setActiveList((prev) => [
        {
          id: data.checkIn?.id || invitationId,
          badgeNumber: bNum,
          visitorName: vName,
          company: vComp,
          hostName: data.checkIn?.host?.name || t("hostFallback"),
          checkInTime: new Date().toISOString(),
        },
        ...prev,
      ]);
    } catch (err) {
      const reason = err instanceof Error ? err.message : t("checkinFailed");
      setGateResult({ status: "BLOCK", reason, invitationId });
      toast.error(reason);
    } finally {
      setLoadingId(null);
    }
  };

  const handleCheckInRef = useRef(handleCheckIn);
  handleCheckInRef.current = handleCheckIn;

  useEffect(() => {
    if (!initialToken || initialTokenProcessed.current) return;
    const match = scheduledList.find((item) => item.id === initialToken || item.token === initialToken);
    if (!match) return;
    initialTokenProcessed.current = true;
    void handleCheckInRef.current(match.id);
  }, [initialToken, scheduledList]);

  const submitComplianceOverride = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!gateResult?.invitationId || !overrideReason.trim()) return;
    void handleCheckIn(gateResult.invitationId, overrideReason.trim());
  };

  const submitWalkinOverride = async () => {
    if (!walkinOverrideTarget || walkinOverrideReason.trim().length < 10) return;
    setWalkinOverrideLoading(true);
    try {
      const response = await fetch("/api/visitors/walkin/override", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          invitationId: walkinOverrideTarget.id,
          reason: walkinOverrideReason.trim(),
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || t("walkinApprovalFailed"));
      toast.success(t("walkinApproved", { name: walkinOverrideTarget.visitorName }));
      setPendingWalkinList((current) => current.filter((item) => item.id !== walkinOverrideTarget.id));
      setWalkinOverrideTarget(null);
      setWalkinOverrideReason("");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("walkinApprovalFailed"));
    } finally {
      setWalkinOverrideLoading(false);
    }
  };

  const handleQuickCheckout = async (badgeOrId: string) => {
    if (!badgeOrId.trim()) return;
    setCheckoutLoading(true);
    setCheckoutSuccess(null);

    try {
      const res = await fetch("/api/visitors/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          badgeNumber: badgeOrId.trim(),
          checkoutMethod: "DESK_TERMINAL",
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || t("checkoutFailed"));
      }

      const checkedOutVisitor = data?.data?.visitorName || t("visitorFallback");
      const checkedOutBadge = data?.data?.badgeNumber || badgeOrId.trim();
      const checkoutDuration = data?.data?.durationFormatted || t("durationUnavailable");
      toast.success(
        t("checkoutSuccessToast", {
          name: checkedOutVisitor,
          badge: checkedOutBadge,
          duration: checkoutDuration,
        })
      );
      setCheckoutSuccess(t("checkoutSuccess", { name: checkedOutVisitor, duration: checkoutDuration }));
      setCheckoutBadgeInput("");
      setActiveList((prev) => prev.filter((active) => active.badgeNumber !== badgeOrId.trim() && active.id !== badgeOrId.trim()));
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("checkoutFailed"));
    } finally {
      setCheckoutLoading(false);
    }
  };

  const filteredScheduled = scheduledList.filter((scheduled) => {
    const query = searchFilter.toLowerCase();
    return (
      scheduled.visitorName.toLowerCase().includes(query) ||
      scheduled.company.toLowerCase().includes(query) ||
      scheduled.hostName.toLowerCase().includes(query) ||
      scheduled.token.toLowerCase().includes(query)
    );
  });
  const filteredPendingWalkins = pendingWalkinList.filter((item) => {
    const query = searchFilter.trim().toLowerCase();
    return !query || [item.visitorName, item.company, item.hostName].some((value) => value.toLowerCase().includes(query));
  });
  const filteredActive = activeList.filter((visitor) => {
    const query = checkoutSearch.trim().toLowerCase();
    return !query || [
      visitor.visitorName,
      visitor.company,
      visitor.hostName,
      visitor.badgeNumber,
    ].some((value) => value.toLowerCase().includes(query));
  });

  const activeColumns: DataTableColumn<ActiveItem>[] = [
    { key: "badge", label: t("badge"), render: (visitor) => <span className="font-mono font-semibold text-primary">{visitor.badgeNumber}</span> },
    {
      key: "visitor",
      label: t("visitor"),
      render: (visitor) => (
        <div>
          <p className="font-semibold text-foreground">{visitor.visitorName}</p>
          <p className="text-xs text-muted-foreground">{visitor.company}</p>
        </div>
      ),
    },
    { key: "host", label: t("hostLabel"), render: (visitor) => <span className="text-muted-foreground">{visitor.hostName}</span> },
    { key: "arrived", label: t("arrived"), render: (visitor) => <span className="text-xs text-muted-foreground">{formatTime(visitor.checkInTime)}</span> },
    { key: "status", label: t("checkinStatus"), render: () => <StatusPill tone="success">{t("inside")}</StatusPill> },
    {
      key: "action",
      label: t("checkOut"),
      render: (visitor) => (
        <Button
          type="button"
          variant="secondary"
          size="touch"
          onClick={() => handleQuickCheckout(visitor.badgeNumber)}
          disabled={checkoutLoading}
        >
          {t("checkoutVisitor")}
        </Button>
      ),
    },
  ];

  if (issuedBadge) {
    return (
      <section className="mx-auto max-w-xl space-y-6 rounded-2xl border border-border bg-card p-6 text-center shadow-sm sm:p-8">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-lg bg-success/10 text-success-foreground">
          <CheckCircle2 aria-hidden="true" className="h-6 w-6" />
        </div>
        <div>
          <h2 className="text-lg font-semibold text-foreground">{t("checkinComplete")}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{t("badgeDispatched")}</p>
          <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
            <StatusPill tone={gateResult?.status === "WARN" ? "warning" : "success"}>
              {gateResult?.status === "WARN" ? t("warning") : t("pass")}
            </StatusPill>
            {gateResult?.reason && <span className="text-sm text-muted-foreground">{gateResult.reason}</span>}
          </div>
        </div>

        <BadgeCard data={issuedBadge} />

        <div className="flex justify-center pt-2">
          <Button type="button" size="touch" onClick={() => setIssuedBadge(null)}>
            {t("returnToTerminal")}
          </Button>
        </div>
      </section>
    );
  }

  return (
    <div className="space-y-5">
      {gateResult && (
        <section
          aria-live="polite"
          className={`space-y-3 rounded-xl border p-4 ${
            gateResult.status === "BLOCK"
              ? "border-destructive/30 bg-destructive/10"
              : gateResult.status === "WARN"
                ? "border-warning/30 bg-warning/10"
                : "border-success/30 bg-success/10"
          }`}
        >
          <div className="flex flex-wrap items-start gap-3">
            <StatusPill tone={gateResult.status === "BLOCK" ? "danger" : gateResult.status === "WARN" ? "warning" : "success"}>
              {gateResult.status === "BLOCK" ? t("block") : gateResult.status === "PASS" ? t("pass") : t("warning")}
            </StatusPill>
            <p className="min-w-0 flex-1 break-words text-sm text-foreground">{gateResult.reason}</p>
            {gateResult.status === "BLOCK" && gateResult.invitationId && (
              <Button
                type="button"
                variant="secondary"
                size="touch"
                disabled={loadingId === gateResult.invitationId}
                onClick={() => void handleCheckIn(gateResult.invitationId!)}
              >
                {loadingId === gateResult.invitationId ? <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" /> : t("retryCheckin")}
              </Button>
            )}
          </div>
          {gateResult.status === "WARN" &&
            canOverrideCompliance &&
            gateResult.invitationId &&
            gateResult.reason.startsWith("Contractor access denied:") && (
              <form onSubmit={submitComplianceOverride} className="space-y-3 border-t border-border pt-3">
                <p className="text-sm text-foreground">{t("overrideWarning")}</p>
                <label htmlFor="compliance-override-reason" className="block text-sm font-medium text-foreground">
                  {t("overrideReasonLabel")}
                </label>
                <Textarea
                  id="compliance-override-reason"
                  required
                  minLength={5}
                  maxLength={1000}
                  value={overrideReason}
                  onChange={(event) => setOverrideReason(event.target.value)}
                  rows={3}
                />
                <Button
                  type="submit"
                  size="touch"
                  disabled={loadingId === gateResult.invitationId || overrideReason.trim().length < 5}
                >
                  {loadingId === gateResult.invitationId ? t("recordingOverride") : t("recordReasonContinue")}
                </Button>
              </form>
            )}
        </section>
      )}

      <section className="flex flex-col gap-3 rounded-xl border border-border bg-card p-3 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div role="tablist" aria-label={t("tabListLabel")} className="flex flex-wrap gap-2">
          <Button
            id="checkin-arrivals-tab"
            type="button"
            role="tab"
            aria-selected={activeTab === "SCHEDULED"}
            aria-controls="checkin-arrivals-panel"
            tabIndex={activeTab === "SCHEDULED" ? 0 : -1}
            onKeyDown={handleTabKeyDown}
            onClick={() => setActiveTab("SCHEDULED")}
            variant={activeTab === "SCHEDULED" ? "primary" : "secondary"}
            size="touch"
          >
            {t("arrivalsTab", { count: scheduledList.length })}
          </Button>
          <Button
            id="checkin-checkout-tab"
            type="button"
            role="tab"
            aria-selected={activeTab === "CHECKOUT"}
            aria-controls="checkin-checkout-panel"
            tabIndex={activeTab === "CHECKOUT" ? 0 : -1}
            onKeyDown={handleTabKeyDown}
            onClick={() => setActiveTab("CHECKOUT")}
            variant={activeTab === "CHECKOUT" ? "primary" : "secondary"}
            size="touch"
          >
            {t("checkoutTab", { count: activeList.length })}
          </Button>
        </div>
        <Button
          type="button"
          variant="secondary"
          size="touch"
          onClick={() => setIsScannerOpen(true)}
          className="w-full sm:w-auto"
        >
          <QrCode aria-hidden="true" className="h-4 w-4" />
          {t("cameraScanner")}
        </Button>
      </section>

      {activeTab === "SCHEDULED" && (
        <section id="checkin-arrivals-panel" role="tabpanel" aria-labelledby="checkin-arrivals-tab" className="space-y-4">
          <section aria-labelledby="pending-walkins-heading" className="space-y-4 rounded-xl border border-warning/25 bg-warning/10 p-4 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 id="pending-walkins-heading" className="text-sm font-semibold text-foreground">{t("walkinsHeading")}</h2>
                <p className="mt-1 max-w-3xl text-sm text-muted-foreground">{t("walkinsDescription")}</p>
              </div>
              <StatusPill tone={pendingWalkinList.length ? "warning" : "neutral"}>
                {t("waitingCount", { count: pendingWalkinList.length })}
              </StatusPill>
            </div>
            <p className="text-sm text-muted-foreground">
              {walkinApprovalMode === "DESK_OVERRIDE" && canOverrideWalkin
                ? t("walkinDeskOverrideHint")
                : t("walkinHostApprovalHint")}
            </p>
            {pendingWalkinList.length === 0 ? (
              <p className="rounded-xl border border-border bg-card p-4 text-sm text-muted-foreground" role="status">
                {t("noWalkins")}
              </p>
            ) : filteredPendingWalkins.length === 0 ? (
              <p className="rounded-xl border border-border bg-card p-4 text-sm text-muted-foreground" role="status">
                {t("noWalkinsMatch")}
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-3">
                {filteredPendingWalkins.map((item) => (
                  <article key={item.id} className="space-y-3 rounded-xl border border-border bg-card p-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="break-words font-semibold text-foreground">{item.visitorName}</p>
                        <p className="break-words text-sm text-muted-foreground">{item.company} · {t("hostLabel")}: {item.hostName}</p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusPill tone="warning">{t("pendingHost")}</StatusPill>
                        {item.escalatedAt && <StatusPill tone="danger">{t("escalated")}</StatusPill>}
                      </div>
                    </div>
                    {walkinApprovalMode === "DESK_OVERRIDE" && canOverrideWalkin && (
                      <Button
                        type="button"
                        variant="secondary"
                        size="touch"
                        className="w-full sm:w-auto"
                        onClick={() => {
                          setWalkinOverrideTarget(item);
                          setWalkinOverrideReason("");
                        }}
                      >
                        {t("approveOnHostBehalf")}
                      </Button>
                    )}
                  </article>
                ))}
              </div>
            )}
          </section>

          <section className="space-y-4 rounded-xl border border-border bg-card p-4 shadow-sm sm:p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <label htmlFor="scheduled-search" className="relative block w-full sm:max-w-md">
                <span className="sr-only">{t("filterScheduled")}</span>
                <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="scheduled-search"
                  type="search"
                  placeholder={t("filterScheduled")}
                  value={searchFilter}
                  onChange={(event) => setSearchFilter(event.target.value)}
                  className="h-10 pl-10 text-sm"
                />
              </label>
              <p className="text-sm text-muted-foreground" aria-live="polite">
                {t("appointmentsReady", { count: filteredScheduled.length })}
              </p>
            </div>

            {filteredScheduled.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border bg-muted/40 px-5 py-10 text-center" role="status">
                <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-primary/10 text-primary">
                  <Clock3 aria-hidden="true" className="h-5 w-5" />
                </div>
                <p className="font-semibold text-foreground">
                  {scheduledList.length === 0 ? t("noScheduled") : t("noScheduledMatch")}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                {filteredScheduled.map((item) => (
                  <article
                    key={item.id}
                    className="flex min-w-0 flex-col gap-4 rounded-xl border border-border bg-card p-4 shadow-sm motion-safe:transition motion-safe:duration-200 hover:-translate-y-px hover:bg-accent sm:p-5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="break-words text-base font-semibold text-foreground">{item.visitorName}</h3>
                          <StatusPill tone={item.isBlacklisted ? "danger" : "success"}>
                            {item.isBlacklisted ? t("block") : t("pass")}
                          </StatusPill>
                        </div>
                        <p className="break-words text-sm text-muted-foreground">{item.company}</p>
                        <span className="inline-flex rounded-full bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary">
                          {item.typeName}
                        </span>
                      </div>
                      <span className="rounded-lg bg-muted px-3 py-2 font-mono text-sm font-semibold text-foreground">
                        {item.time}
                      </span>
                    </div>

                    {item.isBlacklisted && (
                      <p role="alert" className="break-words rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
                        {t("blocked", { reason: item.blacklistReason || t("securityWatchlist") })}
                      </p>
                    )}

                    <dl className="grid grid-cols-1 gap-3 rounded-xl bg-muted/60 p-3 text-sm sm:grid-cols-2">
                      <div className="flex min-w-0 items-start gap-2">
                        <UserRound aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                        <div className="min-w-0">
                          <dt className="text-xs text-muted-foreground">{t("hostLabel")}</dt>
                          <dd className="break-words font-medium text-foreground">{item.hostName}</dd>
                        </div>
                      </div>
                      <div className="flex min-w-0 items-start gap-2">
                        <MapPin aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                        <div className="min-w-0">
                          <dt className="text-xs text-muted-foreground">{t("meetingRoom")}</dt>
                          <dd className="break-words font-medium text-foreground">{item.room}</dd>
                        </div>
                      </div>
                      <div className="min-w-0 sm:col-span-2">
                        <dt className="text-xs text-muted-foreground">{t("purpose")}</dt>
                        <dd className="break-words font-medium text-foreground">{item.purpose}</dd>
                      </div>
                    </dl>

                    <VehicleCaptureFields
                      enabled={Boolean(vehicleEnabledByInvitation[item.id])}
                      onEnabledChange={(enabled) => setVehicleEnabledByInvitation((current) => ({ ...current, [item.id]: enabled }))}
                      value={vehicleByInvitation[item.id] ?? null}
                      onChange={(vehicle) => setVehicleByInvitation((current) => ({ ...current, [item.id]: vehicle }))}
                      savedVehicles={item.vehicles ?? []}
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

                    <div className="flex flex-col gap-3 border-t border-border pt-3 sm:flex-row sm:items-end sm:justify-between">
                      <p className="break-all font-mono text-xs text-muted-foreground">{item.token}</p>
                      <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-center">
                        {item.vehicleId && (
                          <Select
                            value={parkingSlotByInvitation[item.id] || "__none"}
                            onValueChange={(value) => setParkingSlotByInvitation((current) => ({
                              ...current,
                              [item.id]: value === "__none" ? "" : value,
                            }))}
                          >
                            <SelectTrigger aria-label={t("parkingSlotFor", { name: item.visitorName })} className="h-10 min-w-36 text-sm">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="__none">{t("noParking")}</SelectItem>
                              {parkingSlots.filter((slot) =>
                                slot.type === (item.vehicleType === "BIKE" ? "BIKE" : item.vehicleType === "EV" ? "EV" : "CAR") ||
                                slot.type === "RESERVED" ||
                                slot.type === "VIP"
                              ).map((slot) => (
                                <SelectItem key={slot.id} value={slot.id}>{slot.label}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        )}
                        <Button
                          type="button"
                          size="touch"
                          disabled={loadingId === item.id || item.isBlacklisted}
                          onClick={() => void handleCheckIn(item.id)}
                          className="w-full sm:w-auto"
                        >
                          {loadingId === item.id ? (
                            <>
                              <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
                              {t("processing")}
                            </>
                          ) : (
                            <>
                              <CheckCircle2 aria-hidden="true" className="h-4 w-4" />
                              {t("checkinAction")}
                            </>
                          )}
                        </Button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        </section>
      )}

      {activeTab === "CHECKOUT" && (
        <section id="checkin-checkout-panel" role="tabpanel" aria-labelledby="checkin-checkout-tab" className="space-y-6">
          <section className="space-y-4 rounded-xl border border-border bg-card p-5 shadow-sm sm:p-6">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <LogOut aria-hidden="true" className="h-4 w-4 text-destructive" />
              {t("checkoutHeading")}
            </h2>
            <div className="flex max-w-xl flex-col gap-2 sm:flex-row">
              <Input
                type="text"
                aria-label={t("badge")}
                placeholder={t("badgePlaceholder")}
                value={checkoutBadgeInput}
                onChange={(event) => setCheckoutBadgeInput(event.target.value)}
                onKeyDown={(event) => event.key === "Enter" && void handleQuickCheckout(checkoutBadgeInput)}
                className="h-10 min-w-0 flex-1 text-sm"
              />
              <Button
                type="button"
                size="touch"
                onClick={() => void handleQuickCheckout(checkoutBadgeInput)}
                disabled={checkoutLoading || !checkoutBadgeInput}
                className="w-full sm:w-auto"
              >
                {checkoutLoading ? <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" /> : t("checkOut")}
              </Button>
            </div>

            {checkoutSuccess && (
              <p role="status" className="rounded-xl bg-success/10 p-3 text-sm font-medium text-success-foreground">
                {checkoutSuccess}
              </p>
            )}
          </section>

          <section className="space-y-3">
            <div>
              <h2 className="text-lg font-semibold text-foreground">{t("activeVisitors")}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{t("activeBadges", { count: activeList.length })}</p>
            </div>
            <DataTable
              rows={filteredActive}
              columns={activeColumns}
              getRowKey={(visitor) => visitor.id}
              renderMobileCard={(visitor) => (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="break-words font-semibold text-foreground">{visitor.visitorName}</p>
                      <p className="break-words text-sm text-muted-foreground">{visitor.company} · {t("hostLabel")}: {visitor.hostName}</p>
                    </div>
                    <StatusPill tone="success">{t("inside")}</StatusPill>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-sm text-primary">{visitor.badgeNumber}</span>
                    <span className="text-xs text-muted-foreground">{t("arrived")}: {formatTime(visitor.checkInTime)}</span>
                  </div>
                  <Button
                    type="button"
                    variant="secondary"
                    size="touch"
                    onClick={() => void handleQuickCheckout(visitor.badgeNumber)}
                    disabled={checkoutLoading}
                    className="w-full"
                  >
                    {t("checkoutVisitor")}
                  </Button>
                </div>
              )}
              searchValue={checkoutSearch}
              onSearchChange={setCheckoutSearch}
              searchPlaceholder={t("searchActive")}
              pageSize={8}
              emptyTitle={activeList.length ? t("noActiveMatch") : t("noCheckedIn")}
              emptyDescription={activeList.length ? t("tryAnotherSearch") : t("checkedInAppear")}
            />
          </section>
        </section>
      )}

      <QRScannerModal
        isOpen={isScannerOpen}
        onClose={() => setIsScannerOpen(false)}
        onVerified={(data) => {
          setGateResult({
            status: data.isPreRegistered ? "PASS" : "WARN",
            reason: data.isPreRegistered ? t("passVerified") : t("preregistrationIncomplete"),
          });
          void handleCheckIn(data.invitationId);
        }}
      />
      <ConfirmDialog
        isOpen={Boolean(walkinOverrideTarget)}
        onClose={() => {
          setWalkinOverrideTarget(null);
          setWalkinOverrideReason("");
        }}
        onConfirm={submitWalkinOverride}
        title={t("walkinConfirmTitle")}
        description={t("walkinConfirmDescription")}
        confirmLabel={t("approveAndCheckIn")}
        variant="warning"
        isLoading={walkinOverrideLoading}
        confirmDisabled={walkinOverrideReason.trim().length < 10}
      >
        <label htmlFor="walkin-override-reason" className="mb-1 block text-sm font-medium text-foreground">
          {t("walkinReasonLabel")}
        </label>
        <Textarea
          id="walkin-override-reason"
          required
          minLength={10}
          maxLength={500}
          rows={4}
          value={walkinOverrideReason}
          onChange={(event) => setWalkinOverrideReason(event.target.value)}
        />
      </ConfirmDialog>
    </div>
  );
}
