"use client";

import React, { useEffect, useRef, useState, type CSSProperties } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  AlertTriangle,
  Bell,
  ClipboardCheck,
  LayoutDashboard,
  MailCheck,
  Package,
  QrCode,
  ScanLine,
  Settings,
  ShieldAlert,
  Siren,
  UserPlus,
  Users,
  type LucideIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { Sidebar } from "./Sidebar";
import { Header } from "./Header";
import { CurrentUser } from "@/types";
import { getNavigationItemKey, isNavItemActive } from "./navigation";
import { getMusterQueueCounts } from "@/services/muster/muster-offline";
import {
  MUSTER_OFFLINE_CHANNEL,
  musterOfflineStore,
} from "@/services/muster/muster-offline-store";
import { syncMusterOfflineQueue } from "@/services/muster/muster-offline-sync";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";

interface MobileTab {
  labelKey:
    | "mobileHome"
    | "mobileGate"
    | "mobileScan"
    | "mobileMuster"
    | "mobileWalkin"
    | "mobileQueue"
    | "itemDeliveries"
    | "itemInvitations"
    | "itemApprovals"
    | "itemNotifications"
    | "itemDashboard"
    | "itemVisitors"
    | "itemAnalytics"
    | "itemSettings";
  href: string;
  icon: LucideIcon;
  badge?: "approvals" | "queue";
}

function getMobileTabs(role: CurrentUser["role"]): MobileTab[] {
  switch (role) {
    case "SECURITY_GUARD":
      return [
        { labelKey: "mobileHome", href: "/", icon: LayoutDashboard },
        { labelKey: "mobileGate", href: "/security", icon: ShieldAlert },
        { labelKey: "mobileScan", href: "/checkin", icon: QrCode },
        { labelKey: "mobileMuster", href: "/muster", icon: Bell },
      ];
    case "RECEPTIONIST":
      return [
        { labelKey: "mobileHome", href: "/", icon: LayoutDashboard },
        { labelKey: "mobileWalkin", href: "/visitors/new", icon: UserPlus },
        { labelKey: "mobileQueue", href: "/desk/self-checkins", icon: Users, badge: "queue" },
        { labelKey: "itemDeliveries", href: "/deliveries", icon: Package },
      ];
    case "EMPLOYEE":
      return [
        { labelKey: "mobileHome", href: "/", icon: LayoutDashboard },
        { labelKey: "itemInvitations", href: "/invitations", icon: MailCheck },
        { labelKey: "itemApprovals", href: "/approvals", icon: ClipboardCheck, badge: "approvals" },
        { labelKey: "itemNotifications", href: "/notifications", icon: Bell },
      ];
    default:
      return [
        { labelKey: "itemDashboard", href: "/", icon: LayoutDashboard },
        { labelKey: "itemVisitors", href: "/visitors", icon: Users },
        { labelKey: "itemAnalytics", href: "/analytics", icon: ScanLine },
        { labelKey: "mobileMuster", href: "/muster", icon: Siren },
        { labelKey: "itemSettings", href: "/settings", icon: Settings },
      ];
  }
}

interface ActiveMusterBannerEvent {
  id: string;
  type: "REAL" | "DRILL";
  kind: "FIRE" | "EARTHQUAKE" | "SECURITY" | "MEDICAL" | "OTHER";
  startedAt: string;
}

function parseActiveMusterEvents(value: unknown): ActiveMusterBannerEvent[] {
  if (!value || typeof value !== "object" || !("success" in value) || value.success !== true || !("data" in value) || !Array.isArray(value.data)) {
    throw new Error("Invalid emergency status response");
  }
  return value.data.map((event: unknown) => {
    if (
      !event ||
      typeof event !== "object" ||
      !("id" in event) ||
      typeof event.id !== "string" ||
      !("type" in event) ||
      (event.type !== "REAL" && event.type !== "DRILL") ||
      !("kind" in event) ||
      (event.kind !== "FIRE" &&
        event.kind !== "EARTHQUAKE" &&
        event.kind !== "SECURITY" &&
        event.kind !== "MEDICAL" &&
        event.kind !== "OTHER") ||
      !("startedAt" in event) ||
      typeof event.startedAt !== "string"
    ) {
      throw new Error("Invalid emergency status response");
    }
    return { id: event.id, type: event.type, kind: event.kind, startedAt: event.startedAt };
  });
}

function NavigationLoader() {
  const pathname = usePathname();
  const [visible, setVisible] = useState(false);
  const previousPath = useRef(pathname);

  useEffect(() => {
    if (previousPath.current !== pathname) {
      setVisible(false);
      previousPath.current = pathname;
    }
  }, [pathname]);

  useEffect(() => {
    const handleClick = (event: MouseEvent) => {
      const anchor = (event.target as HTMLElement).closest("a");
      if (anchor?.href && anchor.origin === window.location.origin) setVisible(true);
    };
    document.addEventListener("click", handleClick);
    return () => document.removeEventListener("click", handleClick);
  }, []);

  return visible ? (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-[100] h-0.5 overflow-hidden">
      <div className="h-full w-1/3 motion-safe:animate-pulse bg-brand shadow-glow" />
    </div>
  ) : null;
}

export function DashboardShell({
  currentUser,
  children,
}: {
  currentUser: CurrentUser | null;
  children: React.ReactNode;
}) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const pathname = usePathname();
  const mainRef = useRef<HTMLElement>(null);
  const tabs = getMobileTabs(currentUser?.role || "EMPLOYEE");
  const [badges, setBadges] = useState<{ approvals?: number; queue?: number }>({});
  const navT = useTranslations("nav");
  const mobileTabLabels: Record<MobileTab["labelKey"], string> = {
    mobileHome: navT("mobileHome"),
    mobileGate: navT("mobileGate"),
    mobileScan: navT("mobileScan"),
    mobileMuster: navT("mobileMuster"),
    mobileWalkin: navT("mobileWalkin"),
    mobileQueue: navT("mobileQueue"),
    itemDeliveries: navT("itemDeliveries"),
    itemInvitations: navT("itemInvitations"),
    itemApprovals: navT("itemApprovals"),
    itemNotifications: navT("itemNotifications"),
    itemDashboard: navT("itemDashboard"),
    itemVisitors: navT("itemVisitors"),
    itemAnalytics: navT("itemAnalytics"),
    itemSettings: navT("itemSettings"),
  };
  const musterT = useTranslations("muster");
  const emergencyKindLabels = {
    FIRE: musterT("kind.FIRE"),
    EARTHQUAKE: musterT("kind.EARTHQUAKE"),
    SECURITY: musterT("kind.SECURITY"),
    MEDICAL: musterT("kind.MEDICAL"),
    OTHER: musterT("kind.OTHER"),
  };
  const [activeMusterEvents, setActiveMusterEvents] = useState<ActiveMusterBannerEvent[]>([]);
  const [musterBannerError, setMusterBannerError] = useState(false);
  const [offlineMusterCounts, setOfflineMusterCounts] = useState({
    owned: 0,
    foreign: 0,
    failed: false,
  });
  const currentUserId = currentUser?.id;
  const organizationId = currentUser?.organizationId;

  useEffect(() => {
    if (!currentUserId || !organizationId) {
      setOfflineMusterCounts({ owned: 0, foreign: 0, failed: false });
      return;
    }

    let active = true;
    let refreshing = false;
    const refreshOfflineMusterCounts = async (sync = false) => {
      if (!active || refreshing || document.visibilityState === "hidden") return;
      refreshing = true;
      try {
        await musterOfflineStore.purgeExpiredSnapshots();
        let items = await musterOfflineStore.listMarks();
        if (active) {
          const counts = getMusterQueueCounts(items, currentUserId, organizationId);
          setOfflineMusterCounts({ owned: counts.owned, foreign: counts.foreign, failed: false });
        }
        const hasSyncableMarks = items.some(
          (item) =>
            item.actorUserId === currentUserId &&
            item.organizationId === organizationId &&
            (item.state === "PENDING" || item.state === "SYNCING") &&
            item.issue !== "AUTH_REQUIRED",
        );
        if (sync && hasSyncableMarks && navigator.onLine) {
          await syncMusterOfflineQueue({
            actorUserId: currentUserId,
            organizationId,
          });
          items = await musterOfflineStore.listMarks();
          if (active) {
            const counts = getMusterQueueCounts(items, currentUserId, organizationId);
            setOfflineMusterCounts({ owned: counts.owned, foreign: counts.foreign, failed: false });
          }
        }
      } catch {
        if (active) setOfflineMusterCounts({ owned: 0, foreign: 0, failed: true });
      } finally {
        refreshing = false;
      }
    };

    void refreshOfflineMusterCounts(true);
    const timer = window.setInterval(() => {
      if (!document.hidden) void refreshOfflineMusterCounts(true);
    }, 15_000);
    const handleOnline = () => void refreshOfflineMusterCounts(true);
    const handleVisibility = () => {
      if (!document.hidden) void refreshOfflineMusterCounts(true);
    };
    window.addEventListener("online", handleOnline);
    document.addEventListener("visibilitychange", handleVisibility);
    const channel = typeof BroadcastChannel !== "undefined"
      ? new BroadcastChannel(MUSTER_OFFLINE_CHANNEL)
      : null;
    if (channel) {
      channel.onmessage = (event: MessageEvent<{ type?: string }>) => {
        if (
          event.data?.type === "QUEUE_CHANGED" ||
          event.data?.type === "CLEAR_SENSITIVE_STATE"
        ) {
          void refreshOfflineMusterCounts(false);
        }
      };
    }

    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener("online", handleOnline);
      document.removeEventListener("visibilitychange", handleVisibility);
      channel?.close();
    };
  }, [currentUserId, organizationId]);

  useEffect(() => {
    if (!currentUser?.organizationId) {
      setActiveMusterEvents([]);
      setMusterBannerError(false);
      return;
    }

    let active = true;
    let controller: AbortController | null = null;
    const loadActiveMusterEvents = async () => {
      if (!active || document.visibilityState === "hidden" || controller) return;
      const requestController = new AbortController();
      controller = requestController;
      try {
        const response = await fetch("/api/muster/active", {
          cache: "no-store",
          signal: requestController.signal,
        });
        const body: unknown = await response.json();
        if (!response.ok) throw new Error("Unable to read active emergency status");
        const events = parseActiveMusterEvents(body);
        if (!active || requestController.signal.aborted) return;
        setActiveMusterEvents(events);
        setMusterBannerError(false);
      } catch (error) {
        if (
          active &&
          !requestController.signal.aborted &&
          !(error instanceof DOMException && error.name === "AbortError")
        ) {
          setMusterBannerError(true);
        }
      } finally {
        if (controller === requestController) controller = null;
      }
    };

    void loadActiveMusterEvents();
    const timer = window.setInterval(() => void loadActiveMusterEvents(), 15_000);
    const handleVisibility = () => {
      if (document.visibilityState === "hidden") {
        controller?.abort();
        controller = null;
      } else {
        void loadActiveMusterEvents();
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      active = false;
      controller?.abort();
      controller = null;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [currentUser?.organizationId]);

  useEffect(() => {
    const controller = new AbortController();
    const loadBadges = async () => {
      if (document.visibilityState === "hidden") return;
      try {
        const responses = await Promise.all([
          fetch("/api/approvals", { cache: "no-store", signal: controller.signal }),
          fetch("/api/self-checkin/sessions", { cache: "no-store", signal: controller.signal }),
        ]);
        if (responses.some((response) => !response.ok)) return;
        const [approvalsBody, queueBody]: unknown[] = await Promise.all(
          responses.map((response) => response.json())
        );
        if (controller.signal.aborted) return;
        const approvals =
          approvalsBody !== null &&
          typeof approvalsBody === "object" &&
          "data" in approvalsBody &&
          Array.isArray(approvalsBody.data)
            ? approvalsBody.data
            : undefined;
        const queue =
          queueBody !== null &&
          typeof queueBody === "object" &&
          "data" in queueBody &&
          Array.isArray(queueBody.data)
            ? queueBody.data
            : undefined;
        setBadges((current) => ({
          approvals: Array.isArray(approvals)
            ? approvals.filter(
                (item): item is { status: string } =>
                  item !== null &&
                  typeof item === "object" &&
                  "status" in item &&
                  typeof item.status === "string" &&
                  item.status === "PENDING"
              ).length
            : current.approvals,
          queue: Array.isArray(queue) ? queue.length : current.queue,
        }));
      } catch (error) {
        if (!(error instanceof DOMException && error.name === "AbortError")) return;
      }
    };
    void loadBadges();
    return () => controller.abort();
  }, [pathname]);

  useEffect(() => {
    mainRef.current?.focus({ preventScroll: true });
  }, [pathname]);

  useEffect(() => {
    if (history.scrollRestoration) history.scrollRestoration = "manual";
  }, []);

  const desktopOffset = sidebarCollapsed ? 76 : 260;
  const layoutStyle = {
    "--shell-offset": `${desktopOffset}px`,
  } as CSSProperties;

  return (
    <div className="overflow-x-hidden bg-background text-foreground md:flex">
      <NavigationLoader />
      <a
        href="#main-content"
        className="fixed left-3 top-3 z-[120] -translate-y-20 rounded-control bg-brand-gradient px-4 py-3 text-sm font-bold text-brand-on focus:translate-y-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:shadow-focus-glow"
      >
        {navT("skipToMainContent")}
      </a>
      <Sidebar
        currentUser={currentUser}
        isOpenMobile={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        badges={badges}
        onCollapsedChange={setSidebarCollapsed}
      />
      <div
        className="flex min-h-0 min-w-0 w-full flex-col md:[margin-inline-start:var(--shell-offset)] md:[width:calc(100%-var(--shell-offset))]"
        style={layoutStyle}
      >
        <Header
          currentUser={currentUser}
          onToggleMobileMenu={() => setMobileMenuOpen((open) => !open)}
        />
        {(activeMusterEvents.length > 0 || musterBannerError) && (
          <section aria-label={musterT("globalBannerLabel")} className="space-y-2 px-3 pt-3 sm:px-6 md:px-8">
            {musterBannerError && (
              <p role="alert" className="rounded-xl border border-warning-fg bg-warning-subtle px-4 py-3 text-sm font-semibold text-warning-fg">
                {musterT("bannerLoadError")}
              </p>
            )}
            {activeMusterEvents.map((event) => (
              <Link
                key={event.id}
                href={`/muster/events/${encodeURIComponent(event.id)}`}
                className="flex min-h-14 items-center justify-between gap-3 rounded-xl border-2 border-danger-fg bg-danger-subtle px-4 py-3 text-sm font-semibold text-danger-fg shadow-lg motion-safe:transition-colors hover:bg-danger-subtle/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
              >
                <span className="flex min-w-0 items-center gap-3">
                  <AlertTriangle className="h-5 w-5 shrink-0 text-danger-fg" />
                  <span className="flex min-w-0 flex-wrap items-center gap-2 font-extrabold">
                    {event.type === "DRILL" && <Badge tone="warning" className="font-black">{musterT("drill")}</Badge>}
                    <span>{event.type === "DRILL" ? musterT("activeDrillBanner") : musterT("activeEmergencyBanner")}</span>
                    <span className="text-xs font-semibold">{emergencyKindLabels[event.kind]}</span>
                  </span>
                </span>
                <span className="shrink-0 text-xs font-bold">{musterT("openRollCall")}</span>
              </Link>
            ))}
          </section>
        )}
        {(offlineMusterCounts.owned > 0 || offlineMusterCounts.foreign > 0 || offlineMusterCounts.failed) && (
          <section aria-label={musterT("offlineBannerLabel")} className="space-y-1 px-3 pt-3 sm:px-6 md:px-8">
            {offlineMusterCounts.failed && (
              <p role="alert" className="rounded-xl border border-danger-fg bg-danger-subtle px-4 py-3 text-sm font-semibold text-danger-fg">
                {musterT("offlineCountUnavailable")}
              </p>
            )}
            {offlineMusterCounts.owned > 0 && (
              <p role="status" className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-warning-fg bg-warning-subtle px-4 py-3 text-sm font-semibold text-warning-fg">
                <span>{musterT("offlineNotSyncedCount", { count: offlineMusterCounts.owned })}</span>
                <Link href="/muster" className="font-extrabold underline underline-offset-2">{musterT("openRollCall")}</Link>
              </p>
            )}
            {offlineMusterCounts.foreign > 0 && (
              <p role="status" className="rounded-xl border border-info-fg bg-info-subtle px-4 py-3 text-sm text-info-fg">
                {musterT("offlineOtherUserCount", { count: offlineMusterCounts.foreign })}
              </p>
            )}
          </section>
        )}
        <main
          id="main-content"
          ref={mainRef}
          tabIndex={-1}
          className="mx-auto w-full max-w-[1600px] min-w-0 scroll-mt-20 px-3 pb-[calc(5rem+env(safe-area-inset-bottom))] pt-4 outline-none sm:px-5 md:px-6 md:pb-8 md:pt-5 xl:px-8"
        >
          {children}
        </main>
      </div>
      <nav
        aria-label={navT("mobilePrimaryNavigation")}
        className="glass-toolbar fixed inset-x-0 bottom-0 z-50 grid h-[calc(4.25rem+env(safe-area-inset-bottom))] border-t pb-[env(safe-area-inset-bottom)] md:hidden"
        style={{ gridTemplateColumns: `repeat(${tabs.length + 1}, minmax(0, 1fr))` }}
      >
        {tabs.map((tab) => {
          const active = isNavItemActive(pathname, tab.href);
          const Icon = tab.icon;
          const badge = tab.badge ? badges[tab.badge] : undefined;
          return (
            <Link
              key={getNavigationItemKey(currentUser?.role ?? "default", tab.labelKey, tab.href)}
              href={tab.href}
              aria-current={active ? "page" : undefined}
              title={mobileTabLabels[tab.labelKey]}
              className={`relative flex min-h-11 min-w-0 flex-col items-center justify-center gap-0.5 border-t-2 px-0.5 text-xs font-semibold leading-5 motion-safe:transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus-ring ${
                active ? "border-brand-fg bg-brand/10 text-brand-fg" : "border-transparent text-text-muted hover:bg-surface-hover/50"
              }`}
            >
              <span className="relative">
                <Icon className="h-5 w-5" aria-hidden="true" />
                {badge !== undefined && badge > 0 && (
                  <Badge tone="danger" className="absolute -right-4 -top-2 min-h-5 min-w-5 justify-center px-1 py-0 text-xs leading-4">
                    {badge > 99 ? "99+" : badge}
                  </Badge>
                )}
              </span>
              <span className="max-w-full truncate px-0.5">{mobileTabLabels[tab.labelKey]}</span>
            </Link>
          );
        })}
        <Button
          type="button"
          variant="ghost"
          size="touch"
          onClick={() => setMobileMenuOpen(true)}
          aria-haspopup="dialog"
          aria-expanded={mobileMenuOpen}
          className={`min-w-0 flex-col gap-0.5 rounded-none border-x-0 border-b-0 border-t-2 px-0.5 text-xs leading-5 ${
            mobileMenuOpen ? "border-brand-fg bg-brand/10 text-brand-fg" : "border-transparent text-text-muted"
          }`}
        >
          <Users className="h-5 w-5" aria-hidden="true" />
          <span className="max-w-full truncate">{navT("mobileMore")}</span>
        </Button>
      </nav>
      {currentUser?.role === "EMPLOYEE" && (
        <Link
          href="/invitations/new"
          aria-label={navT("mobileInviteVisitor")}
          className="fixed bottom-[calc(5.25rem+env(safe-area-inset-bottom))] right-4 z-[55] flex min-h-12 items-center gap-2 rounded-pill bg-brand-gradient px-4 text-sm font-bold text-brand-on shadow-brand-glow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring md:hidden"
        >
          <UserPlus className="h-4 w-4" aria-hidden="true" />
          {navT("mobileInvite")}
        </Link>
      )}
    </div>
  );
}

