export type VisitorStatusTone = "success" | "neutral" | "info" | "warning" | "danger";

export function getVisitorStatusTone(value: string): VisitorStatusTone {
  const status = value.trim().toUpperCase().replaceAll(" ", "_");
  if (["INSIDE", "ACTIVE", "APPROVED", "CHECKED_IN", "COMPLETED", "CONFIRMED"].includes(status)) return "success";
  if (["WATCHLIST", "WATCHLISTED", "BLOCKED", "BLACKLISTED", "REJECTED", "CANCELLED", "EXPIRED", "OVERSTAY", "OVERSTAYED"].includes(status)) return "danger";
  if (["EXPECTED", "INVITED", "SCHEDULED", "VENDOR", "REGULAR_VENDOR"].includes(status)) return "info";
  if (["PENDING", "WAITING", "IN_PROGRESS", "OVERDUE", "VIP"].includes(status)) return "warning";
  return "neutral";
}

export interface VisitorActionPermissions {
  canManage: boolean;
  canInvite: boolean;
  canDelete: boolean;
  canManageBlacklist: boolean;
  isInside: boolean;
  hasActiveCheckIn: boolean;
}

export function getVisitorActionAvailability(permissions: VisitorActionPermissions) {
  return {
    checkIn: permissions.canManage && !permissions.isInside,
    checkOut: permissions.canManage && permissions.isInside && permissions.hasActiveCheckIn,
    profile: true,
    quickView: true,
    invite: permissions.canInvite,
    printBadge: permissions.canManage && permissions.isInside && permissions.hasActiveCheckIn,
    toggleWatchlist: permissions.canManageBlacklist,
    toggleVendor: permissions.canManage,
    delete: permissions.canDelete,
  };
}
