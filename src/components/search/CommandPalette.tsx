"use client";

import React, { useState, useEffect, useRef, useMemo } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  Search,
  Users,
  UserCheck,
  Calendar,
  ShieldCheck,
  X,
  History,
  Trash2,
  CornerDownLeft,
} from "lucide-react";
import type { CurrentUser } from "@/types";
import {
  getAllowedNavGroups,
  type NavGroup,
  type NavItem,
} from "@/components/layout/navigation";
import { Dialog } from "@/components/ui/Dialog";
import { Badge } from "@/components/ui/Badge";
import { Button, IconButton } from "@/components/ui/Button";

export interface SearchResult {
  type: string;
  title: string;
  subtitle: string;
  url: string;
}

interface RecentSearchItem {
  query: string;
  title: string;
  subtitle: string;
  url: string;
  type: string;
  timestamp: number;
}

const RECENT_SEARCHES_KEY = "entrivo_recent_searches";
const MAX_RECENT_ITEMS = 6;

export function CommandPalette({
  isOpen,
  onClose,
  currentUser,
}: {
  isOpen: boolean;
  onClose: () => void;
  currentUser?: CurrentUser | null;
}) {
  const t = useTranslations("nav");
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [recentItems, setRecentItems] = useState<RecentSearchItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const navigationLabels = useMemo<
    Record<NavItem["labelKey"] | NavGroup["labelKey"], string>
  >(() => ({
    itemDashboard: t("itemDashboard"),
    itemVisitors: t("itemVisitors"),
    itemNewWalkin: t("itemNewWalkin"),
    itemInvitations: t("itemInvitations"),
    itemSeries: t("itemSeries"),
    itemGroup: t("itemGroup"),
    itemBulk: t("itemBulk"),
    itemPreregistrationReview: t("itemPreregistrationReview"),
    itemApprovals: t("itemApprovals"),
    itemCheckinDesk: t("itemCheckinDesk"),
    itemSelfCheckinQueue: t("itemSelfCheckinQueue"),
    itemDeliveries: t("itemDeliveries"),
    itemParking: t("itemParking"),
    itemMeetingRooms: t("itemMeetingRooms"),
    itemSecurityGate: t("itemSecurityGate"),
    itemEmergencyMuster: t("itemEmergencyMuster"),
    itemContractors: t("itemContractors"),
    itemDocuments: t("itemDocuments"),
    itemAnalytics: t("itemAnalytics"),
    itemReports: t("itemReports"),
    itemFeedbackInbox: t("itemFeedbackInbox"),
    itemHostEmployees: t("itemHostEmployees"),
    itemOrganization: t("itemOrganization"),
    itemSelfCheckinPoints: t("itemSelfCheckinPoints"),
    itemIntegrations: t("itemIntegrations"),
    itemNotifications: t("itemNotifications"),
    itemAuditTrail: t("itemAuditTrail"),
    itemSettings: t("itemSettings"),
    groupOverview: t("groupOverview"),
    groupVisitors: t("groupVisitors"),
    groupFrontDesk: t("groupFrontDesk"),
    groupSafetyCompliance: t("groupSafetyCompliance"),
    groupInsights: t("groupInsights"),
    groupPeopleSetup: t("groupPeopleSetup"),
  }), [t]);
  const resultTypeLabels: Record<string, string> = {
    VISITOR: t("resultVisitor"),
    EMPLOYEE: t("resultEmployee"),
    INVITATION: t("resultInvitation"),
    ACTIVE_BADGE: t("resultActiveBadge"),
    NAVIGATION: t("resultNavigation"),
    CREATE: t("resultCreate"),
    OTHER: t("resultOther"),
  };
  const navigationItems: SearchResult[] = useMemo(
    () =>
      currentUser
        ? getAllowedNavGroups(currentUser).flatMap((group) =>
        group.items.flatMap((item) => [
          {
            type: "NAVIGATION",
            title: navigationLabels[item.labelKey],
            subtitle: navigationLabels[group.labelKey],
            url: item.href,
          },
          ...(item.subItems || []).map((subItem) => ({
            type: "CREATE",
            title: navigationLabels[subItem.labelKey],
            subtitle: `${navigationLabels[item.labelKey]} · ${navigationLabels[group.labelKey]}`,
            url: subItem.href,
          })),
        ])
      )
        : [],
    [currentUser, navigationLabels]
  );
  const createItems: SearchResult[] = useMemo(
    () =>
      currentUser
        ? [
        { type: "CREATE", title: t("newWalkin"), subtitle: t("createAction"), url: "/visitors/new" },
        { type: "CREATE", title: t("scanQr"), subtitle: t("createAction"), url: "/checkin" },
        { type: "CREATE", title: t("newInvitation"), subtitle: t("createAction"), url: "/invitations/new" },
      ].filter((item) =>
        item.url === "/visitors/new"
          ? navigationItems.some((entry) => entry.url === "/visitors/new")
          : item.url === "/invitations/new"
            ? navigationItems.some((entry) => entry.url === "/invitations")
            : navigationItems.some((entry) => entry.url === "/checkin")
      )
        : [],
    [currentUser, navigationItems, t]
  );

  const inputRef = useRef<HTMLInputElement>(null);
  const resultsContainerRef = useRef<HTMLDivElement>(null);

  // Load recent searches from localStorage
  useEffect(() => {
    try {
      const stored = localStorage.getItem(RECENT_SEARCHES_KEY);
      if (stored) {
        setRecentItems(JSON.parse(stored));
      }
    } catch {
      // Ignore localStorage errors
    }
  }, [isOpen]);

  // Auto focus input when opened
  useEffect(() => {
    if (isOpen) {
      setQuery("");
      setResults([]);
      setSelectedIndex(0);
      setTimeout(() => {
        inputRef.current?.focus();
      }, 50);
    }
  }, [isOpen]);

  // Debounced search query
  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 1) {
      setResults([]);
      setIsLoading(false);
      setSelectedIndex(0);
      return;
    }

    const localMatches = [...createItems, ...navigationItems].filter((item) =>
      `${item.title} ${item.subtitle}`.toLowerCase().includes(trimmed.toLowerCase())
    );
    setResults(localMatches);
    setSelectedIndex(0);
    if (trimmed.length < 2) {
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(query.trim())}`);
        const data = await res.json();
        if (data.results) {
          setResults([...localMatches, ...data.results]);
          setSelectedIndex(0);
        }
      } catch {
        setResults(localMatches);
      } finally {
        setIsLoading(false);
      }
    }, 180);

    return () => clearTimeout(timer);
  }, [query, navigationItems, createItems]);

  // Save selected item to recents
  const saveToRecents = (item: SearchResult) => {
    try {
      const updated: RecentSearchItem[] = [
        {
          query: query.trim() || item.title,
          title: item.title,
          subtitle: item.subtitle || "",
          url: item.url,
          type: item.type,
          timestamp: Date.now(),
        },
        ...recentItems.filter((r) => r.url !== item.url),
      ].slice(0, MAX_RECENT_ITEMS);

      setRecentItems(updated);
      localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(updated));
    } catch {
      // Ignore localStorage errors
    }
  };

  const clearRecents = (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      localStorage.removeItem(RECENT_SEARCHES_KEY);
      setRecentItems([]);
    } catch {
      // Ignore
    }
  };

  const handleSelect = (item: SearchResult) => {
    saveToRecents(item);
    onClose();
    router.push(item.url);
  };

  // Keyboard navigation
  const handleKeyDown = (e: React.KeyboardEvent) => {
    const listLength = query.trim().length >= 1 ? results.length : recentItems.length;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIndex((prev) => (listLength > 0 ? (prev + 1) % listLength : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIndex((prev) => (listLength > 0 ? (prev - 1 + listLength) % listLength : 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (query.trim().length >= 1 && results[selectedIndex]) {
        handleSelect(results[selectedIndex]);
      } else if (query.trim().length < 1 && recentItems[selectedIndex]) {
        handleSelect(recentItems[selectedIndex]);
      }
    } else if (e.key === "Escape") {
      e.preventDefault();
      onClose();
    }
  };

  // Scroll active item into view
  useEffect(() => {
    if (resultsContainerRef.current) {
      const activeEl = resultsContainerRef.current.querySelector('[data-selected="true"]');
      if (activeEl) {
        activeEl.scrollIntoView({ block: "nearest" });
      }
    }
  }, [selectedIndex]);

  if (!isOpen) return null;

  return (
    <Dialog
      open={isOpen}
      onClose={onClose}
      title={t("search")}
      closeLabel={t("close")}
      className="!max-w-2xl !overflow-hidden !p-0"
    >
      <div
        className="flex max-h-[min(80vh,48rem)] flex-col overflow-hidden"
        onKeyDown={handleKeyDown}
      >
        <div className="relative flex items-center gap-3 border-b border-border bg-surface-secondary p-4">
          <Search className={`h-5 w-5 shrink-0 ${isLoading ? "motion-safe:animate-pulse text-brand-fg" : "text-text-muted"}`} />
          <input
            ref={inputRef}
            type="text"
            placeholder={t("searchPlaceholder")}
            aria-label={t("search")}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="min-h-11 w-full rounded-control border border-strong bg-surface px-3 text-base text-text placeholder:text-text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
          />
          {query ? (
            <IconButton
              type="button"
              onClick={() => {
                setQuery("");
                inputRef.current?.focus();
              }}
              label={t("clear")}
              variant="ghost"
              size="md"
            >
              <X aria-hidden="true" className="h-4 w-4" />
            </IconButton>
          ) : (
            <span className="hidden shrink-0 rounded-control border border-border bg-surface px-2 py-1 text-xs text-text-muted sm:inline-block">
              {t("escToClose")}
            </span>
          )}
        </div>

        <div ref={resultsContainerRef} className="space-y-1 divide-y divide-border overflow-y-auto p-2">
          {query.trim().length >= 1 ? (
            results.length === 0 ? (
              <div className="p-8 text-center text-sm text-text-muted">
                {isLoading ? t("searchingRecords") : t("noMatches", { query })}
              </div>
            ) : (
              <div>
                <div className="px-3 py-2 text-xs font-bold uppercase tracking-wider text-text-muted">
                  {t("matches", { count: results.length })}
                </div>
                {results.map((r, idx) => {
                  const isSelected = selectedIndex === idx;
                  return (
                    <button
                      key={r.url + idx}
                      type="button"
                      data-selected={isSelected}
                      aria-pressed={isSelected}
                      onClick={() => handleSelect(r)}
                      onMouseEnter={() => setSelectedIndex(idx)}
                      className={`flex min-h-14 w-full items-center justify-between rounded-control border p-3 text-left motion-safe:transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring ${
                        isSelected ? "border-brand bg-brand/10" : "border-transparent hover:bg-surface-hover"
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-control border border-strong bg-surface-secondary">
                          {r.type === "VISITOR" && <Users className="h-5 w-5 text-brand-fg" />}
                          {r.type === "EMPLOYEE" && <UserCheck className="h-5 w-5 text-info-fg" />}
                          {r.type === "INVITATION" && <Calendar className="h-5 w-5 text-warning-fg" />}
                          {r.type === "ACTIVE_BADGE" && <ShieldCheck className="h-5 w-5 text-success-fg" />}
                        </div>
                        <div className="min-w-0">
                          <span className="block truncate text-sm font-bold text-text">{r.title}</span>
                          <span className="block truncate text-sm text-text-muted">{r.subtitle}</span>
                        </div>
                      </div>

                      <div className="ml-3 flex shrink-0 items-center gap-2">
                        <Badge tone={r.type === "VISITOR" ? "info" : r.type === "INVITATION" ? "warning" : r.type === "ACTIVE_BADGE" ? "success" : "neutral"}>
                          {resultTypeLabels[r.type] || resultTypeLabels.OTHER}
                        </Badge>
                        {isSelected && <CornerDownLeft aria-hidden="true" className="h-4 w-4 text-brand-fg" />}
                      </div>
                    </button>
                  );
                })}
              </div>
            )
          ) : (
            <div>
              <div className="flex items-center justify-between px-3 py-2 text-xs font-bold uppercase tracking-wider text-text-muted">
                <span className="flex items-center gap-1.5">
                  <History aria-hidden="true" className="h-4 w-4" /> {t("recentItems")}
                </span>
                {recentItems.length > 0 && (
                  <Button
                    type="button"
                    onClick={clearRecents}
                    variant="ghost"
                    size="sm"
                    className="text-danger-fg"
                  >
                    <Trash2 aria-hidden="true" className="h-4 w-4" /> {t("clear")}
                  </Button>
                )}
              </div>

              {recentItems.length === 0 ? (
                <div className="p-8 text-center text-sm text-text-muted">
                  {t("typeToSearch")}
                </div>
              ) : (
                recentItems.map((r, idx) => {
                  const isSelected = selectedIndex === idx;
                  return (
                    <button
                      key={r.url + idx}
                      type="button"
                      data-selected={isSelected}
                      aria-pressed={isSelected}
                      onClick={() => handleSelect(r)}
                      onMouseEnter={() => setSelectedIndex(idx)}
                      className={`flex min-h-14 w-full items-center justify-between rounded-control border p-3 text-left motion-safe:transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring ${
                        isSelected ? "border-brand bg-brand/10" : "border-transparent hover:bg-surface-hover"
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <History aria-hidden="true" className="h-5 w-5 shrink-0 text-text-muted" />
                        <div className="min-w-0">
                          <span className="block truncate text-sm font-semibold text-text">{r.title}</span>
                          <span className="block truncate text-sm text-text-muted">{r.query}</span>
                        </div>
                      </div>

                      <div className="ml-3 flex shrink-0 items-center gap-2">
                        <Badge tone="neutral">
                          {resultTypeLabels[r.type] || resultTypeLabels.OTHER}
                        </Badge>
                        {isSelected && <CornerDownLeft aria-hidden="true" className="h-4 w-4 text-brand-fg" />}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-surface-secondary p-3 text-xs text-text-muted">
          <div className="flex flex-wrap items-center gap-3">
            <span className="flex items-center gap-1">
              <kbd className="rounded-control border border-border bg-surface px-1.5 py-0.5 font-mono text-xs text-text">↑↓</kbd> {t("navigate")}
            </span>
            <span className="flex items-center gap-1">
              <kbd className="rounded-control border border-border bg-surface px-1.5 py-0.5 font-mono text-xs text-text">↵</kbd> {t("select")}
            </span>
            <span className="flex items-center gap-1">
              <kbd className="rounded-control border border-border bg-surface px-1.5 py-0.5 font-mono text-xs text-text">Esc</kbd> {t("close")}
            </span>
          </div>
        </div>
      </div>
    </Dialog>
  );
}
