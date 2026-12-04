"use client";

import { useLayoutEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  ChevronDown,
  ChevronRight,
  MoreHorizontal,
  PanelLeftClose,
  PanelLeftOpen,
  ShieldCheck,
  UserCircle,
} from "lucide-react";
import { CurrentUser } from "@/types";
import { clearOfflineStorage } from "@/lib/offline-db";
import {
  getAllowedNavGroups,
  getNavigationItemKey,
  isNavItemActive,
  type NavGroup,
  type NavItem,
} from "./navigation";
import { Button, IconButton } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Drawer } from "@/components/ui/Dialog";
import { Dropdown } from "@/components/ui/Dropdown";
import { Tooltip } from "@/components/ui/Tooltip";
import { ScrollArea } from "@/components/ui/scroll-area";

interface SidebarProps {
  currentUser?: CurrentUser | null;
  isOpenMobile?: boolean;
  onCloseMobile?: () => void;
  badges?: { approvals?: number; queue?: number };
  onCollapsedChange?: (collapsed: boolean) => void;
  defaultCollapsed?: boolean;
}

const COLLAPSED_KEY = "entrivo_sidebar_collapsed";
const GROUPS_KEY = "entrivo_sidebar_groups";

function Brand({ collapsed }: { collapsed: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-primary text-primary-foreground shadow-sm">
        <ShieldCheck className="h-5 w-5" />
      </div>
      {!collapsed && (
        <div className="min-w-0">
          <span className="text-sm font-extrabold tracking-tight text-text">ENTRIVO</span>
        </div>
      )}
    </div>
  );
}

function NavLink({
  item,
  pathname,
  collapsed,
  badge,
  onNavigate,
  label,
}: {
  item: NavItem;
  pathname: string;
  collapsed: boolean;
  badge?: number;
  onNavigate?: () => void;
  label: string;
}) {
  const active = isNavItemActive(pathname, item.href);
  const Icon = item.icon;
  const link = (
    <Link
      href={item.href}
      onClick={onNavigate}
      aria-label={collapsed ? label : undefined}
      aria-current={active ? "page" : undefined}
      className={`group relative flex min-h-10 items-center rounded-control text-sm font-medium motion-safe:transition-all duration-180 ease-premium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring ${
        collapsed ? "justify-center px-2" : "justify-between gap-2 px-3"
      } ${
        active
          ? item.accent === "danger"
            ? "bg-danger-soft text-danger-soft-fg before:absolute before:left-0 before:top-1/2 before:h-5 before:w-0.5 before:-translate-y-1/2 before:rounded-full before:bg-destructive before:content-['']"
            : "bg-primary-soft text-primary before:absolute before:start-0 before:top-1/2 before:h-5 before:w-0.5 before:-translate-y-1/2 before:rounded-full before:bg-primary before:content-['']"
          : item.accent === "danger"
            ? "text-danger-fg hover:bg-danger-subtle/60"
            : "text-text-muted hover:bg-surface-hover/70 hover:text-text"
      }`}
    >
      <span className={`flex min-w-0 items-center ${collapsed ? "" : "gap-2.5"}`}>
        <Icon className={`h-[18px] w-[18px] shrink-0 ${active && item.accent !== "danger" ? "text-brand-fg" : ""}`} />
        {!collapsed && <span className="truncate">{label}</span>}
      </span>
      {!collapsed && badge !== undefined && badge > 0 && (
        <Badge tone="danger" className="min-h-6 min-w-6 justify-center px-1.5 py-0 text-[11px] leading-5">
          {badge > 99 ? "99+" : badge}
        </Badge>
      )}
    </Link>
  );
  return collapsed ? (
    <Tooltip content={label} className="w-full">
      {link}
    </Tooltip>
  ) : link;
}

export function Sidebar({
  currentUser,
  isOpenMobile = false,
  onCloseMobile,
  badges,
  onCollapsedChange,
  defaultCollapsed = false,
}: SidebarProps) {
  const t = useTranslations("nav");
  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(defaultCollapsed);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});
  const [loggingOut, setLoggingOut] = useState(false);

  useLayoutEffect(() => {
    const savedCollapsed = localStorage.getItem(COLLAPSED_KEY) === "true";
    setCollapsed(savedCollapsed);
    onCollapsedChange?.(savedCollapsed);
    try {
      const saved = JSON.parse(localStorage.getItem(GROUPS_KEY) || "{}") as Record<string, boolean>;
      setOpenGroups(saved);
    } catch {
      setOpenGroups({});
    }
  }, [onCollapsedChange]);

  const groups = useMemo(() => getAllowedNavGroups(currentUser), [currentUser]);
  const groupLabels: Record<NavGroup["labelKey"], string> = {
    groupOverview: t("groupOverview"),
    groupVisitors: t("groupVisitors"),
    groupFrontDesk: t("groupFrontDesk"),
    groupSafetyCompliance: t("groupSafetyCompliance"),
    groupInsights: t("groupInsights"),
    groupPeopleSetup: t("groupPeopleSetup"),
  };
  const itemLabels: Record<NavItem["labelKey"], string> = {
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
  };
  const roleLabels: Record<CurrentUser["role"], string> = {
    SUPER_ADMIN: t("role.SUPER_ADMIN"),
    ORG_ADMIN: t("role.ORG_ADMIN"),
    RECEPTIONIST: t("role.RECEPTIONIST"),
    SECURITY_GUARD: t("role.SECURITY_GUARD"),
    EMPLOYEE: t("role.EMPLOYEE"),
  };

  const toggleCollapsed = () => {
    const next = !collapsed;
    localStorage.setItem(COLLAPSED_KEY, String(next));
    setCollapsed(next);
    onCollapsedChange?.(next);
  };

  const toggleGroup = (storageKey: string) => {
    setOpenGroups((current) => {
      const next = {
        ...current,
        [storageKey]: current[storageKey] === false ? true : false,
      };
      localStorage.setItem(GROUPS_KEY, JSON.stringify(next));
      return next;
    });
  };

  const handleLogout = async () => {
    setLoggingOut(true);
    await clearOfflineStorage();
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  };

  const userMenuItems = [
    { id: "profile", label: t("profile"), onSelect: () => router.push("/settings") },
    {
      id: "language",
      label: t("language"),
      onSelect: () => window.dispatchEvent(new Event("entrivo:open-language-picker")),
    },
    {
      id: "logout",
      label: t("logOut"),
      onSelect: () => void handleLogout(),
      disabled: loggingOut,
      danger: true,
    },
  ];

  const renderNav = (group: NavGroup, mobile = false) => {
    const isOpen = mobile ? true : openGroups[group.storageKey] !== false;
    const groupButton = (
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={() => (mobile ? undefined : toggleGroup(group.storageKey))}
        disabled={mobile}
        aria-expanded={mobile ? undefined : isOpen}
        aria-label={collapsed && !mobile ? groupLabels[group.labelKey] : undefined}
        className={`flex min-h-8 w-full items-center rounded-control py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-text-muted hover:bg-transparent ${
          collapsed && !mobile ? "justify-center" : "justify-between px-3"
        }`}
      >
        {(!collapsed || mobile) && <span>{groupLabels[group.labelKey]}</span>}
        {!mobile && !collapsed && (isOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />)}
      </Button>
    );
    return (
      <section key={group.storageKey} className="space-y-1">
        {collapsed && !mobile ? (
          <Tooltip content={groupLabels[group.labelKey]} className="w-full">
            {groupButton}
          </Tooltip>
        ) : groupButton}
        {(isOpen || mobile) && (
          <div className="space-y-0.5">
            {group.items.map((item) => (
              <div key={getNavigationItemKey(group.storageKey, item.labelKey, item.href)}>
                <NavLink
                  item={item}
                  pathname={pathname}
                  collapsed={collapsed && !mobile}
                  badge={item.badge ? badges?.[item.badge] : undefined}
                  onNavigate={mobile ? onCloseMobile : undefined}
                  label={itemLabels[item.labelKey]}
                />
                {item.subItems && item.subItems.length > 0 && !collapsed && (
                  <div className="ml-5 mt-0.5 border-l border-hairline pl-2">
                    {item.subItems.map((subItem) => (
                      <NavLink
                        key={getNavigationItemKey(group.storageKey, subItem.labelKey, subItem.href)}
                        item={subItem}
                        pathname={pathname}
                        collapsed={false}
                        onNavigate={mobile ? onCloseMobile : undefined}
                        label={itemLabels[subItem.labelKey]}
                      />
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    );
  };

  const desktop = (
    <aside
      aria-label={t("primaryNavigation")}
      className={`fixed inset-y-0 start-0 z-40 hidden h-screen flex-col border-e border-sidebar-border bg-sidebar text-sidebar-foreground motion-safe:transition-[width] md:flex ${
        collapsed ? "w-[76px]" : "w-[260px]"
      }`}
    >
      <div className={`flex h-16 shrink-0 items-center border-b border-hairline ${collapsed ? "justify-center px-2" : "justify-between px-5"}`}>
        <Link href="/" aria-label={t("dashboardBrandLink")} className="rounded-control focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring">
          <Brand collapsed={collapsed} />
        </Link>
        {!collapsed && (
          <IconButton onClick={toggleCollapsed} label={t("collapseSidebar")} variant="ghost" size="sm">
            <PanelLeftClose className="h-4 w-4" />
          </IconButton>
        )}
      </div>
      {collapsed && (
        <IconButton onClick={toggleCollapsed} label={t("expandSidebar")} variant="ghost" size="md" className="mx-auto mt-2">
          <PanelLeftOpen className="h-4 w-4" />
        </IconButton>
      )}
      {!collapsed && (
        <div className="mx-3 mt-3 flex min-w-0 items-center gap-2.5 rounded-card border border-border/60 bg-muted/35 px-3 py-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-control bg-primary/10 text-xs font-bold text-primary">
            {currentUser?.organizationName?.charAt(0) ||
              t("organizationFallback").charAt(0)}
          </span>
          <div className="min-w-0">
            <p className="truncate text-[10px] font-semibold uppercase tracking-[0.14em] text-text-muted">{t("organization")}</p>
            <p className="truncate text-sm font-semibold text-text">{currentUser?.organizationName || t("organizationFallback")}</p>
          </div>
        </div>
      )}
      <ScrollArea className="flex-1 px-3 py-3">
        <nav aria-label={t("primaryNavigation")} className="space-y-3">
          {groups.map((group) => renderNav(group))}
        </nav>
      </ScrollArea>
      <div className="shrink-0 border-t border-hairline p-3">
        <div className={`flex items-center ${collapsed ? "justify-center" : "justify-between gap-2"}`}>
          {!collapsed && (
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-control bg-brand/10 text-sm font-bold text-brand-fg ring-1 ring-brand-fg/15">
                {currentUser?.name?.charAt(0) || <UserCircle className="h-5 w-5" aria-hidden="true" />}
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-text">{currentUser?.name || t("user")}</p>
                <p className="truncate text-xs font-semibold uppercase tracking-wide text-brand-fg">
                  {currentUser?.role ? roleLabels[currentUser.role] : ""}
                </p>
              </div>
            </div>
          )}
          <Dropdown
            label={t("userActions")}
            trigger={
              collapsed ? (
                currentUser?.name?.charAt(0) || (
                  <UserCircle className="h-5 w-5" aria-hidden="true" />
                )
              ) : (
                <MoreHorizontal className="h-5 w-5" aria-hidden="true" />
              )
            }
            items={userMenuItems}
            variant="ghost"
            triggerClassName={
              collapsed
                ? "h-10 w-10 !gap-0 !px-0 rounded-pill"
                : "h-10 w-10 !gap-0 !px-0"
            }
            showChevron={false}
            align={collapsed ? "left" : "right"}
          />
        </div>
      </div>
    </aside>
  );

  const mobileSheet = (
    <Drawer
      open={isOpenMobile}
      onClose={onCloseMobile ?? (() => undefined)}
      title={t("mobileNavigation")}
      closeLabel={t("closeMenu")}
      side="left"
      className="!max-w-[360px] !p-0 !border-0 !bg-transparent !shadow-none"
    >
      <aside
        aria-label={t("mobileNavigation")}
        className="glass-nav flex h-full min-h-0 flex-col overflow-hidden rounded-r-panel border-r"
      >
        <div className="flex min-h-16 shrink-0 items-center border-b border-hairline px-4">
          <Brand collapsed={false} />
        </div>
        <nav className="flex-1 overflow-y-auto px-3 py-4">
          <div className="space-y-4">{groups.map((group) => renderNav(group, true))}</div>
        </nav>
        <div className="border-t border-hairline p-3 text-sm text-text">
          {currentUser?.name || t("user")}
        </div>
      </aside>
    </Drawer>
  );

  return (
    <>
      {desktop}
      {mobileSheet}
    </>
  );
}
