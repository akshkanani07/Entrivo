"use client";

import React, { useEffect, useId, useState, type FormEvent, type ReactNode } from "react";
import {
  Clock,
  ChevronLeft,
  ChevronRight,
  Plus,
  QrCode,
  Search,
  ShieldAlert,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { z } from "zod";
import { QRScannerModal } from "@/components/visitor/QRScannerModal";
import { formatDateTime } from "@/lib/utils";
import { optionalEmail, optionalString, requiredString } from "@/lib/zod-helpers";
import { isValidForeignPlateNumber, isValidIndianPlateNumber } from "@/lib/parking";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/Dialog";
import { EmptyState } from "@/components/ui/Feedback";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { StatusPill } from "@/components/ui/StatusPill";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";

interface BlacklistEntry {
  id: string;
  name: string;
  phone?: string | null;
  email?: string | null;
  vehiclePlateNumber?: string | null;
  reason: string;
  createdAt: Date | string;
}

interface SecurityLogEntry {
  id: string;
  logType: string;
  description: string;
  severity: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  guardName?: string | null;
  createdAt: Date | string;
}

type BlacklistFormField = "name" | "phone" | "email" | "vehiclePlateNumber" | "reason";
type BlacklistFieldErrors = Partial<Record<BlacklistFormField, string>>;

interface SecurityTableColumn<T> {
  key: string;
  label: string;
  render: (row: T) => ReactNode;
}

interface SecurityTableCopy {
  searchLabel: string;
  searchPlaceholder: string;
  emptyTitle: string;
  emptyDescription: string;
  paginationLabel: string;
  previousLabel: string;
  nextLabel: string;
  pageLabel: (page: number, pageCount: number) => string;
  rangeLabel: (start: number, end: number, total: number) => string;
}

function SecurityTable<T>({
  rows,
  columns,
  getRowKey,
  renderMobileCard,
  searchValue,
  onSearchChange,
  copy,
  pageSize = 5,
  resetKey,
  filters,
  emptyIcon,
  emptyAction,
}: {
  rows: T[];
  columns: SecurityTableColumn<T>[];
  getRowKey: (row: T) => string;
  renderMobileCard: (row: T) => ReactNode;
  searchValue: string;
  onSearchChange: (value: string) => void;
  copy: SecurityTableCopy;
  pageSize?: number;
  resetKey?: string;
  filters?: ReactNode;
  emptyIcon: ReactNode;
  emptyAction?: ReactNode;
}) {
  const searchId = useId();
  const [page, setPage] = useState(1);
  const pageCount = Math.max(1, Math.ceil(rows.length / pageSize));
  const visibleRows = rows.slice((page - 1) * pageSize, page * pageSize);

  useEffect(() => {
    setPage(1);
  }, [rows.length, searchValue, resetKey]);

  useEffect(() => {
    if (page > pageCount) setPage(pageCount);
  }, [page, pageCount]);

  return (
    <Card className="overflow-hidden rounded-2xl border-border bg-card/80 shadow-sm">
      <div className="flex flex-col gap-3 border-b border-border p-4 sm:flex-row sm:items-center">
        <Label htmlFor={searchId} className="relative min-w-0 flex-1">
          <span className="sr-only">{copy.searchLabel}</span>
          <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            id={searchId}
            type="search"
            value={searchValue}
            onChange={(event) => onSearchChange(event.target.value)}
            placeholder={copy.searchPlaceholder}
            className="h-11 rounded-xl border-input bg-background/80 pl-10 text-sm"
          />
        </Label>
        {filters && <div className="flex flex-wrap items-center gap-2">{filters}</div>}
      </div>

      {rows.length === 0 ? (
        <EmptyState
          title={copy.emptyTitle}
          description={copy.emptyDescription}
          icon={emptyIcon}
          actions={emptyAction}
          role="status"
        />
      ) : (
        <>
          <div className="divide-y divide-border md:hidden">
            {visibleRows.map((row) => (
              <article key={getRowKey(row)} className="p-4">
                {renderMobileCard(row)}
              </article>
            ))}
          </div>
          <div className="hidden overflow-x-auto md:block">
            <Table>
              <TableHeader className="sticky top-0 z-10 bg-muted/70 text-muted-foreground backdrop-blur">
                <TableRow className="hover:bg-transparent">
                  {columns.map((column) => (
                    <TableHead key={column.key} scope="col" className="h-11 whitespace-nowrap text-xs font-semibold uppercase tracking-wide">
                      {column.label}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {visibleRows.map((row) => (
                  <TableRow key={getRowKey(row)} className="h-11 hover:bg-muted/40">
                    {columns.map((column) => (
                      <TableCell key={column.key} className="h-11 align-middle">
                        {column.render(row)}
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </>
      )}

      {rows.length > 0 && (
        <nav
          aria-label={copy.paginationLabel}
          className="flex flex-col gap-3 border-t border-border px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
        >
          <p className="text-sm text-muted-foreground" aria-live="polite">
            {copy.rangeLabel((page - 1) * pageSize + 1, Math.min(page * pageSize, rows.length), rows.length)}
          </p>
          <div className="flex items-center justify-between gap-2 sm:justify-end">
            <Button
              type="button"
              variant="outline"
              size="touch"
              onClick={() => setPage((current) => Math.max(1, current - 1))}
              disabled={page === 1}
            >
              <ChevronLeft aria-hidden="true" />
              {copy.previousLabel}
            </Button>
            <span className="px-2 text-sm text-muted-foreground" aria-live="polite">
              {copy.pageLabel(page, pageCount)}
            </span>
            <Button
              type="button"
              variant="outline"
              size="touch"
              onClick={() => setPage((current) => Math.min(pageCount, current + 1))}
              disabled={page === pageCount}
            >
              {copy.nextLabel}
              <ChevronRight aria-hidden="true" />
            </Button>
          </div>
        </nav>
      )}
    </Card>
  );
}

function severityTone(severity: SecurityLogEntry["severity"]) {
  if (severity === "CRITICAL" || severity === "HIGH") return "danger";
  if (severity === "MEDIUM") return "warning";
  return "neutral";
}

export function SecurityGateClient({
  blacklists,
  securityLogs,
  activeCount,
}: {
  blacklists: BlacklistEntry[];
  securityLogs: SecurityLogEntry[];
  activeCount: number;
}) {
  const t = useTranslations("securityDesk");
  const router = useRouter();
  const [blacklistData, setBlacklistData] = useState<BlacklistEntry[]>(blacklists);
  const logs = securityLogs;
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [isAddBlacklistOpen, setIsAddBlacklistOpen] = useState(false);
  const [blacklistSearch, setBlacklistSearch] = useState("");
  const [securitySearch, setSecuritySearch] = useState("");
  const [severityFilter, setSeverityFilter] = useState("ALL");
  const [blackName, setBlackName] = useState("");
  const [blackPhone, setBlackPhone] = useState("");
  const [blackEmail, setBlackEmail] = useState("");
  const [blackPlate, setBlackPlate] = useState("");
  const [blackForeignPlate, setBlackForeignPlate] = useState(false);
  const [blackReason, setBlackReason] = useState("");
  const [loading, setLoading] = useState(false);
  const [submissionError, setSubmissionError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<BlacklistFieldErrors>({});

  const blacklistFormSchema = z.object({
    name: requiredString(t("validation.nameRequired")).pipe(
      z.string().max(200, t("validation.nameTooLong"))
    ),
    phone: optionalString().pipe(
      z.string().max(40, t("validation.phoneTooLong")).optional()
    ),
    email: optionalEmail(t("validation.emailInvalid")).pipe(
      z.string().max(254, t("validation.emailTooLong")).optional()
    ),
    vehiclePlateNumber: optionalString().pipe(
      z.string().max(24, t("validation.plateTooLong")).optional()
    ),
    reason: requiredString(t("validation.reasonRequired"), 5).pipe(
      z.string().max(1000, t("validation.reasonTooLong"))
    ),
  }).superRefine((value, context) => {
    if (!value.vehiclePlateNumber) return;
    const valid = blackForeignPlate
      ? isValidForeignPlateNumber(value.vehiclePlateNumber)
      : isValidIndianPlateNumber(value.vehiclePlateNumber);
    if (!valid) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["vehiclePlateNumber"],
        message: blackForeignPlate
          ? t("validation.invalidForeignPlate")
          : t("validation.invalidIndianPlate"),
      });
    }
  });

  const handleAddBlacklist = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const validation = blacklistFormSchema.safeParse({
      name: blackName,
      phone: blackPhone,
      email: blackEmail,
      vehiclePlateNumber: blackPlate,
      reason: blackReason,
    });
    if (!validation.success) {
      const nextErrors: BlacklistFieldErrors = {};
      for (const issue of validation.error.issues) {
        const field = issue.path[0];
        if (
          field === "name" ||
          field === "phone" ||
          field === "email" ||
          field === "vehiclePlateNumber" ||
          field === "reason"
        ) {
          if (!nextErrors[field]) nextErrors[field] = issue.message;
        }
      }
      setFieldErrors(nextErrors);
      setSubmissionError(t("validation.reviewFields"));
      return;
    }

    setFieldErrors({});
    setLoading(true);
    setSubmissionError("");

    try {
      const res = await fetch("/api/security/blacklist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: blackName,
          phone: blackPhone,
          email: blackEmail,
          vehiclePlateNumber: blackPlate,
          foreignPlate: blackForeignPlate,
          reason: blackReason,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || t("addFailure"));
      if (!data.data) throw new Error(t("missingEntryFailure"));
      setBlacklistData((current) => [data.data, ...current]);
      setBlackName("");
      setBlackPhone("");
      setBlackEmail("");
      setBlackPlate("");
      setBlackForeignPlate(false);
      setBlackReason("");
      setIsAddBlacklistOpen(false);
      router.refresh();
      toast.success(t("addSuccess"));
    } catch (error) {
      const message = error instanceof Error ? error.message : t("addFailure");
      setSubmissionError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  const filteredBlacklist = blacklistData.filter((entry) => {
    const query = blacklistSearch.trim().toLowerCase();
    return !query || [entry.name, entry.reason, entry.vehiclePlateNumber || ""].some((value) =>
      value.toLowerCase().includes(query)
    );
  });
  const filteredLogs = logs.filter((log) => {
    const query = securitySearch.trim().toLowerCase();
    const matchesText = !query || [log.logType, log.description, log.guardName || ""].some((value) =>
      value.toLowerCase().includes(query)
    );
    return matchesText && (severityFilter === "ALL" || log.severity === severityFilter);
  });
  const severityLabels = {
    LOW: t("severity.low"),
    MEDIUM: t("severity.medium"),
    HIGH: t("severity.high"),
    CRITICAL: t("severity.critical"),
  };

  const blacklistColumns: SecurityTableColumn<BlacklistEntry>[] = [
    { key: "name", label: t("person"), render: (entry) => <span className="font-semibold text-foreground">{entry.name}</span> },
    { key: "vehicle", label: t("vehicle"), render: (entry) => <span className="text-sm text-muted-foreground">{entry.vehiclePlateNumber || t("noVehicle")}</span> },
    { key: "reason", label: t("reason"), render: (entry) => <span className="break-words text-sm text-foreground">{entry.reason}</span> },
    { key: "added", label: t("added"), render: (entry) => <span className="text-xs text-muted-foreground">{formatDateTime(entry.createdAt)}</span> },
    { key: "status", label: t("status"), render: () => <StatusPill tone="danger">{t("blocked")}</StatusPill> },
  ];
  const logColumns: SecurityTableColumn<SecurityLogEntry>[] = [
    { key: "time", label: t("time"), render: (log) => <span className="text-xs text-muted-foreground">{formatDateTime(log.createdAt)}</span> },
    { key: "event", label: t("event"), render: (log) => <span className="font-semibold text-foreground">{log.logType.replaceAll("_", " ")}</span> },
    {
      key: "severity",
      label: t("result"),
      render: (log) => (
        <StatusPill tone={severityTone(log.severity)}>
          {severityLabels[log.severity]}
        </StatusPill>
      ),
    },
    { key: "details", label: t("details"), render: (log) => <span className="break-words text-sm text-muted-foreground">{log.description}</span> },
    { key: "guard", label: t("recordedBy"), render: (log) => <span className="text-sm text-muted-foreground">{log.guardName || t("system")}</span> },
  ];

  const searchCopy = {
    paginationLabel: t("paginationLabel"),
    previousLabel: t("previous"),
    nextLabel: t("next"),
    pageLabel: (page: number, pageCount: number) => t("pageIndicator", { page, pageCount }),
    rangeLabel: (start: number, end: number, total: number) => t("rangeIndicator", { start, end, total }),
  };
  const blacklistHasFilter = blacklistSearch.trim().length > 0;
  const logsHaveFilter = securitySearch.trim().length > 0 || severityFilter !== "ALL";

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card className="rounded-2xl border-border bg-card/80 p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t("activeOnPremises")}</p>
          <div className="mt-3 flex items-center gap-3">
            <span className="tabular-nums text-3xl font-semibold text-foreground">{activeCount}</span>
            <StatusPill tone="success">{t("onSite")}</StatusPill>
          </div>
        </Card>

        <Card className="rounded-2xl border-border bg-card/80 p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t("flaggedOnWatchlist")}</p>
          <div className="mt-3 flex items-center gap-3">
            <span className="tabular-nums text-3xl font-semibold text-destructive">{blacklistData.length}</span>
            <StatusPill tone="danger">{t("entryBlocked")}</StatusPill>
          </div>
        </Card>

        <Card className="flex flex-col justify-between rounded-2xl border-border bg-card/80 p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t("gateAction")}</p>
          <Button
            type="button"
            size="touch"
            className="mt-3 min-h-11 w-full rounded-xl"
            onClick={() => setIsScannerOpen(true)}
          >
            <QrCode aria-hidden="true" />
            {t("scanPass")}
          </Button>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card className="space-y-4 rounded-2xl border-border bg-card/80 p-4 shadow-sm sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <h2 className="flex items-center gap-2 text-base font-semibold text-foreground">
                <ShieldAlert aria-hidden="true" className="h-5 w-5 text-destructive" />
                {t("watchlistTitle")}
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">{t("watchlistDescription")}</p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="touch"
              className="min-h-11 shrink-0 rounded-xl"
              onClick={() => {
                setSubmissionError("");
                setFieldErrors({});
                setIsAddBlacklistOpen(true);
              }}
            >
              <Plus aria-hidden="true" />
              {t("flagVisitor")}
            </Button>
          </div>

          <SecurityTable
            rows={filteredBlacklist}
            columns={blacklistColumns}
            getRowKey={(entry) => entry.id}
            searchValue={blacklistSearch}
            onSearchChange={setBlacklistSearch}
            copy={{
              ...searchCopy,
              searchLabel: t("watchlistSearchLabel"),
              searchPlaceholder: t("watchlistSearch"),
              emptyTitle: blacklistData.length ? t("noWatchlistMatchesTitle") : t("watchlistClearTitle"),
              emptyDescription: blacklistData.length ? t("noWatchlistMatchesDescription") : t("watchlistClearDescription"),
            }}
            resetKey={blacklistSearch}
            emptyIcon={<ShieldAlert aria-hidden="true" className="h-6 w-6" />}
            emptyAction={blacklistData.length === 0 ? (
              <Button type="button" size="touch" className="min-h-11" onClick={() => setIsAddBlacklistOpen(true)}>
                <Plus aria-hidden="true" />
                {t("flagVisitor")}
              </Button>
            ) : blacklistHasFilter ? (
              <Button type="button" variant="outline" size="touch" className="min-h-11" onClick={() => setBlacklistSearch("")}>
                {t("clearFilters")}
              </Button>
            ) : undefined}
            renderMobileCard={(entry) => (
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="break-words font-semibold text-foreground">{entry.name}</p>
                    {entry.phone && <p className="text-xs text-muted-foreground">{entry.phone}</p>}
                  </div>
                  <StatusPill tone="danger">{t("blocked")}</StatusPill>
                </div>
                {entry.vehiclePlateNumber && (
                  <p className="break-words text-sm text-muted-foreground">
                    {t("vehicleLabel")}: {entry.vehiclePlateNumber}
                  </p>
                )}
                <p className="break-words text-sm text-muted-foreground">{entry.reason}</p>
                <p className="text-xs text-muted-foreground">{t("addedAt", { date: formatDateTime(entry.createdAt) })}</p>
              </div>
            )}
          />
        </Card>

        <Card className="space-y-4 rounded-2xl border-border bg-card/80 p-4 shadow-sm sm:p-5">
          <div>
            <h2 className="flex items-center gap-2 text-base font-semibold text-foreground">
              <Clock aria-hidden="true" className="h-5 w-5 text-primary" />
              {t("activityTitle")}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">{t("activityDescription")}</p>
          </div>

          <SecurityTable
            resetKey={severityFilter}
            rows={filteredLogs}
            columns={logColumns}
            getRowKey={(log) => log.id}
            searchValue={securitySearch}
            onSearchChange={setSecuritySearch}
            copy={{
              ...searchCopy,
              searchLabel: t("activitySearchLabel"),
              searchPlaceholder: t("activitySearch"),
              emptyTitle: logs.length ? t("noActivityMatchesTitle") : t("noActivityTitle"),
              emptyDescription: logs.length ? t("noActivityMatchesDescription") : t("noActivityDescription"),
            }}
            filters={
              <Select value={severityFilter} onValueChange={setSeverityFilter}>
                <SelectTrigger aria-label={t("filterBySeverity")} className="min-h-11 w-full rounded-xl sm:w-44">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">{t("allResults")}</SelectItem>
                  <SelectItem value="LOW">{t("severity.low")}</SelectItem>
                  <SelectItem value="MEDIUM">{t("severity.medium")}</SelectItem>
                  <SelectItem value="HIGH">{t("severity.high")}</SelectItem>
                  <SelectItem value="CRITICAL">{t("severity.critical")}</SelectItem>
                </SelectContent>
              </Select>
            }
            emptyIcon={<Clock aria-hidden="true" className="h-6 w-6" />}
            emptyAction={logs.length === 0 ? (
              <Button type="button" size="touch" className="min-h-11" onClick={() => setIsScannerOpen(true)}>
                <QrCode aria-hidden="true" />
                {t("scanPass")}
              </Button>
            ) : logsHaveFilter ? (
              <Button
                type="button"
                variant="outline"
                size="touch"
                className="min-h-11"
                onClick={() => {
                  setSecuritySearch("");
                  setSeverityFilter("ALL");
                }}
              >
                {t("clearFilters")}
              </Button>
            ) : undefined}
            renderMobileCard={(log) => (
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold text-foreground">{log.logType.replaceAll("_", " ")}</p>
                  <StatusPill tone={severityTone(log.severity)}>
                    {severityLabels[log.severity]}
                  </StatusPill>
                </div>
                <p className="break-words text-sm text-muted-foreground">{log.description}</p>
                <div className="flex flex-wrap justify-between gap-2 text-xs text-muted-foreground">
                  <span>{t("recordedByValue", { name: log.guardName || t("system") })}</span>
                  <span>{formatDateTime(log.createdAt)}</span>
                </div>
              </div>
            )}
          />
        </Card>
      </div>

      <Dialog
        open={isAddBlacklistOpen}
        onOpenChange={(open) => {
          setIsAddBlacklistOpen(open);
          if (!open) {
            setSubmissionError("");
            setFieldErrors({});
          }
        }}
      >
        <DialogContent className="max-h-[calc(100dvh-1rem)] max-w-lg overflow-y-auto rounded-2xl border-border bg-card p-5 shadow-lg [&>button]:h-11 [&>button]:w-11 sm:max-h-[calc(100dvh-2rem)] sm:p-6">
          <DialogHeader className="space-y-2 text-left">
            <DialogTitle className="flex items-center gap-2 text-lg font-semibold text-foreground">
              <ShieldAlert aria-hidden="true" className="h-5 w-5 text-destructive" />
              {t("dialogTitle")}
            </DialogTitle>
            <DialogDescription className="text-sm leading-6 text-muted-foreground">
              {t("dialogDescription")}
            </DialogDescription>
          </DialogHeader>

          <form noValidate onSubmit={handleAddBlacklist} className="space-y-4">
            {submissionError && (
              <Alert variant="destructive" className="border-destructive/30 bg-destructive/10">
                <AlertTitle>{t("submissionFailed")}</AlertTitle>
                <AlertDescription className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <span className="break-words">{submissionError}</span>
                  <Button type="submit" variant="outline" size="touch" className="min-h-11 shrink-0" disabled={loading}>
                    {loading ? t("adding") : t("retry")}
                  </Button>
                </AlertDescription>
              </Alert>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="grid gap-1.5 sm:col-span-2">
                <Label htmlFor="watchlist-name">
                  {t("fullName")} <span aria-hidden="true">*</span>
                </Label>
                <Input
                  id="watchlist-name"
                  type="text"
                  required
                  maxLength={200}
                  value={blackName}
                  onChange={(event) => setBlackName(event.target.value)}
                  aria-invalid={Boolean(fieldErrors.name)}
                  aria-describedby={fieldErrors.name ? "watchlist-name-error" : undefined}
                  className="h-11 rounded-xl bg-background/80 text-sm"
                />
                {fieldErrors.name && <p id="watchlist-name-error" role="alert" className="text-sm text-destructive">{fieldErrors.name}</p>}
              </div>

              <div className="grid gap-1.5">
                <Label htmlFor="watchlist-phone">{t("phoneNumber")}</Label>
                <Input
                  id="watchlist-phone"
                  type="tel"
                  maxLength={40}
                  value={blackPhone}
                  onChange={(event) => setBlackPhone(event.target.value)}
                  aria-invalid={Boolean(fieldErrors.phone)}
                  aria-describedby={fieldErrors.phone ? "watchlist-phone-error" : undefined}
                  className="h-11 rounded-xl bg-background/80 text-sm"
                />
                {fieldErrors.phone && <p id="watchlist-phone-error" role="alert" className="text-sm text-destructive">{fieldErrors.phone}</p>}
              </div>

              <div className="grid gap-1.5">
                <Label htmlFor="watchlist-email">{t("email")}</Label>
                <Input
                  id="watchlist-email"
                  type="email"
                  maxLength={254}
                  value={blackEmail}
                  onChange={(event) => setBlackEmail(event.target.value)}
                  aria-invalid={Boolean(fieldErrors.email)}
                  aria-describedby={fieldErrors.email ? "watchlist-email-error" : undefined}
                  className="h-11 rounded-xl bg-background/80 text-sm"
                />
                {fieldErrors.email && <p id="watchlist-email-error" role="alert" className="text-sm text-destructive">{fieldErrors.email}</p>}
              </div>

              <div className="grid gap-1.5 sm:col-span-2">
                <Label htmlFor="watchlist-plate">{t("vehiclePlateOptional")}</Label>
                <Input
                  id="watchlist-plate"
                  type="text"
                  maxLength={24}
                  autoComplete="off"
                  value={blackPlate}
                  onChange={(event) => setBlackPlate(event.target.value)}
                  aria-invalid={Boolean(fieldErrors.vehiclePlateNumber)}
                  aria-describedby={fieldErrors.vehiclePlateNumber ? "watchlist-plate-error" : undefined}
                  className="h-11 rounded-xl bg-background/80 text-sm"
                />
                {fieldErrors.vehiclePlateNumber && <p id="watchlist-plate-error" role="alert" className="text-sm text-destructive">{fieldErrors.vehiclePlateNumber}</p>}
                <label htmlFor="watchlist-foreign-plate" className="flex min-h-11 cursor-pointer items-center gap-3 text-sm text-muted-foreground">
                  <Checkbox
                    id="watchlist-foreign-plate"
                    checked={blackForeignPlate}
                    onCheckedChange={(checked) => setBlackForeignPlate(checked === true)}
                    className="h-5 w-5 rounded-md"
                  />
                  {t("foreignRegistration")}
                </label>
              </div>

              <div className="grid gap-1.5 sm:col-span-2">
                <Label htmlFor="watchlist-reason">
                  {t("restrictionReason")} <span aria-hidden="true">*</span>
                </Label>
                <Textarea
                  id="watchlist-reason"
                  required
                  minLength={5}
                  maxLength={1000}
                  rows={3}
                  placeholder={t("reasonPlaceholder")}
                  value={blackReason}
                  onChange={(event) => setBlackReason(event.target.value)}
                  aria-invalid={Boolean(fieldErrors.reason)}
                  aria-describedby={fieldErrors.reason ? "watchlist-reason-error" : undefined}
                  className="min-h-24 rounded-xl bg-background/80 text-sm"
                />
                {fieldErrors.reason && <p id="watchlist-reason-error" role="alert" className="text-sm text-destructive">{fieldErrors.reason}</p>}
              </div>
            </div>

            <DialogFooter className="gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                size="touch"
                className="min-h-11 rounded-xl"
                onClick={() => setIsAddBlacklistOpen(false)}
              >
                {t("cancel")}
              </Button>
              <Button
                type="submit"
                size="touch"
                className="min-h-11 rounded-xl"
                disabled={loading}
              >
                {loading ? t("adding") : t("addToWatchlist")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <QRScannerModal
        isOpen={isScannerOpen}
        onClose={() => setIsScannerOpen(false)}
        onVerified={(data) => {
          router.push(`/checkin?token=${data.invitationId}`);
        }}
      />
    </div>
  );
}
