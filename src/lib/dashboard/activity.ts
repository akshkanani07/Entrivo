import { Prisma, PrismaClient } from "@prisma/client";
import { prisma as defaultPrisma } from "@/lib/db";
import { can } from "@/lib/rbac-base";
import { CurrentUser } from "@/types";
import { ActivityEventItem, ActivityFeedResponse } from "./stats-types";

type ActivityCursorSource = "approval" | "badge" | "checkin" | "checkout";

interface ActivityCursor {
  createdAt: Date;
  source: ActivityCursorSource;
  rowId: string;
}

function decodeActivityCursor(value: string): ActivityCursor | null {
  try {
    const bytes = Buffer.from(value, "base64url");
    if (bytes.toString("base64url") !== value) return null;

    const payload: unknown = JSON.parse(bytes.toString("utf8"));
    if (typeof payload !== "object" || payload === null || !("createdAt" in payload) || !("id" in payload)) {
      return null;
    }

    const { createdAt, id } = payload;
    if (typeof createdAt !== "string" || typeof id !== "string") return null;
    const date = new Date(createdAt);
    if (Number.isNaN(date.getTime()) || date.toISOString() !== createdAt) return null;

    const source = (["approval", "badge", "checkin", "checkout"] as const).find((candidate) =>
      id.startsWith(`${candidate}_`)
    );
    if (!source) return null;

    const rowId = id.slice(source.length + 1);
    if (!rowId || rowId.length > 128) return null;
    return { createdAt: date, source, rowId };
  } catch {
    return null;
  }
}

export function isValidActivityCursor(value: string): boolean {
  return decodeActivityCursor(value) !== null;
}

function encodeActivityCursor(event: ActivityEventItem): string {
  return Buffer.from(
    JSON.stringify({ createdAt: event.createdAt, id: event.id }),
    "utf8"
  ).toString("base64url");
}

type ActivityCursorBoundary =
  | { kind: "inclusive"; createdAt: Date }
  | { kind: "exclusive"; createdAt: Date }
  | { kind: "same-source"; createdAt: Date; rowId: string };

function getActivityCursorBoundary(
  source: ActivityCursorSource,
  cursor: ActivityCursor | null
): ActivityCursorBoundary | null {
  if (!cursor) return null;

  const sourcePrefix = `${source}_`;
  const cursorPrefix = `${cursor.source}_`;
  if (sourcePrefix < cursorPrefix) {
    return { kind: "inclusive", createdAt: cursor.createdAt };
  }
  if (sourcePrefix > cursorPrefix) {
    return { kind: "exclusive", createdAt: cursor.createdAt };
  }
  return { kind: "same-source", createdAt: cursor.createdAt, rowId: cursor.rowId };
}

function getCheckInCursorWhere(cursor: ActivityCursor | null): Prisma.CheckInWhereInput {
  const boundary = getActivityCursorBoundary("checkin", cursor);
  if (!boundary) return {};
  if (boundary.kind === "inclusive") return { checkInTime: { lte: boundary.createdAt } };
  if (boundary.kind === "exclusive") return { checkInTime: { lt: boundary.createdAt } };
  return {
    OR: [
      { checkInTime: { lt: boundary.createdAt } },
      { checkInTime: boundary.createdAt, id: { lt: boundary.rowId } },
    ],
  };
}

function getCheckOutCursorWhere(cursor: ActivityCursor | null): Prisma.CheckOutWhereInput {
  const boundary = getActivityCursorBoundary("checkout", cursor);
  if (!boundary) return {};
  if (boundary.kind === "inclusive") return { checkOutTime: { lte: boundary.createdAt } };
  if (boundary.kind === "exclusive") return { checkOutTime: { lt: boundary.createdAt } };
  return {
    OR: [
      { checkOutTime: { lt: boundary.createdAt } },
      { checkOutTime: boundary.createdAt, id: { lt: boundary.rowId } },
    ],
  };
}

function getApprovalCursorWhere(cursor: ActivityCursor | null): Prisma.ApprovalWhereInput {
  const boundary = getActivityCursorBoundary("approval", cursor);
  if (!boundary) return {};
  if (boundary.kind === "inclusive") return { approvedAt: { lte: boundary.createdAt } };
  if (boundary.kind === "exclusive") return { approvedAt: { lt: boundary.createdAt } };
  return {
    OR: [
      { approvedAt: { lt: boundary.createdAt } },
      { approvedAt: boundary.createdAt, id: { lt: boundary.rowId } },
    ],
  };
}

function getBadgeCursorWhere(cursor: ActivityCursor | null): Prisma.BadgeWhereInput {
  const boundary = getActivityCursorBoundary("badge", cursor);
  if (!boundary) return {};
  if (boundary.kind === "inclusive") return { issuedAt: { lte: boundary.createdAt } };
  if (boundary.kind === "exclusive") return { issuedAt: { lt: boundary.createdAt } };
  return {
    OR: [
      { issuedAt: { lt: boundary.createdAt } },
      { issuedAt: boundary.createdAt, id: { lt: boundary.rowId } },
    ],
  };
}

function maskVisitorName(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return "Visitor";
  return trimmed
    .split(/\s+/)
    .map((part) => (part.length <= 1 ? part : `${part[0]}***`))
    .join(" ");
}

export interface GetDashboardActivityParams {
  organizationId: string;
  user: CurrentUser;
  branchId?: string;
  cursor?: string;
  limit?: number;
  db?: PrismaClient;
}

export async function getDashboardActivity(
  params: GetDashboardActivityParams
): Promise<ActivityFeedResponse> {
  const db = params.db ?? defaultPrisma;
  const limit = Math.min(Math.max(params.limit ?? 20, 1), 50);
  const { organizationId, user, branchId, cursor } = params;

  const isEmployee = user.role === "EMPLOYEE";
  let employeeId: string | null = null;
  if (isEmployee) {
    const emp = await db.employee.findFirst({
      where: { userId: user.id, organizationId },
      select: { id: true },
    });
    employeeId = emp?.id ?? "NEVER_MATCH";
  }

  const canReadPii = can(user, "visitors.read");
  const decodedCursor = cursor ? decodeActivityCursor(cursor) : null;
  if (cursor && !decodedCursor) {
    throw new Error("Invalid dashboard activity cursor.");
  }
  const branchFilter = {
    hostEmployee: {
      organizationId,
      ...(branchId ? { office: { branchId } } : {}),
    },
  };
  const employeeFilter = isEmployee && employeeId ? { hostEmployeeId: employeeId } : {};

  const takePerSource = limit + 1;

  const [checkIns, checkOuts, approvals, badges] = await Promise.all([
    db.checkIn.findMany({
      where: {
        deletedAt: null,
        visitor: { organizationId, deletedAt: null },
        ...branchFilter,
        ...employeeFilter,
        ...getCheckInCursorWhere(decodedCursor),
      },
      select: {
        id: true,
        checkInTime: true,
        badgeNumber: true,
        visitor: { select: { name: true, company: true } },
        hostEmployee: { select: { user: { select: { name: true } } } },
      },
      orderBy: [{ checkInTime: "desc" }, { id: "desc" }],
      take: takePerSource,
    }),

    db.checkOut.findMany({
      where: {
        checkIn: {
          deletedAt: null,
          visitor: { organizationId, deletedAt: null },
          ...branchFilter,
          ...employeeFilter,
        },
        ...getCheckOutCursorWhere(decodedCursor),
      },
      select: {
        id: true,
        checkOutTime: true,
        durationMinutes: true,
        checkIn: {
          select: {
            id: true,
            visitor: { select: { name: true } },
            hostEmployee: { select: { user: { select: { name: true } } } },
          },
        },
      },
      orderBy: [{ checkOutTime: "desc" }, { id: "desc" }],
      take: takePerSource,
    }),

    db.approval.findMany({
      where: {
        status: { in: ["APPROVED", "REJECTED"] },
        approvedAt: { not: null },
        invitation: {
          organizationId,
          deletedAt: null,
          ...branchFilter,
          ...employeeFilter,
        },
        ...getApprovalCursorWhere(decodedCursor),
      },
      select: {
        id: true,
        status: true,
        approvedAt: true,
        approver: { select: { user: { select: { name: true } } } },
        approvedBy: { select: { name: true } },
        invitation: {
          select: {
            id: true,
            visitor: { select: { name: true } },
          },
        },
      },
      orderBy: [{ approvedAt: "desc" }, { id: "desc" }],
      take: takePerSource,
    }),

    db.badge.findMany({
      where: {
        visitor: { organizationId, deletedAt: null },
        checkIn: {
          deletedAt: null,
          visitor: { organizationId, deletedAt: null },
          ...branchFilter,
          ...employeeFilter,
        },
        ...getBadgeCursorWhere(decodedCursor),
      },
      select: {
        id: true,
        badgeNumber: true,
        issuedAt: true,
        visitor: { select: { name: true } },
        checkIn: {
          select: {
            id: true,
            hostEmployee: { select: { user: { select: { name: true } } } },
          },
        },
      },
      orderBy: [{ issuedAt: "desc" }, { id: "desc" }],
      take: takePerSource,
    }),
  ]);

  const events: ActivityEventItem[] = [];

  for (const ci of checkIns) {
    const visitorName = canReadPii ? ci.visitor.name : maskVisitorName(ci.visitor.name);
    events.push({
      id: `checkin_${ci.id}`,
      type: "CHECK_IN",
      title: "Visitor checked in",
      description: `${visitorName} checked in to meet ${ci.hostEmployee.user.name}`,
      actorName: ci.hostEmployee.user.name,
      visitorName,
      entityId: ci.id,
      createdAt: ci.checkInTime.toISOString(),
    });
  }

  for (const co of checkOuts) {
    const rawName = co.checkIn.visitor.name;
    const visitorName = canReadPii ? rawName : maskVisitorName(rawName);
    events.push({
      id: `checkout_${co.id}`,
      type: "CHECK_OUT",
      title: "Visitor checked out",
      description: `${visitorName} checked out (${co.durationMinutes}m visit)`,
      actorName: co.checkIn.hostEmployee.user.name,
      visitorName,
      entityId: co.checkIn.id,
      createdAt: co.checkOutTime.toISOString(),
    });
  }

  for (const ap of approvals) {
    if (!ap.approvedAt) continue;
    const rawName = ap.invitation.visitor.name;
    const visitorName = canReadPii ? rawName : maskVisitorName(rawName);
    const actorName = ap.approvedBy?.name ?? ap.approver.user.name;
    const isApproved = ap.status === "APPROVED";
    events.push({
      id: `approval_${ap.id}`,
      type: isApproved ? "APPROVAL" : "REJECTION",
      title: isApproved ? "Visit approved" : "Visit rejected",
      description: `${actorName} ${isApproved ? "approved" : "rejected"} visit for ${visitorName}`,
      actorName,
      visitorName,
      entityId: ap.invitation.id,
      createdAt: ap.approvedAt.toISOString(),
    });
  }

  for (const badge of badges) {
    const visitorName = canReadPii ? badge.visitor.name : maskVisitorName(badge.visitor.name);
    events.push({
      id: `badge_${badge.id}`,
      type: "BADGE_PRINTED",
      title: "Badge printed",
      description: `Badge #${badge.badgeNumber} issued for ${visitorName}`,
      actorName: badge.checkIn.hostEmployee.user.name,
      visitorName,
      entityId: badge.checkIn.id,
      createdAt: badge.issuedAt.toISOString(),
    });
  }

  events.sort((a, b) => {
    const timeDifference = Date.parse(b.createdAt) - Date.parse(a.createdAt);
    if (timeDifference !== 0) return timeDifference;
    return a.id === b.id ? 0 : a.id > b.id ? -1 : 1;
  });

  const hasMore = events.length > limit;
  const items = events.slice(0, limit);
  const nextCursor = hasMore && items.length > 0 ? encodeActivityCursor(items[items.length - 1]) : null;

  return {
    items,
    nextCursor,
    hasMore,
  };
}
