import {
  Activity,
  BarChart3,
  BellRing,
  Building2,
  ClipboardCheck,
  Eye,
  FileText,
  HardHat,
  LayoutDashboard,
  MailCheck,
  MessageSquareText,
  Package,
  ParkingCircle,
  QrCode,
  ScanLine,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Siren,
  Tablet,
  UserPlus,
  Users,
  Video,
  Webhook,
  type LucideIcon,
} from "lucide-react";
import { can, type Permission } from "@/lib/rbac-base";
import type { CurrentUser } from "@/types";

export interface NavItem {
  labelKey:
    | "itemDashboard"
    | "itemVisitors"
    | "itemNewWalkin"
    | "itemInvitations"
    | "itemSeries"
    | "itemGroup"
    | "itemBulk"
    | "itemPreregistrationReview"
    | "itemApprovals"
    | "itemCheckinDesk"
    | "itemSelfCheckinQueue"
    | "itemDeliveries"
    | "itemParking"
    | "itemMeetingRooms"
    | "itemSecurityGate"
    | "itemEmergencyMuster"
    | "itemContractors"
    | "itemDocuments"
    | "itemAnalytics"
    | "itemReports"
    | "itemFeedbackInbox"
    | "itemHostEmployees"
    | "itemOrganization"
    | "itemSelfCheckinPoints"
    | "itemIntegrations"
    | "itemNotifications"
    | "itemAuditTrail"
    | "itemSettings";
  href: string;
  icon: LucideIcon;
  permissions?: Permission[];
  badge?: "approvals" | "queue";
  accent?: "danger";
  targetBlank?: boolean;
  subItems?: NavItem[];
}

export interface NavGroup {
  labelKey:
    | "groupOverview"
    | "groupVisitors"
    | "groupFrontDesk"
    | "groupSafetyCompliance"
    | "groupInsights"
    | "groupPeopleSetup";
  storageKey: string;
  items: NavItem[];
}

export function getNavigationItemKey(groupId: string, itemId: string, href: string) {
  return `${groupId}:${itemId}:${href}`;
}

export const NAV_GROUPS: NavGroup[] = [
  {
    labelKey: "groupOverview",
    storageKey: "Overview",
    items: [
      { labelKey: "itemDashboard", href: "/", icon: LayoutDashboard, permissions: ["dashboard.view"] },
    ],
  },
  {
    labelKey: "groupVisitors",
    storageKey: "Visitors",
    items: [
      { labelKey: "itemVisitors", href: "/visitors", icon: Users, permissions: ["visitors.read"] },
      { labelKey: "itemNewWalkin", href: "/visitors/new", icon: UserPlus, permissions: ["walkin.create"] },
      {
        labelKey: "itemInvitations",
        href: "/invitations",
        icon: MailCheck,
        permissions: ["invitations.read.all", "invitations.read.own"],
        subItems: [
          { labelKey: "itemSeries", href: "/invitations/series", icon: Activity, permissions: ["invitations.series.manage"] },
          { labelKey: "itemGroup", href: "/invitations/group", icon: Users, permissions: ["invitations.create"] },
          { labelKey: "itemBulk", href: "/invitations/bulk", icon: FileText, permissions: ["invitations.bulk"] },
        ],
      },
      { labelKey: "itemPreregistrationReview", href: "/preregistrations", icon: ClipboardCheck, permissions: ["preregistration.read"] },
      { labelKey: "itemApprovals", href: "/approvals", icon: ShieldCheck, permissions: ["approvals.act"], badge: "approvals" },
    ],
  },
  {
    labelKey: "groupFrontDesk",
    storageKey: "Front desk",
    items: [
      { labelKey: "itemCheckinDesk", href: "/checkin", icon: QrCode, permissions: ["checkin.perform"] },
      { labelKey: "itemSelfCheckinQueue", href: "/desk/self-checkins", icon: ScanLine, permissions: ["selfcheckin.confirm"], badge: "queue" },
      { labelKey: "itemDeliveries", href: "/deliveries", icon: Package, permissions: ["deliveries.log", "deliveries.read.own", "deliveries.read.all"] },
      { labelKey: "itemParking", href: "/parking", icon: ParkingCircle, permissions: ["parking.read"] },
      { labelKey: "itemMeetingRooms", href: "/meeting-rooms", icon: Video, permissions: ["meetingRooms.read"] },
    ],
  },
  {
    labelKey: "groupSafetyCompliance",
    storageKey: "Safety & compliance",
    items: [
      { labelKey: "itemSecurityGate", href: "/security", icon: ShieldAlert, permissions: ["securityLogs.read"], accent: "danger" },
      { labelKey: "itemEmergencyMuster", href: "/muster", icon: Siren, permissions: ["muster.view", "muster.broadcast", "muster.manage"], accent: "danger" },
      { labelKey: "itemContractors", href: "/contractors", icon: HardHat, permissions: ["contractors.read"] },
      { labelKey: "itemDocuments", href: "/documents", icon: FileText, permissions: ["documents.read"] },
    ],
  },
  {
    labelKey: "groupInsights",
    storageKey: "Insights",
    items: [
      { labelKey: "itemAnalytics", href: "/analytics", icon: BarChart3, permissions: ["analytics.view"] },
      { labelKey: "itemReports", href: "/reports", icon: Activity, permissions: ["reports.view"] },
      { labelKey: "itemFeedbackInbox", href: "/feedback", icon: MessageSquareText, permissions: ["feedback.read"] },
    ],
  },
  {
    labelKey: "groupPeopleSetup",
    storageKey: "People & setup",
    items: [
      { labelKey: "itemHostEmployees", href: "/employees", icon: Building2, permissions: ["employees.read"] },
      { labelKey: "itemOrganization", href: "/organization", icon: Eye, permissions: ["org.manage"] },
      { labelKey: "itemSelfCheckinPoints", href: "/self-checkin/points", icon: Tablet, permissions: ["selfcheckin.manage"] },
      { labelKey: "itemIntegrations", href: "/integrations", icon: Webhook, permissions: ["integrations.manage"] },
      { labelKey: "itemNotifications", href: "/notifications", icon: BellRing, permissions: ["notifications.self"] },
      { labelKey: "itemAuditTrail", href: "/audit-logs", icon: Activity, permissions: ["audit.read"] },
      { labelKey: "itemSettings", href: "/settings", icon: Settings, permissions: ["settings.manage"] },
    ],
  },
];

export function isItemAllowed(user: CurrentUser | null | undefined, item: NavItem) {
  return !item.permissions?.length || item.permissions.some((permission) => can(user, permission));
}

export function getAllowedNavGroups(user: CurrentUser | null | undefined) {
  return NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items
      .map((item) => ({
        ...item,
        subItems: item.subItems?.filter((subItem) => isItemAllowed(user, subItem)),
      }))
      .filter((item) => isItemAllowed(user, item)),
  })).filter((group) => group.items.length > 0);
}

export function isNavItemActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}
