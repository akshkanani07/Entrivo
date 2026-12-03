"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Calendar,
  Copy,
  Ellipsis,
  Download,
  Eye,
  FileText,
  LogOut,
  Loader2,
  Mail,
  Phone,
  Printer,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserCheck,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { enUS, gu, hi } from "date-fns/locale";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import { UserAvatar } from "@/components/ui/UserAvatar";
import { StatusPill } from "@/components/ui/StatusPill";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar as CalendarPicker } from "@/components/ui/calendar";
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { EmptyState } from "@/components/ui/Feedback";
import { getVisitorActionAvailability } from "@/lib/visitor-status";
import { VisitorStatusPill } from "@/components/ui/VisitorStatusPill";
import { parseVisitorListFilters, serializeVisitorListFilters } from "@/lib/visitor-list-state";

interface VisitorItem {
  id: string;
  name: string;
  email: string;
  phone: string;
  company: string | null;
  visitorTypeId: string | null;
  avatarUrl?: string | null;
  idProofType?: string | null;
  idProofNumber?: string | null;
  isBlacklisted: boolean;
  isVip: boolean;
  isRegularVendor: boolean;
  blacklistReason?: string | null;
  typeName: string | null;
  isCheckedIn: boolean;
  activeCheckInId?: string | null;
  activeBadgeNumber?: string | null;
  checkInTime?: string | null;
  hostName: string | null;
  lastVisitAt?: string | null;
  lastVisits?: Array<{ id: string; checkInTime: string; checkOutTime: string | null; status: string; badgeNumber: string | null; hostName: string | null }>;
}

interface VisitorDocument {
  id: string;
  title: string;
  docType: string;
  status?: string | null;
  expiryDate?: string | null;
}

function getErrorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

function dateParam(date: Date | undefined) {
  if (!date) return "";
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function VisitorsClientList({
  initialVisitors,
  visitorTypes,
  canManageVisitors,
  canDeleteVisitors,
  canManageBlacklist,
  canInvite,
}: {
  initialVisitors: VisitorItem[];
  visitorTypes: { id: string; name: string; badgeColor: string }[];
  canManageVisitors: boolean;
  canDeleteVisitors: boolean;
  canManageBlacklist: boolean;
  canInvite: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const urlQuery = searchParams.toString();
  const locale = useLocale();
  const calendarLocale = locale === "gu" ? gu : locale === "hi" ? hi : enUS;
  const t = useTranslations("visitorList");
  const [visitors, setVisitors] = useState<VisitorItem[]>(initialVisitors);
  const [searchTerm, setSearchTerm] = useState(searchParams.get("q") ?? "");
  const [selectedType, setSelectedType] = useState<string>(searchParams.get("type") ?? "ALL");
  const [selectedHost, setSelectedHost] = useState(searchParams.get("host") ?? "");
  const [selectedFromDate, setSelectedFromDate] = useState<Date | undefined>(() => searchParams.get("from") ? new Date(`${searchParams.get("from")}T00:00:00`) : undefined);
  const [selectedToDate, setSelectedToDate] = useState<Date | undefined>(() => searchParams.get("to") ? new Date(`${searchParams.get("to")}T00:00:00`) : undefined);
  const [activeTab, setActiveTab] = useState<"ALL" | "INSIDE" | "BLACKLISTED">((searchParams.get("status") as "ALL" | "INSIDE" | "BLACKLISTED") || "ALL");
  const [checkingOutId, setCheckingOutId] = useState<string | null>(null);

  useEffect(() => {
    const filters = parseVisitorListFilters(urlQuery);
    setSearchTerm(filters.q);
    setSelectedType(filters.type);
    setSelectedHost(filters.host);
    setSelectedFromDate(filters.from ? new Date(`${filters.from}T00:00:00`) : undefined);
    setSelectedToDate(filters.to ? new Date(`${filters.to}T00:00:00`) : undefined);
    setActiveTab(filters.status);
  }, [urlQuery]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const nextQuery = serializeVisitorListFilters({ q: searchTerm, type: selectedType, host: selectedHost, from: dateParam(selectedFromDate), to: dateParam(selectedToDate), status: activeTab }, urlQuery);
      if (nextQuery !== urlQuery) router.replace(`${pathname}${nextQuery ? `?${nextQuery}` : ""}`, { scroll: false });
    }, 300);
    return () => window.clearTimeout(timer);
  }, [activeTab, pathname, router, searchTerm, selectedFromDate, selectedHost, selectedToDate, selectedType, urlQuery]);

  const [inspectVisitor, setInspectVisitor] = useState<VisitorItem | null>(null);
  const [inspectTab, setInspectTab] = useState<"profile" | "documents">("profile");
  const [visitorDocs, setVisitorDocs] = useState<VisitorDocument[]>([]);
  const [loadingDocs, setLoadingDocs] = useState(false);
  const [visitorDocsError, setVisitorDocsError] = useState<string | null>(null);

  const fetchVisitorDocuments = async (visitorId: string) => {
    setLoadingDocs(true);
    setVisitorDocs([]);
    setVisitorDocsError(null);
    try {
      const res = await fetch(`/api/documents?visitorId=${visitorId}`);
      const data = await res.json();
      if (!res.ok || !data?.success || !Array.isArray(data?.data)) {
        throw new Error(data?.error || t("documentsLoadFailed"));
      }
      if (Array.isArray(data.data)) {
        setVisitorDocs(data.data);
      }
    } catch (error: unknown) {
      setVisitorDocs([]);
      setVisitorDocsError(getErrorMessage(error, t("documentsLoadFailed")));
    } finally {
      setLoadingDocs(false);
    }
  };

  const handleOpenInspect = (visitor: VisitorItem) => {
    setInspectVisitor(visitor);
    setInspectTab("profile");
    void fetchVisitorDocuments(visitor.id);
  };

  const [deleteDialog, setDeleteDialog] = useState<{
    isOpen: boolean;
    visitorId: string;
    visitorName: string;
    loading: boolean;
  }>({
    isOpen: false,
    visitorId: "",
    visitorName: "",
    loading: false,
  });

  const filteredVisitors = visitors.filter((visitor) => {
    const query = (searchTerm || "").toLowerCase();
    const matchesSearch =
      (visitor.name || "").toLowerCase().includes(query) ||
      (visitor.company || "").toLowerCase().includes(query) ||
      (visitor.phone || "").includes(query) ||
      (visitor.email || "").toLowerCase().includes(query) ||
      (visitor.activeBadgeNumber ? visitor.activeBadgeNumber.toLowerCase().includes(query) : false);

    if (!matchesSearch) return false;
    if (selectedType !== "ALL" && visitor.visitorTypeId !== selectedType) return false;
    if (selectedHost && visitor.hostName !== selectedHost) return false;
    if (selectedFromDate && (!visitor.lastVisitAt || new Date(visitor.lastVisitAt) < selectedFromDate)) return false;
    if (selectedToDate) {
      const end = new Date(selectedToDate);
      end.setHours(23, 59, 59, 999);
      if (!visitor.lastVisitAt || new Date(visitor.lastVisitAt) > end) return false;
    }
    if (activeTab === "INSIDE" && !visitor.isCheckedIn) return false;
    if (activeTab === "BLACKLISTED" && !visitor.isBlacklisted) return false;

    return true;
  });

  const insideCount = visitors.filter((visitor) => visitor.isCheckedIn).length;
  const watchlistCount = visitors.filter((visitor) => visitor.isBlacklisted).length;
  const vipCount = visitors.filter((visitor) => visitor.isVip).length;
  const hosts = [...new Set(visitors.map((visitor) => visitor.hostName).filter((host): host is string => Boolean(host)))]
    .sort((first, second) => first.localeCompare(second));
  const hasActiveFilters =
    Boolean(searchTerm || selectedHost || selectedFromDate || selectedToDate) ||
    selectedType !== "ALL" ||
    activeTab !== "ALL";

  const handleCheckout = async (checkInId: string, visitorName: string) => {
    setCheckingOutId(checkInId);
    try {
      const res = await fetch("/api/visitors/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ checkInId, checkoutMethod: "MANUAL" }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || t("checkoutFailed"));

      setVisitors((prev) =>
        prev.map((item) =>
          item.activeCheckInId === checkInId
            ? { ...item, isCheckedIn: false, activeCheckInId: null, activeBadgeNumber: null }
            : item
        )
      );
      toast.success(t("checkoutSuccess", { name: visitorName }));
      router.refresh();
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, t("checkoutFailed")));
    } finally {
      setCheckingOutId(null);
    }
  };

  const toggleBlacklist = async (visitor: VisitorItem) => {
    const newStatus = !visitor.isBlacklisted;
    try {
      const res = await fetch("/api/visitors", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: visitor.id,
          isBlacklisted: newStatus,
          blacklistReason: newStatus ? "Flagged for security review" : null,
        }),
      });

      if (!res.ok) throw new Error(t("watchlistUpdateFailed"));

      setVisitors((prev) =>
        prev.map((item) =>
          item.id === visitor.id
            ? { ...item, isBlacklisted: newStatus, blacklistReason: newStatus ? "Flagged for security review" : null }
            : item
        )
      );

      toast.info(
        newStatus
          ? t("watchlistAdded", { name: visitor.name })
          : t("watchlistRemoved", { name: visitor.name })
      );
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, t("watchlistUpdateFailed")));
    }
  };

  const toggleRegularVendor = async (visitor: VisitorItem) => {
    const isRegularVendor = !visitor.isRegularVendor;
    try {
      const response = await fetch(`/api/visitors/${visitor.id}/vendor`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isRegularVendor }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || t("vendorUpdateFailed"));
      setVisitors((current) =>
        current.map((item) => item.id === visitor.id ? { ...item, isRegularVendor } : item)
      );
      toast.success(isRegularVendor ? t("vendorAdded") : t("vendorRemoved"));
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, t("vendorUpdateFailed")));
    }
  };

  const confirmDeleteVisitor = async () => {
    setDeleteDialog((prev) => ({ ...prev, loading: true }));
    try {
      const res = await fetch(`/api/visitors?id=${deleteDialog.visitorId}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || t("deleteFailed"));
      }

      setVisitors((prev) => prev.filter((visitor) => visitor.id !== deleteDialog.visitorId));
      toast.success(t("deleteSuccess", { name: deleteDialog.visitorName }));
      setDeleteDialog({ isOpen: false, visitorId: "", visitorName: "", loading: false });
      router.refresh();
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, t("deleteFailed")));
      setDeleteDialog((prev) => ({ ...prev, loading: false }));
    }
  };

  const renderActions = (visitor: VisitorItem) => {
    const actions = getVisitorActionAvailability({ canManage: canManageVisitors, canInvite, canDelete: canDeleteVisitors, canManageBlacklist, isInside: visitor.isCheckedIn, hasActiveCheckIn: Boolean(visitor.activeCheckInId) });
    return (
    <div className="flex items-center justify-end gap-2 whitespace-nowrap" onClick={(event) => event.stopPropagation()}>
      {actions.checkOut ? (
        <Button variant="outline" className="min-h-10" onClick={() => void handleCheckout(visitor.activeCheckInId!, visitor.name)} disabled={checkingOutId === visitor.activeCheckInId}>
          {checkingOutId === visitor.activeCheckInId ? <Loader2 aria-hidden="true" className="animate-spin" /> : <LogOut aria-hidden="true" />}{t("checkOut")}
        </Button>
      ) : actions.checkIn ? (
        <Button asChild variant="primary" className="min-h-10" aria-label={t("checkInVisitor", { name: visitor.name })}>
          <Link href={`/visitors/new?name=${encodeURIComponent(visitor.name)}&phone=${encodeURIComponent(visitor.phone)}&company=${encodeURIComponent(visitor.company ?? "")}`}><UserCheck aria-hidden="true" />{t("checkIn")}</Link>
        </Button>
      ) : null}
      <DropdownMenu>
        <DropdownMenuTrigger asChild><Button variant="outline" size="icon" className="min-h-10 min-w-10" aria-label={t("moreActionsFor", { name: visitor.name })}><Ellipsis aria-hidden="true" /></Button></DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          <DropdownMenuItem onSelect={() => router.push(`/visitors/${visitor.id}`)}><Eye aria-hidden="true" />{t("profile")}</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => handleOpenInspect(visitor)}><Eye aria-hidden="true" />{t("quickView")}</DropdownMenuItem>
          {actions.invite && <DropdownMenuItem onSelect={() => router.push(`/invitations?visitorEmail=${encodeURIComponent(visitor.email)}`)}><Calendar aria-hidden="true" />{t("invite")}</DropdownMenuItem>}
          {actions.printBadge && <DropdownMenuItem onSelect={() => router.push(`/badge/${visitor.activeCheckInId}`)}><Printer aria-hidden="true" />{t("badge")}</DropdownMenuItem>}
          {actions.toggleWatchlist && <DropdownMenuItem onSelect={() => void toggleBlacklist(visitor)}>{visitor.isBlacklisted ? <ShieldCheck aria-hidden="true" /> : <ShieldAlert aria-hidden="true" />}{visitor.isBlacklisted ? t("removeFromWatchlist", { name: visitor.name }) : t("addToWatchlist", { name: visitor.name })}</DropdownMenuItem>}
          {actions.toggleVendor && <DropdownMenuItem onSelect={() => void toggleRegularVendor(visitor)}>{visitor.isRegularVendor ? t("vendorRemove") : t("markVendor")}</DropdownMenuItem>}
          {actions.delete && <><DropdownMenuSeparator /><DropdownMenuItem onSelect={() => setDeleteDialog({ isOpen: true, visitorId: visitor.id, visitorName: visitor.name, loading: false })}><Trash2 aria-hidden="true" />{t("delete")}</DropdownMenuItem></>}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
    );
  };

  const columns: DataTableColumn<VisitorItem>[] = [
    {
      key: "visitor",
      label: t("visitor"),
      className: "sticky left-0 z-[1] min-w-[16rem] bg-card",
      sortValue: (visitor) => visitor.name,
      render: (visitor) => (
        <div className="flex items-center gap-3">
          <UserAvatar name={visitor.name} src={visitor.avatarUrl ?? undefined} size="md" />
          <div className="min-w-0">
            <button type="button" onClick={(event) => { event.stopPropagation(); handleOpenInspect(visitor); }} className="block max-w-52 truncate text-left font-semibold text-foreground hover:text-primary" title={visitor.name}>
              {visitor.name}
            </button>
            {visitor.company && <p className="max-w-52 truncate text-xs text-muted-foreground" title={visitor.company}>{visitor.company}</p>}
            <p className="max-w-52 truncate text-xs tabular-nums text-muted-foreground" title={visitor.phone}>{visitor.phone}</p>
          </div>
        </div>
      ),
    },
    {
      key: "type",
      label: t("type"),
      className: "min-w-32 whitespace-nowrap",
      sortValue: (visitor) => visitor.typeName ?? "",
      render: (visitor) => visitor.typeName ? <StatusPill tone="info">{visitor.typeName}</StatusPill> : <span className="text-muted-foreground">—</span>,
    },
    {
      key: "host",
      label: t("host"),
      className: "min-w-40 whitespace-nowrap",
      sortValue: (visitor) => visitor.hostName ?? "",
      render: (visitor) => (
        <div>
          {visitor.hostName && <span className="font-medium text-foreground">{visitor.hostName}</span>}
          {visitor.checkInTime && (
            <p className="mt-1 text-xs text-muted-foreground">
              {t("arrivedAt", { time: visitor.checkInTime })}
            </p>
          )}
        </div>
      ),
    },
    {
      key: "status",
      label: t("status"),
      className: "min-w-36 whitespace-nowrap",
      render: (visitor) => (
        <div className="space-y-1">
          <VisitorStatusPill status={visitor.isCheckedIn ? "INSIDE" : "CHECKED_OUT"} label={visitor.isCheckedIn ? t("inside") : t("checkedOut")} />
          {visitor.isCheckedIn && visitor.activeBadgeNumber && (
            <p className="font-mono text-xs text-muted-foreground">{visitor.activeBadgeNumber}</p>
          )}
          {visitor.isBlacklisted && <VisitorStatusPill status="WATCHLISTED" label={t("watchlisted")} />}
        </div>
      ),
    },
    {
      key: "id-proof",
      label: t("idProof"),
      className: "min-w-44 whitespace-nowrap",
      render: (visitor) => (
        <span className={`inline-flex items-center gap-1.5 text-xs ${visitor.idProofType ? "text-muted-foreground" : "text-warning"}`}>
          <ShieldCheck aria-hidden="true" className="h-4 w-4 shrink-0" />
          {visitor.idProofType
            ? `${visitor.idProofType}: ${visitor.idProofNumber || t("verified")}`
            : t("notOnFile")}
        </span>
      ),
    },
    { key: "last-visit", label: t("lastVisit"), className: "min-w-36 whitespace-nowrap tabular-nums", sortValue: (visitor) => visitor.lastVisitAt ?? "", render: (visitor) => visitor.lastVisitAt ? <time dateTime={visitor.lastVisitAt}>{new Date(visitor.lastVisitAt).toLocaleDateString(locale)}</time> : <span className="text-muted-foreground">—</span> },
    {
      key: "actions",
      label: t("actions"),
      className: "sticky right-0 z-[1] min-w-32 bg-card",
      render: (visitor) => renderActions(visitor),
    },
  ];

  return (
    <div className="space-y-6">
      {(watchlistCount > 0 || vipCount > 0) && (
        <div role="status" className="flex items-center gap-3 rounded-lg border border-warning/30 bg-warning/10 px-3 py-2 text-sm">
          <ShieldAlert aria-hidden="true" className="h-4 w-4 shrink-0 text-warning" />
          <p className="text-foreground">{watchlistCount > 0 ? t("priorityWatchlist", { count: watchlistCount, vipCount }) : t("priorityVipOnly", { count: vipCount })}</p>
        </div>
      )}

      <section className="space-y-3">
      <div role="group" aria-label={t("filterStatus")} className="flex flex-wrap gap-1 rounded-xl border border-border bg-muted/40 p-1">
        {([ ["ALL", t("allStatus", { count: visitors.length })], ["INSIDE", t("insideStatus", { count: insideCount })], ["BLACKLISTED", t("watchlistStatus", { count: watchlistCount })] ] as const).map(([tab, label]) => <Button key={tab} type="button" variant={activeTab === tab ? "secondary" : "ghost"} aria-pressed={activeTab === tab} onClick={() => setActiveTab(tab)} className="min-h-10 px-3">{label}</Button>)}
      </div>
      <DataTable
        key={`${activeTab}:${selectedType}:${selectedHost}:${selectedFromDate?.toISOString() ?? ""}:${selectedToDate?.toISOString() ?? ""}`}
        rows={filteredVisitors}
        columns={columns}
        getRowKey={(visitor) => visitor.id}
        renderMobileCard={(visitor) => (
          <div className="space-y-4">
            <div className="flex min-w-0 items-start gap-3">
              <UserAvatar name={visitor.name} src={visitor.avatarUrl ?? undefined} size="md" />
              <div className="min-w-0 flex-1">
                <button type="button" onClick={(event) => { event.stopPropagation(); handleOpenInspect(visitor); }} className="max-w-full truncate text-left font-semibold text-foreground hover:text-primary">
                  {visitor.name}
                </button>
                {visitor.company && <p className="truncate text-sm text-muted-foreground">{visitor.company}</p>}
                <p className="truncate text-xs tabular-nums text-muted-foreground">{visitor.phone}</p>
              </div>
              <VisitorStatusPill status={visitor.isCheckedIn ? "INSIDE" : "CHECKED_OUT"} label={visitor.isCheckedIn ? t("inside") : t("checkedOut")} />
            </div>
            <dl className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <dt className="text-xs text-muted-foreground">{t("host")}</dt>
                <dd className="mt-0.5 truncate text-foreground">{visitor.hostName ?? "—"}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">{t("type")}</dt>
                <dd className="mt-0.5 truncate text-foreground">{visitor.typeName ?? "—"}</dd>
              </div>
              {visitor.idProofType && (
                <div className="col-span-2">
                  <dt className="text-xs text-muted-foreground">{t("idProof")}</dt>
                  <dd className="mt-0.5 break-words text-foreground">
                    {visitor.idProofType}: {visitor.idProofNumber || t("verified")}
                  </dd>
                </div>
              )}
            </dl>
            <div className="flex flex-wrap gap-2">
              {visitor.isVip && <VisitorStatusPill status="VIP" label={t("vip")} />}
              {visitor.isBlacklisted && <VisitorStatusPill status="WATCHLISTED" label={t("watchlisted")} />}
              {visitor.isRegularVendor && <VisitorStatusPill status="REGULAR_VENDOR" label={t("regularVendor")} />}
            </div>
            {renderActions(visitor)}
          </div>
        )}
        onRowOpen={handleOpenInspect}
        caption={t("tableCaption")}
        hasActiveFilters={hasActiveFilters}
        noResultsTitle={t("noMatchesTitle")}
        noResultsDescription={t("noMatchesDescription")}
        onClearFilters={() => { setSearchTerm(""); setSelectedType("ALL"); setSelectedHost(""); setSelectedFromDate(undefined); setSelectedToDate(undefined); setActiveTab("ALL"); }}
        urlState
        searchValue={searchTerm}
        onSearchChange={setSearchTerm}
        searchPlaceholder={t("searchPlaceholder")}
        filters={<>
          <Popover><PopoverTrigger asChild><Button type="button" variant="outline" className="min-h-10"><SlidersHorizontal aria-hidden="true" className="h-4 w-4" />{t("filters")}</Button></PopoverTrigger><PopoverContent align="end" className="max-h-[80vh] w-[min(24rem,calc(100vw-2rem))] space-y-4 overflow-y-auto p-4">
            <div className="space-y-2"><h3 className="text-sm font-semibold">{t("typeFilter")}</h3><Select value={selectedType} onValueChange={setSelectedType}><SelectTrigger aria-label={t("typeFilter")}><SelectValue /></SelectTrigger><SelectContent><SelectItem value="ALL">{t("allTypes")}</SelectItem>{visitorTypes.map((type) => <SelectItem key={type.id} value={type.id}>{type.name}</SelectItem>)}</SelectContent></Select></div>
            <div className="space-y-2"><h3 className="text-sm font-semibold">{t("hostFilter")}</h3><Command><CommandInput aria-label={t("searchHosts")} placeholder={t("searchHosts")}/><CommandList><CommandEmpty>{t("noHostMatches")}</CommandEmpty><CommandItem value="all" onSelect={() => setSelectedHost("")}>{t("allHosts")}</CommandItem>{hosts.map((host) => <CommandItem key={host} value={host} onSelect={() => setSelectedHost(host)}>{host}</CommandItem>)}</CommandList></Command></div>
            <div className="space-y-2"><h3 className="text-sm font-semibold">{t("lastVisitDateFilter")}</h3><div className="flex flex-wrap gap-2"><Button size="sm" variant="outline" onClick={() => { const today = new Date(); setSelectedFromDate(today); setSelectedToDate(today); }}>{t("today")}</Button>{[7,30].map((days) => <Button key={days} size="sm" variant="outline" onClick={() => { const to = new Date(); const from = new Date(); from.setDate(from.getDate() - days + 1); setSelectedFromDate(from); setSelectedToDate(to); }}>{t("lastDays", { count: days })}</Button>)}</div><CalendarPicker mode="range" locale={calendarLocale} numberOfMonths={1} selected={{ from: selectedFromDate, to: selectedToDate }} onSelect={(range) => { setSelectedFromDate(range?.from); setSelectedToDate(range?.to); }}/>{(selectedFromDate || selectedToDate) && <Button size="sm" variant="ghost" onClick={() => { setSelectedFromDate(undefined); setSelectedToDate(undefined); }}>{t("clearDate")}</Button>}</div>
          </PopoverContent></Popover>
          {hasActiveFilters && <div className="flex flex-wrap items-center gap-1.5">
            {searchTerm && <Button size="sm" variant="secondary" onClick={() => setSearchTerm("")}>{t("searchChip", { value: searchTerm })}<X aria-hidden="true" className="h-3.5 w-3.5" /></Button>}
            {selectedType !== "ALL" && <Button size="sm" variant="secondary" onClick={() => setSelectedType("ALL")}>{visitorTypes.find((type) => type.id === selectedType)?.name}<X aria-hidden="true" className="h-3.5 w-3.5" /></Button>}
            {selectedHost && <Button size="sm" variant="secondary" onClick={() => setSelectedHost("")}>{selectedHost}<X aria-hidden="true" className="h-3.5 w-3.5" /></Button>}
            {(selectedFromDate || selectedToDate) && <Button size="sm" variant="secondary" onClick={() => { setSelectedFromDate(undefined); setSelectedToDate(undefined); }}>{selectedFromDate?.toLocaleDateString(locale)} – {selectedToDate?.toLocaleDateString(locale)}<X aria-hidden="true" className="h-3.5 w-3.5" /></Button>}
            {activeTab !== "ALL" && <Button size="sm" variant="secondary" onClick={() => setActiveTab("ALL")}>{activeTab === "INSIDE" ? t("inside") : t("watchlisted")}<X aria-hidden="true" className="h-3.5 w-3.5" /></Button>}
            <Button size="sm" variant="ghost" onClick={() => { setSearchTerm(""); setSelectedType("ALL"); setSelectedHost(""); setSelectedFromDate(undefined); setSelectedToDate(undefined); setActiveTab("ALL"); }}>{t("clearAll")}</Button>
          </div>}
        </>}
        emptyTitle={visitors.length === 0 ? t("emptyTitle") : t("noMatchesTitle")}
        emptyDescription={visitors.length === 0 ? t("emptyDescription") : t("noMatchesDescription")}
      />
      </section>

      <Sheet
        open={Boolean(inspectVisitor)}
        onOpenChange={(open) => {
          if (!open) setInspectVisitor(null);
        }}
      >
        {inspectVisitor && (
          <SheetContent side="right" className="w-full overflow-y-auto border-border bg-card p-5 sm:max-w-xl sm:p-6">
            <SheetHeader className="pr-8 text-left">
              <div className="flex items-center gap-3">
                <UserAvatar name={inspectVisitor.name} src={inspectVisitor.avatarUrl ?? undefined} size="lg" />
                <div className="min-w-0">
                  <SheetTitle className="truncate text-foreground">{inspectVisitor.name}</SheetTitle>
                  {inspectVisitor.company && <SheetDescription className="truncate">{inspectVisitor.company}</SheetDescription>}
                </div>
              </div>
              <div className="flex flex-wrap gap-2 pt-1">
                <VisitorStatusPill status={inspectVisitor.isCheckedIn ? "INSIDE" : "CHECKED_OUT"} label={inspectVisitor.isCheckedIn ? t("inside") : t("checkedOut")} />
                {inspectVisitor.isVip && <VisitorStatusPill status="VIP" label={t("vip")} />}
                {inspectVisitor.isBlacklisted && <VisitorStatusPill status="WATCHLISTED" label={t("watchlisted")} />}
                {inspectVisitor.isRegularVendor && <VisitorStatusPill status="REGULAR_VENDOR" label={t("regularVendor")} />}
              </div>
            </SheetHeader>

            <div
              role="tablist"
              aria-label={t("quickViewSections")}
              className="flex gap-2 border-b border-border"
            >
              <Button
                type="button"
                role="tab"
                id="visitor-profile-tab"
                aria-selected={inspectTab === "profile"}
                aria-controls="visitor-profile-panel"
                variant={inspectTab === "profile" ? "secondary" : "ghost"}
                onClick={() => setInspectTab("profile")}
                className="min-h-11 rounded-b-none"
              >
                {t("profileDetails")}
              </Button>
              <Button
                type="button"
                role="tab"
                id="visitor-documents-tab"
                aria-selected={inspectTab === "documents"}
                aria-controls="visitor-documents-panel"
                variant={inspectTab === "documents" ? "secondary" : "ghost"}
                onClick={() => setInspectTab("documents")}
                className="min-h-11 rounded-b-none"
              >
                <FileText aria-hidden="true" />
                {t("documents")}
                <span className="rounded-full bg-muted px-2 py-0.5 text-xs tabular-nums text-muted-foreground">
                  {visitorDocs.length}
                </span>
              </Button>
            </div>

            {inspectTab === "profile" ? (
              <div
                id="visitor-profile-panel"
                role="tabpanel"
                aria-labelledby="visitor-profile-tab"
                className="space-y-3"
              >
                <div className="flex items-center justify-between gap-4 border-b border-border py-2">
                  <span className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Mail aria-hidden="true" className="h-4 w-4" /> {t("email")}
                  </span>
                  <span className="flex min-w-0 items-center gap-2"><span className="max-w-56 truncate text-right text-sm font-medium text-foreground">{inspectVisitor.email}</span><Button type="button" size="icon" variant="ghost" className="h-9 w-9 shrink-0" aria-label={t("copyEmail")} onClick={() => void navigator.clipboard.writeText(inspectVisitor.email)}><Copy aria-hidden="true" className="h-4 w-4" /></Button></span>
                </div>
                <div className="flex items-center justify-between gap-4 border-b border-border py-2">
                  <span className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Phone aria-hidden="true" className="h-4 w-4" /> {t("phone")}
                  </span>
                  <span className="flex items-center gap-2"><span className="text-right text-sm font-medium tabular-nums text-foreground">{inspectVisitor.phone}</span><Button type="button" size="icon" variant="ghost" className="h-9 w-9 shrink-0" aria-label={t("copyPhone")} onClick={() => void navigator.clipboard.writeText(inspectVisitor.phone)}><Copy aria-hidden="true" className="h-4 w-4" /></Button></span>
                </div>
                <div className="flex items-center justify-between gap-4 border-b border-border py-2">
                  <span className="text-sm text-muted-foreground">{t("visitorClassification")}</span>
                  <StatusPill tone="info">{inspectVisitor.typeName}</StatusPill>
                </div>
                <div className="flex items-center justify-between gap-4 border-b border-border py-2">
                  <span className="text-sm text-muted-foreground">{t("idProofVerification")}</span>
                  <span className="text-right text-sm text-foreground">
                    {inspectVisitor.idProofType
                      ? `${inspectVisitor.idProofType}: ${inspectVisitor.idProofNumber || t("verified")}`
                      : <span className="text-warning">{t("notOnFile")}</span>}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-4 border-b border-border py-2">
                  <span className="text-sm text-muted-foreground">{t("campusStatus")}</span>
                  <span className="text-right text-sm text-foreground">
                    {inspectVisitor.isCheckedIn
                      ? t("insideWithBadge", { badge: inspectVisitor.activeBadgeNumber || t("assigned") })
                      : t("checkedOut")}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-4 py-2">
                  <span className="text-sm text-muted-foreground">{t("securityClearance")}</span>
                  {inspectVisitor.isBlacklisted ? (
                    <StatusPill tone="danger">
                      {t("flaggedReason", {
                        reason:
                          inspectVisitor.blacklistReason === "Flagged for security review"
                            ? t("securityReviewReason")
                            : inspectVisitor.blacklistReason || t("watchlisted"),
                      })}
                    </StatusPill>
                  ) : (
                    <StatusPill tone="success">{t("clearedApproved")}</StatusPill>
                  )}
                </div>
              </div>
            ) : (
              <div
                id="visitor-documents-panel"
                role="tabpanel"
                aria-labelledby="visitor-documents-tab"
                aria-busy={loadingDocs}
                className="space-y-3"
              >
                {loadingDocs ? (
                  <div
                    role="status"
                    aria-live="polite"
                    className="flex items-center justify-center gap-3 rounded-xl bg-muted/40 px-4 py-10 text-sm text-muted-foreground"
                  >
                    <Loader2 aria-hidden="true" className="h-5 w-5 animate-spin text-primary" />
                    {t("documentsLoading")}
                  </div>
                ) : visitorDocsError ? (
                  <div
                    role="alert"
                    className="space-y-3 rounded-xl border border-destructive/30 bg-destructive/10 p-4"
                  >
                    <p className="text-sm text-foreground">{visitorDocsError}</p>
                    <Button
                      type="button"
                      variant="outline"
                      className="min-h-11"
                      onClick={() => void fetchVisitorDocuments(inspectVisitor.id)}
                    >
                      {t("retry")}
                    </Button>
                  </div>
                ) : visitorDocs.length === 0 ? (
                  <EmptyState
                    icon={<FileText aria-hidden="true" className="h-6 w-6" />}
                    title={t("documentsEmptyTitle")}
                    description={t("documentsEmptyDescription")}
                    className="rounded-xl bg-muted/30 py-8"
                  />
                ) : (
                  <div className="max-h-64 space-y-2 overflow-y-auto">
                    {visitorDocs.map((doc) => (
                      <article
                        key={doc.id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-border bg-muted/30 p-3"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-foreground">{doc.title}</p>
                          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                            <span className="text-xs font-semibold text-primary">{doc.docType}</span>
                            <span className="text-xs text-muted-foreground">
                              {doc.expiryDate
                                ? new Date(doc.expiryDate).toLocaleDateString()
                                : t("permanent")}
                            </span>
                    <VisitorStatusPill status={doc.status || "VALID"} label={doc.status || t("valid")} />
                          </div>
                        </div>
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          className="min-h-11 min-w-11 shrink-0"
                          aria-label={t("downloadDocument", { title: doc.title })}
                          title={t("downloadDocument", { title: doc.title })}
                          onClick={async () => {
                            try {
                              const response = await fetch(`/api/documents/${doc.id}/download`);
                              const data = await response.json();
                              if (data?.downloadUrl) {
                                window.open(data.downloadUrl, "_blank");
                              } else {
                                toast.info(t("documentVerified"));
                              }
                            } catch {
                              toast.error(t("downloadFailed"));
                            }
                          }}
                        >
                          <Download aria-hidden="true" />
                        </Button>
                      </article>
                    ))}
                  </div>
                )}
              <div className="flex justify-end pt-1">
                  <Button asChild variant="link" className="min-h-11">
                    <Link href="/documents">{t("openDocumentVault")}</Link>
                  </Button>
                </div>
              </div>
            )}

            <section aria-label={t("visitTimeline")} className="space-y-3 border-t border-border pt-4">
              <h3 className="text-sm font-semibold text-foreground">{t("visitTimeline")}</h3>
              {(inspectVisitor.lastVisits ?? []).length === 0 ? <p className="text-sm text-muted-foreground">{t("noVisitHistory")}</p> : <ol className="space-y-2">{inspectVisitor.lastVisits?.slice(0, 5).map((visit) => <li key={visit.id} className="flex items-start gap-3 text-sm"><span className="mt-1 h-2 w-2 rounded-full bg-primary" aria-hidden="true"/><div><p className="font-medium text-foreground">{visit.status === "CHECKED_IN" ? t("checkedInEvent") : visit.checkOutTime ? t("checkedOut") : t("arrivedEvent")}</p><time className="text-xs text-muted-foreground" dateTime={visit.checkInTime}>{new Date(visit.checkInTime).toLocaleString(locale)}</time>{visit.hostName && <p className="text-xs text-muted-foreground">{t("host")}: {visit.hostName}</p>}</div></li>)}</ol>}
            </section>
            <div className="border-t border-border pt-4">{renderActions(inspectVisitor)}</div>

          </SheetContent>
        )}
      </Sheet>

      <AlertDialog open={deleteDialog.isOpen} onOpenChange={(open) => { if (!open && !deleteDialog.loading) setDeleteDialog({ isOpen: false, visitorId: "", visitorName: "", loading: false }); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("deleteDialogTitle", { name: deleteDialog.visitorName })}</AlertDialogTitle>
            <AlertDialogDescription>{t("deleteDialogDescription")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteDialog.loading}>{t("cancel")}</AlertDialogCancel>
            <AlertDialogAction disabled={deleteDialog.loading} onClick={(event) => { event.preventDefault(); void confirmDeleteVisitor(); }} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">{deleteDialog.loading ? <><Loader2 aria-hidden="true" className="mr-2 h-4 w-4 animate-spin" />{t("deleting")}</> : t("deleteVisitorAction")}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
