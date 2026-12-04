"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import {
  CalendarDays,
  ClipboardList,
  Download,
  FileText,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { getVisitorDocumentExpiryState } from "@/lib/visitor-profile";
import { NextStepHint } from "@/components/ui/NextStepHint";
import { StatusPill } from "@/components/ui/StatusPill";
import { UserAvatar } from "@/components/ui/UserAvatar";
import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import { VisitorStatusPill } from "@/components/ui/VisitorStatusPill";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/Dialog";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

type VisitorProfile = {
  id: string;
  name: string;
  email: string;
  phone: string;
  company: string | null;
  avatarUrl: string | null;
  visitorType: { name: string; badgeColor: string } | null;
  isBlacklisted: boolean;
  blacklistReason: string | null;
  isVip: boolean;
  isRegularVendor: boolean;
  idProofType: string | null;
  idProofNumber: string | null;
  createdAt: string;
  checkIns: Array<{
    id: string;
    checkInTime: string;
    checkOutTime: string | null;
    status: string;
    badgeNumber: string | null;
    hostName: string;
    officeName: string | null;
    feedback: Array<{
      id: string;
      npsScore: number;
      csatScore: number | null;
      comment: string | null;
      createdAt: string;
    }>;
  }>;
  invitations: Array<{
    id: string;
    scheduledDate: string;
    startTime: string;
    endTime: string;
    purpose: string;
    status: string;
    hostName: string;
    meetingRoom: string | null;
    preRegistration: { status: string; completeness: number } | null;
    groupMembers: Array<{ id: string; name: string }>;
  }>;
  documents: Array<{
    id: string;
    title: string;
    docType: string;
    status: string;
    expiryDate: string | null;
    createdAt: string;
  }>;
  vehicles: Array<{
    id: string;
    plateDisplay: string;
    type: string;
    make: string | null;
    color: string | null;
    assignments: Array<{
      id: string;
      status: string;
      reservedFrom: string;
      reservedUntil: string;
      slotCode: string;
      lotName: string;
    }>;
    events: Array<{ id: string; type: string; gate: string | null; at: string }>;
  }>;
  contractorPermits: Array<{
    id: string;
    validFrom: string;
    validUntil: string;
    isActive: boolean;
    vehiclePlate: string;
  }>;
  contractorWorkers: Array<{
    id: string;
    status: string;
    trade: string | null;
    permitValidFrom: string | null;
    permitValidUntil: string | null;
  }>;
};

type VisitorNote = { id: string; content: string; createdAt: string; authorName: string };
type AuditEvent = { id: string; action: string; createdAt: string; userName: string };
type TabKey = "overview" | "visits" | "documents" | "activity" | "badges";

const tabKeys: TabKey[] = [
  "overview",
  "visits",
  "documents",
  "activity",
  "badges",
];

function displayDate(value: string, locale: string) {
  return new Date(value).toLocaleString(locale);
}

function formatStatus(value: string) {
  return value.replaceAll("_", " ");
}


function Panel({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <Card className={`rounded-xl bg-card shadow-sm ${className}`}>
      <CardContent className="p-4 sm:p-5">{children}</CardContent>
    </Card>
  );
}

function EmptyState({ children }: { children: ReactNode }) {
  return (
    <p role="status" className="rounded-lg border border-dashed border-border bg-muted/40 px-4 py-8 text-center text-sm text-muted-foreground">
      {children}
    </p>
  );
}

export function VisitorProfileClient({
  visitor,
  notes: initialNotes,
  auditEvents,
  duplicateCandidates,
  permissions,
}: {
  visitor: VisitorProfile;
  notes: VisitorNote[];
  auditEvents: AuditEvent[];
  duplicateCandidates: Array<{ id: string; name: string; company: string | null }>;
  permissions: {
    canManageVisitor: boolean;
    canMergeVisitor: boolean;
    canManageBlacklist: boolean;
    canEraseVisitor: boolean;
    canReadDocuments: boolean;
    canReadFeedback: boolean;
    canReadVehicles: boolean;
    canReadContractors: boolean;
    canReadInvitations: boolean;
    canInvite: boolean;
    canCheckIn: boolean;
    canReadAudit: boolean;
  };
}) {
  const router = useRouter();
  const t = useTranslations("visitorProfile");
  const locale = useLocale();
  const statusLabels: Record<string, string> = {
    CHECKED_IN: t("states.checkedIn"), CHECKED_OUT: t("states.checkedOut"), OVERSTAYED: t("states.overstayed"),
    PENDING: t("states.pending"), APPROVED: t("states.approved"), REJECTED: t("states.rejected"), CANCELLED: t("states.cancelled"),
    COMPLETED: t("states.completed"), EXPIRED: t("states.expired"), EXPIRING: t("states.expiringSoon"), VALID: t("states.valid"),
    INVITED: t("states.invited"), PREREGISTERED: t("states.preRegistered"), NO_SHOW: t("states.noShow"), NOT_STARTED: t("states.notStarted"),
    IN_PROGRESS: t("states.inProgress"), SUBMITTED: t("states.submitted"), ACTIVE: t("states.active"), INACTIVE: t("states.inactive"),
    SUSPENDED: t("states.suspended"), BLOCKED: t("states.blocked"), RESERVED: t("states.reserved"), OCCUPIED: t("states.occupied"), RELEASED: t("states.released"),
  };
  const localizedStatus = (value: string) => statusLabels[value.toUpperCase()] ?? formatStatus(value);
  const [activeTab, setActiveTab] = useState<TabKey>("overview");
  const [visitSearch, setVisitSearch] = useState("");
  const tabLabels: Record<TabKey, string> = {
    overview: t("tabs.overview"),
    visits: t("tabs.visits"),
    documents: t("tabs.documents"),
    activity: t("tabs.activity"),
    badges: t("tabs.badges"),
  };
  const [notes, setNotes] = useState(initialNotes);
  const [noteText, setNoteText] = useState("");
  const [savingNote, setSavingNote] = useState(false);
  const [modal, setModal] = useState<"blacklist" | "erase" | "merge" | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [mergeTarget, setMergeTarget] = useState("");
  const visitColumns: DataTableColumn<VisitorProfile["checkIns"][number]>[] = [
    { key: "visit", label: t("fields.date"), sortValue: (visit) => visit.checkInTime, render: (visit) => <time dateTime={visit.checkInTime}>{displayDate(visit.checkInTime, locale)}</time> },
    { key: "host", label: t("fields.host"), sortValue: (visit) => visit.hostName, render: (visit) => <span className="whitespace-nowrap">{visit.hostName}</span> },
    { key: "status", label: t("fields.status"), sortValue: (visit) => visit.status, render: (visit) => <VisitorStatusPill status={visit.status} label={localizedStatus(visit.status)} /> },
    { key: "badge", label: t("fields.badge"), render: (visit) => visit.badgeNumber ? <span className="font-mono tabular-nums">{visit.badgeNumber}</span> : null },
    { key: "checkout", label: t("fields.checkedOut"), sortValue: (visit) => visit.checkOutTime ?? "", render: (visit) => visit.checkOutTime ? <time dateTime={visit.checkOutTime}>{displayDate(visit.checkOutTime, locale)}</time> : <span className="text-muted-foreground">—</span> },
  ];
  const filteredVisitHistory = visitor.checkIns.filter((visit) => `${visit.hostName} ${visit.status} ${visit.badgeNumber ?? ""} ${visit.checkInTime}`.toLocaleLowerCase().includes(visitSearch.toLocaleLowerCase()));

  const currentVisitStatus = visitor.checkIns[0]?.status ?? "CHECKED_OUT";
  const currentlyInside = currentVisitStatus === "CHECKED_IN" || currentVisitStatus === "OVERSTAYED";
  const feedback = visitor.checkIns.flatMap((checkIn) =>
    checkIn.feedback.map((entry) => ({ ...entry, checkInId: checkIn.id }))
  );

  const updateBlacklist = async () => {
    setBusy(true);
    try {
      const response = await fetch(`/api/visitors/${visitor.id}/blacklist`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          isBlacklisted: !visitor.isBlacklisted,
          ...(visitor.isBlacklisted ? {} : { reason }),
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || t("errors.updateBlacklist"));
      toast.success(visitor.isBlacklisted ? t("messages.removedBlacklist") : t("messages.addedBlacklist"));
      setModal(null);
      setReason("");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("errors.updateBlacklist"));
    } finally {
      setBusy(false);
    }
  };

  const updateVip = async () => {
    setBusy(true);
    try {
      const response = await fetch(`/api/visitors/${visitor.id}/vip`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isVip: !visitor.isVip }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || t("errors.updateVip"));
      toast.success(result.data.isVip ? t("messages.markedVip") : t("messages.removedVip"));
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("errors.updateVip"));
    } finally {
      setBusy(false);
    }
  };

  const addNote = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const content = noteText.trim();
    if (!content) return;
    setSavingNote(true);
    try {
      const response = await fetch(`/api/visitors/${visitor.id}/notes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || t("errors.saveNote"));
      setNotes((current) => [
        {
          id: result.data.id,
          content: result.data.content,
          createdAt: result.data.createdAt,
          authorName: result.data.author?.name || t("you"),
        },
        ...current,
      ]);
      setNoteText("");
      toast.success(t("messages.noteAdded"));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("errors.saveNote"));
    } finally {
      setSavingNote(false);
    }
  };

  const mergeVisitor = async () => {
    if (!mergeTarget) return;
    setBusy(true);
    try {
      const response = await fetch(`/api/visitors/${visitor.id}/merge`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetVisitorId: mergeTarget }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || t("errors.mergeVisitors"));
      toast.success(t("messages.visitorsMerged"));
      router.push(`/visitors/${result.data.visitorId}`);
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("errors.mergeVisitors"));
    } finally {
      setBusy(false);
    }
  };

  const eraseVisitor = async () => {
    setBusy(true);
    try {
      const response = await fetch("/api/privacy/erase", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ visitorId: visitor.id, reason: reason.trim() || undefined }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || t("errors.eraseVisitor"));
      toast.success(t("messages.visitorErased"));
      router.push("/visitors");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("errors.eraseVisitor"));
    } finally {
      setBusy(false);
    }
  };

  const closeModal = () => {
    setModal(null);
    setReason("");
  };

  const dialogTitle = modal === "blacklist"
    ? visitor.isBlacklisted ? t("dialog.removeBlacklistTitle") : t("dialog.blacklistTitle")
    : modal === "erase"
      ? t("dialog.eraseTitle")
      : t("dialog.mergeTitle");
  const dialogDescription = modal === "blacklist"
    ? t("dialog.blacklistDescription")
    : modal === "erase"
      ? t("dialog.eraseDescription")
      : t("dialog.mergeDescription");

  return (
    <div className="space-y-5">
      <Panel>
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          <UserAvatar name={visitor.name} src={visitor.avatarUrl ?? undefined} size="lg" seed={visitor.id} className="h-20 w-20 text-2xl" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-2xl font-semibold tracking-tight text-foreground">{visitor.name}</h2>
              {visitor.visitorType?.name && <StatusPill tone="info">{visitor.visitorType.name}</StatusPill>}
              <VisitorStatusPill status={currentVisitStatus} label={currentVisitStatus === "OVERSTAYED" ? t("states.overstayed") : currentlyInside ? t("states.checkedIn") : t("states.notOnSite")} />
              {visitor.isVip && <VisitorStatusPill status="VIP" label={t("states.vip")} />}
              {visitor.isBlacklisted && <VisitorStatusPill status="WATCHLISTED" label={t("states.blacklisted")} />}
              {visitor.isRegularVendor && <VisitorStatusPill status="REGULAR_VENDOR" label={t("states.regularVendor")} />}
            </div>
            {visitor.company && <p className="mt-1 text-sm text-muted-foreground">{visitor.company}</p>}
            <p className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-sm text-foreground">
              <span className="break-all">{visitor.email}</span><span className="tabular-nums">{visitor.phone}</span>
            </p>
            {visitor.isBlacklisted && visitor.blacklistReason && (
              <p className="mt-2 text-sm text-destructive">{t("blacklistReason", { reason: visitor.blacklistReason })}</p>
            )}
          </div>
        </div>
        <div className="sticky top-16 z-20 mt-5 flex flex-wrap gap-2 border-t border-border bg-card/95 pt-4 backdrop-blur supports-[backdrop-filter]:bg-card/80">
          {permissions.canInvite && (
            <Button asChild size="md">
              <Link href={`/invitations/new?visitorId=${encodeURIComponent(visitor.id)}`}>{t("actions.inviteAgain")}</Link>
            </Button>
          )}
          {permissions.canCheckIn && (
            <Button asChild variant="outline" size="md">
              <Link href={`/visitors/new?visitorId=${encodeURIComponent(visitor.id)}`}>{t("actions.checkIn")}</Link>
            </Button>
          )}
          {permissions.canManageBlacklist && (
            <Button type="button" variant="outline" size="md" onClick={() => setModal("blacklist")}>
              {visitor.isBlacklisted ? <ShieldCheck aria-hidden="true" /> : <ShieldAlert aria-hidden="true" />}
              {visitor.isBlacklisted ? t("actions.unblacklist") : t("actions.blacklist")}
            </Button>
          )}
          {permissions.canManageVisitor && (
            <Button type="button" variant="outline" size="md" disabled={busy} onClick={updateVip}>
              {visitor.isVip ? t("actions.removeVip") : t("actions.markVip")}
            </Button>
          )}
          <Button asChild variant="outline" size="md">
            <a href={`/api/privacy/export?visitorId=${encodeURIComponent(visitor.id)}&format=json`}>
              <Download aria-hidden="true" />{t("actions.exportData")}
            </a>
          </Button>
          {permissions.canEraseVisitor && (
            <Button type="button" variant="outline" size="md" onClick={() => setModal("erase")}>{t("actions.erasePersonalData")}</Button>
          )}
        </div>
      </Panel>

      {currentlyInside ? (
        <NextStepHint title={t("nextStep.title")} href="/checkin" actionLabel={t("nextStep.openDesk")}>
          {t("nextStep.insideDescription")}
        </NextStepHint>
      ) : permissions.canInvite ? (
        <NextStepHint
          title={t("nextStep.title")}
          href={`/invitations/new?visitorId=${encodeURIComponent(visitor.id)}`}
          actionLabel={t("nextStep.createInvitation")}
        >
          {t("nextStep.inviteDescription")}
        </NextStepHint>
      ) : (
        <NextStepHint title={t("nextStep.title")}>{t("nextStep.noPermissionDescription")}</NextStepHint>
      )}

      <div role="tablist" aria-label={t("tabs.label")} className="flex gap-1 overflow-x-auto rounded-xl border border-border bg-muted/50 p-1">
        {tabKeys.map((tab) => (
          <Button
            key={tab}
            id={`visitor-tab-${tab}`}
            type="button"
            role="tab"
            aria-selected={activeTab === tab}
            aria-controls={`visitor-panel-${tab}`}
            onClick={() => setActiveTab(tab)}
            variant="ghost"
            size="md"
            className={`shrink-0 rounded-lg focus-visible:ring-2 focus-visible:ring-ring ${activeTab === tab ? "bg-primary text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground" : "text-muted-foreground"}`}
          >
            {tabLabels[tab]}
          </Button>
        ))}
      </div>

      <div id={`visitor-panel-${activeTab}`} role="tabpanel" aria-labelledby={`visitor-tab-${activeTab}`} tabIndex={0} className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        {activeTab === "overview" && (
          <div className="grid gap-4 lg:grid-cols-2">
            <Panel>
              <h2 className="mb-4 text-base font-semibold text-foreground">{t("sections.personalInformation")}</h2>
              <dl className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
                <Info label={t("fields.email")} value={visitor.email} />
                <Info label={t("fields.phone")} value={visitor.phone} />
                {visitor.company && <Info label={t("fields.company")} value={visitor.company} />}
                {visitor.visitorType?.name && <Info label={t("fields.visitorType")} value={visitor.visitorType.name} />}
                {visitor.idProofType && <Info label={t("fields.idProof")} value={visitor.idProofType} />}
                {visitor.idProofNumber && <Info label={t("fields.idNumber")} value={visitor.idProofNumber} />}
                <Info label={t("fields.profileCreated")} value={displayDate(visitor.createdAt, locale)} />
              </dl>
            </Panel>
            <Panel>
              <h2 className="mb-4 text-base font-semibold text-foreground">{t("sections.recentActivity")}</h2>
              {visitor.checkIns.length === 0 ? <EmptyState>{t("empty.noVisits")}</EmptyState> : (
                <ul className="space-y-4">
                  {visitor.checkIns.slice(0, 4).map((visit) => (
                    <li key={visit.id} className="border-l-2 border-primary pl-3">
                      <p className="font-semibold text-foreground">{displayDate(visit.checkInTime, locale)}</p>
                      <p className="mt-1 text-sm text-muted-foreground">{visit.hostName}{visit.officeName ? ` · ${visit.officeName}` : ""}</p>
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <VisitorStatusPill status={visit.status} label={localizedStatus(visit.status)} />
                        {visit.badgeNumber && <span className="text-xs text-muted-foreground">{t("badgeNumber", { number: visit.badgeNumber })}</span>}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
            {permissions.canMergeVisitor && (
              <Panel className="lg:col-span-2">
                <h2 className="mb-2 text-base font-semibold text-foreground">{t("sections.mergeDuplicate")}</h2>
                <p className="mb-4 text-sm text-muted-foreground">{t("mergeDescription")}</p>
                {duplicateCandidates.length ? (
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                    <div className="min-w-0 flex-1 space-y-2">
                      <Label id="merge-target-label" htmlFor="merge-target">{t("fields.matchingVisitor")}</Label>
                      <Select value={mergeTarget} onValueChange={setMergeTarget}>
                        <SelectTrigger id="merge-target" aria-labelledby="merge-target-label" className="min-h-10">
                          <SelectValue placeholder={t("actions.selectVisitor")} />
                        </SelectTrigger>
                        <SelectContent>
                          {duplicateCandidates.map((candidate) => (
                            <SelectItem key={candidate.id} value={candidate.id}>
                              {candidate.name}{candidate.company ? ` · ${candidate.company}` : ""}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <Button type="button" variant="outline" size="md" disabled={!mergeTarget || busy} onClick={() => setModal("merge")}>
                      {t("actions.mergeSelected")}
                    </Button>
                  </div>
                ) : <p className="text-sm text-muted-foreground">{t("empty.noDuplicateCandidates")}</p>}
              </Panel>
            )}
          </div>
        )}

        {activeTab === "visits" && (
          <Panel>
            <h2 className="mb-4 text-base font-semibold text-foreground">{t("sections.visitTimeline")}</h2>
            <DataTable rows={filteredVisitHistory} columns={visitColumns} getRowKey={(visit) => visit.id} renderMobileCard={(visit) => <div className="space-y-2"><time className="font-semibold" dateTime={visit.checkInTime}>{displayDate(visit.checkInTime, locale)}</time><p className="text-sm text-muted-foreground">{visit.hostName}</p><VisitorStatusPill status={visit.status} label={localizedStatus(visit.status)} /></div>} searchValue={visitSearch} onSearchChange={setVisitSearch} onClearFilters={() => setVisitSearch("")} caption={t("visitHistoryCaption")} emptyTitle={t("empty.noCheckIns")} emptyDescription={t("empty.noCheckIns")} noResultsTitle={t("empty.noVisitMatches")} noResultsDescription={t("empty.noVisitMatches")} urlState pageSize={10} />
          </Panel>
        )}

        {activeTab === "visits" && (
          <Panel>
            <h2 className="mb-4 text-base font-semibold text-foreground">{t("sections.invitations")}</h2>
            {!permissions.canReadInvitations ? <EmptyState>{t("permissions.invitations")}</EmptyState> : visitor.invitations.length === 0 ? <EmptyState>{t("empty.noInvitations")}</EmptyState> : (
              <ul className="space-y-3">
                {visitor.invitations.map((invitation) => (
                  <li key={invitation.id} className="rounded-lg border border-border bg-card/60 p-4">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0">
                        <p className="font-semibold text-foreground">{displayDate(invitation.scheduledDate, locale)} · {invitation.startTime}–{invitation.endTime}</p>
                        <p className="mt-1 text-sm text-foreground">{invitation.purpose}</p>
                        <p className="mt-1 text-xs text-muted-foreground">{invitation.hostName}{invitation.meetingRoom ? ` · ${invitation.meetingRoom}` : ""}</p>
                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          <VisitorStatusPill status={invitation.status} label={localizedStatus(invitation.status)} />
                        </div>
                        {invitation.preRegistration && (
                          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                            <span>{t("preRegistration")}</span>
                            <VisitorStatusPill status={invitation.preRegistration.status} label={localizedStatus(invitation.preRegistration.status)} />
                            <span>{t("completeness", { completeness: invitation.preRegistration.completeness })}</span>
                          </div>
                        )}
                        {invitation.groupMembers.length > 1 && <p className="mt-1 text-xs text-muted-foreground">{t("groupMembers", { members: invitation.groupMembers.map((member) => member.name).join(", ") })}</p>}
                      </div>
                      <Button asChild variant="outline" size="sm" className="shrink-0">
                        <Link href={`/invitations/${invitation.id}`}>
                          <CalendarDays aria-hidden="true" />{t("actions.viewInvitation")}
                        </Link>
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        )}

        {activeTab === "documents" && (
          <Panel>
            <h2 className="mb-4 text-base font-semibold text-foreground">{t("sections.documents")}</h2>
            <section aria-label={t("fields.idProof")} className="mb-4 rounded-lg border border-border bg-muted/30 p-4">
              <h3 className="text-sm font-medium text-foreground">{t("fields.idProof")}</h3>
              {visitor.idProofType ? <p className="mt-1 text-sm text-muted-foreground">{visitor.idProofType}{visitor.idProofNumber ? ` · ${visitor.idProofNumber}` : ""}</p> : <p className="mt-1 text-sm text-warning">{t("notOnFile")}</p>}
            </section>
            {!permissions.canReadDocuments ? <EmptyState>{t("permissions.documents")}</EmptyState> : visitor.documents.length === 0 ? <EmptyState>{t("empty.noDocuments")}</EmptyState> : (
              <ul className="space-y-3">
                {visitor.documents.map((document) => {
                  const expiryState = getVisitorDocumentExpiryState(
                    document.expiryDate ? new Date(document.expiryDate) : null
                  );
                  return (
                    <li key={document.id} className="flex flex-col gap-3 rounded-lg border border-border bg-card/60 p-4 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex min-w-0 items-start gap-3">
                        <FileText aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
                        <div className="min-w-0">
                          <p className="font-semibold text-foreground">{document.title}</p>
                          <p className="text-xs text-muted-foreground">{formatStatus(document.docType)}</p>
                          <p className="mt-1 text-xs text-muted-foreground">
                            {document.expiryDate ? t("expiryDate", { date: displayDate(document.expiryDate, locale) }) : t("noExpiryDate")}
                          </p>
                        </div>
                      </div>
                      <StatusPill tone={expiryState === "EXPIRED" ? "danger" : expiryState === "EXPIRING" ? "warning" : "success"}>
                        {localizedStatus(expiryState === "VALID" ? document.status : expiryState)}
                      </StatusPill>
                    </li>
                  );
                })}
              </ul>
            )}
            {permissions.canReadContractors && visitor.contractorPermits.length > 0 && (
              <div className="mt-5 border-t border-border pt-4">
                <h3 className="mb-3 text-sm font-semibold text-foreground">{t("sections.contractorPermits")}</h3>
                <ul className="space-y-2">
                  {visitor.contractorPermits.map((permit) => {
                    const expired = new Date(permit.validUntil).getTime() < Date.now();
                    return (
                      <li key={permit.id} className="flex flex-col gap-2 rounded-lg border border-border bg-card/60 p-3 text-sm sm:flex-row sm:items-center sm:justify-between">
                        <span className="text-foreground">{permit.vehiclePlate} · {displayDate(permit.validFrom, locale)} – {displayDate(permit.validUntil, locale)}</span>
                        <StatusPill tone={expired || !permit.isActive ? "danger" : "success"}>
                          {expired ? t("states.expired") : permit.isActive ? t("states.active") : t("states.inactive")}
                        </StatusPill>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </Panel>
        )}

        {activeTab === "badges" && (
          <Panel>
            <h2 className="mb-4 text-base font-semibold text-foreground">{t("sections.badges")}</h2>
            {visitor.checkIns.filter((visit) => visit.badgeNumber).length === 0 ? <EmptyState>{t("empty.noBadges")}</EmptyState> : (
              <ul className="space-y-3">{visitor.checkIns.filter((visit) => visit.badgeNumber).map((visit) => (
                <li key={visit.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border p-4">
                  <div><p className="font-mono font-semibold tabular-nums text-foreground">{visit.badgeNumber}</p><p className="mt-1 text-sm text-muted-foreground">{displayDate(visit.checkInTime, locale)}</p><VisitorStatusPill status={visit.status} label={localizedStatus(visit.status)} /></div>
                  <Button asChild variant="outline"><Link href={`/badge/${visit.id}`}><Download aria-hidden="true" />{t("actions.viewBadge")}</Link></Button>
                </li>
              ))}</ul>
            )}
          </Panel>
        )}

        {activeTab === "activity" && (
          <Panel>
            <h2 className="mb-4 text-base font-semibold text-foreground">{t("sections.feedback")}</h2>
            {!permissions.canReadFeedback ? <EmptyState>{t("permissions.feedback")}</EmptyState> : feedback.length === 0 ? <EmptyState>{t("empty.noFeedback")}</EmptyState> : (
              <ul className="space-y-3">
                {feedback.map((entry) => (
                  <li key={entry.id} className="rounded-lg border border-border bg-card/60 p-4">
                    <p className="font-semibold text-foreground">{t("feedbackScores", { nps: entry.npsScore, csat: entry.csatScore === null ? "" : ` · ${t("csatScore", { score: entry.csatScore })}` })}</p>
                    {entry.comment && <p className="mt-2 whitespace-pre-wrap text-sm text-muted-foreground">{entry.comment}</p>}
                    <p className="mt-2 text-xs text-muted-foreground">{displayDate(entry.createdAt, locale)}</p>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        )}

        {activeTab === "activity" && (
          <Panel>
            <div className="mb-4 flex items-center gap-2">
              <ClipboardList aria-hidden="true" className="h-5 w-5 text-primary" />
              <h2 className="text-base font-semibold text-foreground">{t("sections.internalNotes")}</h2>
            </div>
            {permissions.canManageVisitor && (
              <form onSubmit={addNote} className="mb-5 space-y-3">
                <Label htmlFor="visitor-note">{t("fields.addNote")}</Label>
                <Textarea
                  id="visitor-note"
                  value={noteText}
                  onChange={(event) => setNoteText(event.target.value)}
                  maxLength={5000}
                  rows={3}
                  placeholder={t("actions.notePlaceholder")}
                  className="min-h-24"
                />
                <div className="flex justify-end">
                  <Button type="submit" disabled={savingNote || !noteText.trim()}>
                    {savingNote ? t("actions.saving") : t("actions.addNote")}
                  </Button>
                </div>
              </form>
            )}
            {notes.length === 0 ? <EmptyState>{t("empty.noNotes")}</EmptyState> : (
              <ul className="space-y-3">
                {notes.map((note) => (
                  <li key={note.id} className="rounded-lg border border-border bg-card/60 p-4">
                    <p className="whitespace-pre-wrap text-sm text-foreground">{note.content}</p>
                    <p className="mt-2 text-xs text-muted-foreground">{note.authorName} · {displayDate(note.createdAt, locale)}</p>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        )}

        {activeTab === "activity" && permissions.canReadAudit && (
          <Panel>
            <h2 className="mb-4 text-base font-semibold text-foreground">{t("sections.auditHistory")}</h2>
            {auditEvents.length === 0 ? <EmptyState>{t("empty.noAuditEvents")}</EmptyState> : (
              <ol className="space-y-4">
                {auditEvents.map((entry) => (
                  <li key={entry.id} className="flex flex-col gap-1 border-b border-border pb-3 sm:flex-row sm:items-center sm:justify-between">
                    <span className="font-semibold text-foreground">{formatStatus(entry.action)}</span>
                    <span className="text-xs text-muted-foreground">{entry.userName} · {displayDate(entry.createdAt, locale)}</span>
                  </li>
                ))}
              </ol>
            )}
          </Panel>
        )}
      </div>

      <Dialog
        open={modal !== null}
        onOpenChange={(open) => {
          if (!open) closeModal();
        }}
      >
        <DialogContent aria-label={t("actions.closeDialog")} className="rounded-2xl p-5 sm:p-6">
          <DialogHeader>
            <DialogTitle className="text-left text-lg font-semibold text-foreground">{dialogTitle}</DialogTitle>
            <DialogDescription className="text-left">{dialogDescription}</DialogDescription>
          </DialogHeader>
          {((!visitor.isBlacklisted && modal === "blacklist") || modal === "erase") && (
            <div className="space-y-2">
              <Label htmlFor="visitor-action-reason">
                {modal === "blacklist" ? t("fields.reasonRequired") : t("fields.reasonOptional")}
              </Label>
              <Textarea
                id="visitor-action-reason"
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                maxLength={500}
                rows={3}
              />
            </div>
          )}
          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={closeModal}>{t("actions.cancel")}</Button>
            <Button
              type="button"
              variant="outline"
              disabled={busy || (modal === "blacklist" && !visitor.isBlacklisted && !reason.trim()) || (modal === "merge" && !mergeTarget)}
              onClick={modal === "blacklist" ? updateBlacklist : modal === "erase" ? eraseVisitor : mergeVisitor}
            >
              {busy
                ? t("actions.working")
                : modal === "blacklist"
                  ? visitor.isBlacklisted ? t("actions.removeFlag") : t("actions.blacklist")
                  : modal === "erase"
                    ? t("actions.erasePersonalData")
                    : t("actions.mergeRecords")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
      <dd className="mt-1 break-words text-foreground">{value}</dd>
    </div>
  );
}
