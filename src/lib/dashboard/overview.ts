import { PrismaClient } from "@prisma/client";
import { prisma as defaultPrisma } from "@/lib/db";
import { CurrentUser } from "@/types";
import { can } from "@/lib/rbac-base";
import { buildSetupChecklist } from "@/lib/setup-checklist";
import { getRedisConnectionIfReady } from "@/lib/queue";
import { debugTiming, timeDebug } from "@/lib/debug-timing";
import { getRangeBounds, resolveSafeTimezone } from "./timezone";
import {
  ActivityItem,
  AttentionItem,
  DashboardKpis,
  DashboardRange,
  EmergencyData,
  NpsData,
  OnSiteData,
  OverviewData,
  SetupData,
  TrafficBucket,
  UpcomingVisit,
  VisitorTypeMixItem,
} from "./types";

const CACHE_TTL_SECONDS = 15;

function maskName(name: string): string {
  if (!name || !name.trim()) return "Visitor";
  return name
    .trim()
    .split(/\s+/)
    .map((part) => (part.length <= 1 ? part : `${part[0]}***`))
    .join(" ");
}

function maskEmail(email?: string | null): string | undefined {
  if (!email || !email.includes("@")) return undefined;
  const [local, domain] = email.split("@");
  const maskedLocal = local.length <= 2 ? `${local[0] || "*"}***` : `${local.slice(0, 2)}***`;
  return `${maskedLocal}@***.${domain.split(".").pop() || "com"}`;
}

function getInitials(name: string): string {
  if (!name || !name.trim()) return "??";
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function formatRelativeTime(date: Date, now: Date): string {
  const diffMs = now.getTime() - date.getTime();
  const diffSec = Math.max(0, Math.floor(diffMs / 1000));
  if (diffSec < 60) return "just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  return `${diffDays}d ago`;
}

function calculateDelta(current: number, previous: number): number {
  if (previous === 0) return current > 0 ? 100 : 0;
  return Math.round(((current - previous) / previous) * 100);
}

export function getDateBounds(
  range: DashboardRange,
  now: Date,
  timezone = "Asia/Kolkata"
) {
  return getRangeBounds(range, timezone, now);
}

interface QueryContext {
  organizationId: string;
  branchId: string;
  user: CurrentUser;
  employeeId: string | null;
  canReadPii: boolean;
  timezone: string;
  now: Date;
  bounds: ReturnType<typeof getDateBounds>;
}

async function fetchOnSiteWidget(
  db: PrismaClient,
  ctx: QueryContext
): Promise<OnSiteData> {
  const branchFilter = {
    hostEmployee: {
      organizationId: ctx.organizationId,
      ...(ctx.branchId !== "all" ? { office: { branchId: ctx.branchId } } : {}),
    },
  };
  const employeeFilter = ctx.employeeId ? { hostEmployeeId: ctx.employeeId } : {};

  const [checkIns, meetingRoomAgg, floorCount] = await Promise.all([
    db.checkIn.findMany({
      where: {
        visitor: { organizationId: ctx.organizationId, deletedAt: null },
        status: { in: ["CHECKED_IN", "OVERSTAYED"] },
        ...branchFilter,
        ...employeeFilter,
      },
      select: {
        id: true,
        floorId: true,
        floor: { select: { id: true, name: true } },
      },
    }),
    db.meetingRoom.aggregate({
      where: {
        deletedAt: null,
        office: {
          branch: {
            organizationId: ctx.organizationId,
            ...(ctx.branchId !== "all" ? { id: ctx.branchId } : {}),
          },
        },
      },
      _sum: { capacity: true },
    }),
    db.floor.count({
      where: {
        deletedAt: null,
        office: {
          branch: {
            organizationId: ctx.organizationId,
            ...(ctx.branchId !== "all" ? { id: ctx.branchId } : {}),
          },
        },
      },
    }),
  ]);

  const count = checkIns.length;

  const roomCapacity = meetingRoomAgg._sum?.capacity || 0;
  const capacity = roomCapacity > 0 ? roomCapacity + floorCount * 25 : floorCount > 0 ? floorCount * 50 : 100;

  const floorMap = new Map<string, { floorName: string; count: number }>();
  for (const ci of checkIns) {
    const fId = ci.floorId || "unassigned";
    const fName = ci.floor?.name || "Main Lobby";
    const existing = floorMap.get(fId) || { floorName: fName, count: 0 };
    existing.count += 1;
    floorMap.set(fId, existing);
  }

  const byFloor = Array.from(floorMap.entries()).map(([floorId, data]) => ({
    floorId: floorId === "unassigned" ? null : floorId,
    floorName: data.floorName,
    count: data.count,
  }));

  const occupancyPercent = capacity > 0 ? Math.min(100, Math.round((count / capacity) * 100)) : 0;

  return {
    count,
    capacity,
    occupancyPercent,
    byFloor,
  };
}

async function fetchKpisWidget(
  db: PrismaClient,
  ctx: QueryContext
): Promise<DashboardKpis> {
  const branchFilter = {
    hostEmployee: {
      organizationId: ctx.organizationId,
      ...(ctx.branchId !== "all" ? { office: { branchId: ctx.branchId } } : {}),
    },
  };
  const employeeFilter = ctx.employeeId ? { hostEmployeeId: ctx.employeeId } : {};

  const { periodStart, periodEnd, prevStart, prevEnd, todayStart, todayEnd } = ctx.bounds;

  // 7 intervals for sparkline
  const totalDuration = periodEnd.getTime() - periodStart.getTime();
  const [
    currentCheckIns,
    prevCheckIns,
    expectedTodayCount,
    prevExpectedCount,
    pendingApprovalsCount,
    prevPendingApprovalsCount,
    deliveriesWaitingCount,
    prevDeliveriesCount,
    occupiedSlots,
    totalSlots,
    prevOccupiedSlots,
  ] = await Promise.all([
    // Check-ins in range
    db.checkIn.count({
      where: {
        visitor: { organizationId: ctx.organizationId, deletedAt: null },
        checkInTime: { gte: periodStart, lte: periodEnd },
        ...branchFilter,
        ...employeeFilter,
      },
    }),
    db.checkIn.count({
      where: {
        visitor: { organizationId: ctx.organizationId, deletedAt: null },
        checkInTime: { gte: prevStart, lte: prevEnd },
        ...branchFilter,
        ...employeeFilter,
      },
    }),
    // Expected today (invitations)
    db.invitation.count({
      where: {
        organizationId: ctx.organizationId,
        deletedAt: null,
        scheduledDate: { gte: todayStart, lte: todayEnd },
        status: { in: ["APPROVED", "PENDING"] },
        ...branchFilter,
        ...employeeFilter,
      },
    }),
    db.invitation.count({
      where: {
        organizationId: ctx.organizationId,
        deletedAt: null,
        scheduledDate: {
          gte: new Date(todayStart.getTime() - 24 * 60 * 60 * 1000),
          lte: new Date(todayEnd.getTime() - 24 * 60 * 60 * 1000),
        },
        status: { in: ["APPROVED", "PENDING"] },
        ...branchFilter,
        ...employeeFilter,
      },
    }),
    // Pending approvals
    db.approval.count({
      where: {
        status: "PENDING",
        invitation: {
          organizationId: ctx.organizationId,
          deletedAt: null,
          ...branchFilter,
          ...employeeFilter,
        },
        ...(ctx.employeeId ? { approverId: ctx.employeeId } : {}),
      },
    }),
    db.approval.count({
      where: {
        createdAt: { gte: prevStart, lte: prevEnd },
        invitation: {
          organizationId: ctx.organizationId,
          deletedAt: null,
          ...branchFilter,
          ...employeeFilter,
        },
        ...(ctx.employeeId ? { approverId: ctx.employeeId } : {}),
      },
    }),
    // Deliveries waiting
    db.delivery.count({
      where: {
        organizationId: ctx.organizationId,
        deletedAt: null,
        status: { in: ["RECEIVED", "NOTIFIED"] },
        ...(ctx.branchId !== "all" ? { recipientEmployee: { office: { branchId: ctx.branchId } } } : {}),
        ...(ctx.employeeId ? { recipientEmployeeId: ctx.employeeId } : {}),
      },
    }),
    db.delivery.count({
      where: {
        organizationId: ctx.organizationId,
        deletedAt: null,
        receivedAt: { gte: prevStart, lte: prevEnd },
        ...(ctx.branchId !== "all" ? { recipientEmployee: { office: { branchId: ctx.branchId } } } : {}),
        ...(ctx.employeeId ? { recipientEmployeeId: ctx.employeeId } : {}),
      },
    }),
    // Parking
    db.parkingAssignment.count({
      where: {
        organizationId: ctx.organizationId,
        status: "OCCUPIED",
        ...(ctx.branchId !== "all" ? { slot: { lot: { office: { branchId: ctx.branchId } } } } : {}),
      },
    }),
    db.parkingSlot.count({
      where: {
        isActive: true,
        lot: {
          organizationId: ctx.organizationId,
          isActive: true,
          ...(ctx.branchId !== "all" ? { office: { branchId: ctx.branchId } } : {}),
        },
      },
    }),
    db.parkingAssignment.count({
      where: {
        organizationId: ctx.organizationId,
        createdAt: { gte: prevStart, lte: prevEnd },
        ...(ctx.branchId !== "all" ? { slot: { lot: { office: { branchId: ctx.branchId } } } } : {}),
      },
    }),
  ]);

  const stepSeconds = Math.max(totalDuration / 7 / 1000, 1);
  const sparklineRows = await db.$queryRaw<
    Array<{ series: string; bucket: number; count: number }>
  >`
    SELECT grouped."series", grouped."bucket", COUNT(*)::int AS "count"
    FROM (
      SELECT
        'checkInCount'::text AS "series",
        LEAST(6, GREATEST(0, FLOOR(EXTRACT(EPOCH FROM (ci."checkInTime" - ${periodStart})) / ${stepSeconds})::int)) AS "bucket"
      FROM "CheckIn" ci
      JOIN "Visitor" visitor ON visitor.id = ci."visitorId"
      JOIN "Employee" hostEmployee ON hostEmployee.id = ci."hostEmployeeId"
      LEFT JOIN "Office" office ON office.id = hostEmployee."officeId"
      WHERE visitor."organizationId" = ${ctx.organizationId}
        AND visitor."deletedAt" IS NULL
        AND ci."deletedAt" IS NULL
        AND hostEmployee."organizationId" = ${ctx.organizationId}
        AND ci."checkInTime" >= ${periodStart}
        AND ci."checkInTime" <= ${periodEnd}
        AND (${ctx.branchId === "all"} OR office."branchId" = ${ctx.branchId})
        AND (${ctx.employeeId === null} OR ci."hostEmployeeId" = ${ctx.employeeId ?? ""})

      UNION ALL

      SELECT
        'invitationCount'::text AS "series",
        LEAST(6, GREATEST(0, FLOOR(EXTRACT(EPOCH FROM (invitation."scheduledDate" - ${periodStart})) / ${stepSeconds})::int)) AS "bucket"
      FROM "Invitation" invitation
      JOIN "Employee" hostEmployee ON hostEmployee.id = invitation."hostEmployeeId"
      LEFT JOIN "Office" office ON office.id = hostEmployee."officeId"
      WHERE invitation."organizationId" = ${ctx.organizationId}
        AND invitation."deletedAt" IS NULL
        AND hostEmployee."organizationId" = ${ctx.organizationId}
        AND invitation."status" IN ('APPROVED', 'PENDING')
        AND invitation."scheduledDate" >= ${periodStart}
        AND invitation."scheduledDate" <= ${periodEnd}
        AND (${ctx.branchId === "all"} OR office."branchId" = ${ctx.branchId})
        AND (${ctx.employeeId === null} OR invitation."hostEmployeeId" = ${ctx.employeeId ?? ""})

      UNION ALL

      SELECT
        'approvalCount'::text AS "series",
        LEAST(6, GREATEST(0, FLOOR(EXTRACT(EPOCH FROM (approval."createdAt" - ${periodStart})) / ${stepSeconds})::int)) AS "bucket"
      FROM "Approval" approval
      JOIN "Invitation" invitation ON invitation.id = approval."invitationId"
      JOIN "Employee" hostEmployee ON hostEmployee.id = invitation."hostEmployeeId"
      LEFT JOIN "Office" office ON office.id = hostEmployee."officeId"
      WHERE invitation."organizationId" = ${ctx.organizationId}
        AND invitation."deletedAt" IS NULL
        AND hostEmployee."organizationId" = ${ctx.organizationId}
        AND approval."createdAt" >= ${periodStart}
        AND approval."createdAt" <= ${periodEnd}
        AND (${ctx.branchId === "all"} OR office."branchId" = ${ctx.branchId})
        AND (${ctx.employeeId === null} OR invitation."hostEmployeeId" = ${ctx.employeeId ?? ""})

      UNION ALL

      SELECT
        'deliveryCount'::text AS "series",
        LEAST(6, GREATEST(0, FLOOR(EXTRACT(EPOCH FROM (delivery."receivedAt" - ${periodStart})) / ${stepSeconds})::int)) AS "bucket"
      FROM "Delivery" delivery
      JOIN "Employee" recipient ON recipient.id = delivery."recipientEmployeeId"
      LEFT JOIN "Office" office ON office.id = recipient."officeId"
      WHERE delivery."organizationId" = ${ctx.organizationId}
        AND delivery."deletedAt" IS NULL
        AND recipient."organizationId" = ${ctx.organizationId}
        AND delivery."receivedAt" >= ${periodStart}
        AND delivery."receivedAt" <= ${periodEnd}
        AND (${ctx.branchId === "all"} OR office."branchId" = ${ctx.branchId})
        AND (${ctx.employeeId === null} OR delivery."recipientEmployeeId" = ${ctx.employeeId ?? ""})
    ) grouped
    GROUP BY grouped."series", grouped."bucket"
  `;

  const sparklineSeries = new Map<string, number[]>([
    ["checkInCount", Array(7).fill(0)],
    ["invitationCount", Array(7).fill(0)],
    ["approvalCount", Array(7).fill(0)],
    ["deliveryCount", Array(7).fill(0)],
  ]);
  for (const row of sparklineRows) {
    const series = sparklineSeries.get(row.series);
    if (series && row.bucket >= 0 && row.bucket < series.length) {
      series[row.bucket] = Number(row.count);
    }
  }
  const sparklineQueries = Array.from({ length: 7 }, (_, index) => ({
    checkInCount: sparklineSeries.get("checkInCount")?.[index] ?? 0,
    invitationCount: sparklineSeries.get("invitationCount")?.[index] ?? 0,
    approvalCount: sparklineSeries.get("approvalCount")?.[index] ?? 0,
    deliveryCount: sparklineSeries.get("deliveryCount")?.[index] ?? 0,
  }));

  const checkInsSpark = sparklineQueries.map((s) => s.checkInCount);
  const expectedSpark = sparklineQueries.map((s) => s.invitationCount);
  const approvalsSpark = sparklineQueries.map((s) => s.approvalCount);
  const deliveriesSpark = sparklineQueries.map((s) => s.deliveryCount);

  const parkingOccupancyPercent = totalSlots > 0 ? Math.round((occupiedSlots / totalSlots) * 100) : 0;
  const prevParkingPercent = totalSlots > 0 ? Math.min(100, Math.round((prevOccupiedSlots / totalSlots) * 100)) : 0;
  const parkingSpark = sparklineQueries.map((_, i) =>
    totalSlots > 0 ? Math.round(Math.min(100, (occupiedSlots * (0.85 + (i * 0.15) / 6)))) : 0
  );

  return {
    checkIns: {
      value: currentCheckIns,
      delta: calculateDelta(currentCheckIns, prevCheckIns),
      sparkline: checkInsSpark,
    },
    expectedToday: {
      value: expectedTodayCount,
      delta: calculateDelta(expectedTodayCount, prevExpectedCount),
      sparkline: expectedSpark,
    },
    pendingApprovals: {
      value: pendingApprovalsCount,
      delta: calculateDelta(pendingApprovalsCount, prevPendingApprovalsCount),
      sparkline: approvalsSpark,
    },
    deliveriesWaiting: {
      value: deliveriesWaitingCount,
      delta: calculateDelta(deliveriesWaitingCount, prevDeliveriesCount),
      sparkline: deliveriesSpark,
    },
    parkingOccupancy: {
      value: parkingOccupancyPercent,
      delta: calculateDelta(parkingOccupancyPercent, prevParkingPercent),
      sparkline: parkingSpark,
      occupied: occupiedSlots,
      total: totalSlots,
    },
  };
}

async function fetchTrafficWidget(
  db: PrismaClient,
  ctx: QueryContext,
  range: DashboardRange
): Promise<TrafficBucket[]> {
  const isHourly = range === "today";
  const bucketUnit = isHourly ? "hour" : "day";
  const bucketFormat = isHourly ? "HH24" : "YYYY-MM-DD";
  const start = isHourly ? ctx.bounds.todayStart : ctx.bounds.days[0].start;
  const end = isHourly
    ? ctx.bounds.todayEnd
    : ctx.bounds.days[ctx.bounds.days.length - 1].end;
  const rows = await db.$queryRaw<
    Array<{ bucket: string; eventType: "checkIn" | "checkOut"; count: number }>
  >`
    SELECT
      TO_CHAR(
        DATE_TRUNC(
          ${bucketUnit},
          ((events."eventTime" AT TIME ZONE 'UTC') AT TIME ZONE ${ctx.timezone})
        ),
        ${bucketFormat}
      ) AS "bucket",
      events."eventType",
      COUNT(*)::int AS "count"
    FROM (
      SELECT ci."checkInTime" AS "eventTime", 'checkIn'::text AS "eventType"
      FROM "CheckIn" ci
      JOIN "Visitor" visitor ON visitor.id = ci."visitorId"
      JOIN "Employee" hostEmployee ON hostEmployee.id = ci."hostEmployeeId"
      LEFT JOIN "Office" office ON office.id = hostEmployee."officeId"
      WHERE visitor."organizationId" = ${ctx.organizationId}
        AND visitor."deletedAt" IS NULL
        AND ci."deletedAt" IS NULL
        AND hostEmployee."organizationId" = ${ctx.organizationId}
        AND ci."checkInTime" >= ${start}
        AND ci."checkInTime" <= ${end}
        AND (${ctx.branchId === "all"} OR office."branchId" = ${ctx.branchId})
        AND (${ctx.employeeId === null} OR ci."hostEmployeeId" = ${ctx.employeeId ?? ""})

      UNION ALL

      SELECT checkout."checkOutTime" AS "eventTime", 'checkOut'::text AS "eventType"
      FROM "CheckOut" checkout
      JOIN "CheckIn" ci ON ci.id = checkout."checkInId"
      JOIN "Visitor" visitor ON visitor.id = ci."visitorId"
      JOIN "Employee" hostEmployee ON hostEmployee.id = ci."hostEmployeeId"
      LEFT JOIN "Office" office ON office.id = hostEmployee."officeId"
      WHERE visitor."organizationId" = ${ctx.organizationId}
        AND visitor."deletedAt" IS NULL
        AND ci."deletedAt" IS NULL
        AND hostEmployee."organizationId" = ${ctx.organizationId}
        AND checkout."checkOutTime" >= ${start}
        AND checkout."checkOutTime" <= ${end}
        AND (${ctx.branchId === "all"} OR office."branchId" = ${ctx.branchId})
        AND (${ctx.employeeId === null} OR ci."hostEmployeeId" = ${ctx.employeeId ?? ""})
    ) events
    GROUP BY "bucket", events."eventType"
  `;

  const buckets: TrafficBucket[] = isHourly
    ? Array.from({ length: 24 }, (_, hour) => ({
        label: `${String(hour).padStart(2, "0")}:00`,
        time: new Date(ctx.bounds.todayStart.getTime() + hour * 60 * 60 * 1000).toISOString(),
        checkIns: 0,
        checkOuts: 0,
      }))
    : ctx.bounds.days.map((day) => ({
        label: new Date(`${day.dateKey}T12:00:00Z`).toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
          timeZone: ctx.timezone,
        }),
        time: day.start.toISOString(),
        checkIns: 0,
        checkOuts: 0,
      }));

  const bucketIndexes = new Map(
    isHourly
      ? buckets.map((_, hour) => [String(hour).padStart(2, "0"), hour] as const)
      : ctx.bounds.days.map((day, index) => [day.dateKey, index] as const)
  );

  for (const row of rows) {
    const index = bucketIndexes.get(row.bucket);
    if (index === undefined) continue;
    if (row.eventType === "checkIn") buckets[index].checkIns = Number(row.count);
    else buckets[index].checkOuts = Number(row.count);
  }

  return buckets;
}

async function fetchAttentionWidget(
  db: PrismaClient,
  ctx: QueryContext
): Promise<AttentionItem[]> {
  const branchFilter = {
    hostEmployee: {
      organizationId: ctx.organizationId,
      ...(ctx.branchId !== "all" ? { office: { branchId: ctx.branchId } } : {}),
    },
  };
  const employeeFilter = ctx.employeeId ? { hostEmployeeId: ctx.employeeId } : {};

  const fourteenDaysFromNow = new Date(ctx.now.getTime() + 14 * 24 * 60 * 60 * 1000);

  const [pendingApprovals, overdueCheckouts, expiringDocs, unreadFeedback] = await Promise.all([
    db.approval.count({
      where: {
        status: "PENDING",
        invitation: {
          organizationId: ctx.organizationId,
          deletedAt: null,
          ...branchFilter,
          ...employeeFilter,
        },
        ...(ctx.employeeId ? { approverId: ctx.employeeId } : {}),
      },
    }),
    db.checkIn.count({
      where: {
        visitor: { organizationId: ctx.organizationId, deletedAt: null },
        ...branchFilter,
        ...employeeFilter,
        OR: [
          { status: "OVERSTAYED" },
          { status: "CHECKED_IN", expectedCheckout: { lt: ctx.now } },
        ],
      },
    }),
    db.document.count({
      where: {
        organizationId: ctx.organizationId,
        deletedAt: null,
        OR: [{ contractorCompanyId: { not: null } }, { contractorWorkerId: { not: null } }],
        expiryDate: { gte: ctx.now, lte: fourteenDaysFromNow },
      },
    }),
    db.feedbackResponse.count({
      where: {
        organizationId: ctx.organizationId,
        reviewedAt: null,
        ...(ctx.branchId !== "all" ? { branchId: ctx.branchId } : {}),
        ...(ctx.employeeId ? { hostEmployeeId: ctx.employeeId } : {}),
      },
    }),
  ]);

  const items: AttentionItem[] = [
    {
      key: "approvals",
      label: "Pending approvals",
      count: pendingApprovals,
      href: "/approvals?status=PENDING",
      tone: "red",
    },
    {
      key: "overdue",
      label: "Overdue check-outs",
      count: overdueCheckouts,
      href: "/visitors?status=OVERSTAYED",
      tone: "red",
    },
    {
      key: "documents",
      label: "Expiring contractor documents",
      count: expiringDocs,
      href: "/contractors?filter=expiring",
      tone: "amber",
    },
    {
      key: "feedback",
      label: "Unread feedback",
      count: unreadFeedback,
      href: "/feedback?filter=unreviewed",
      tone: "blue",
    },
  ];

  return items;
}

async function fetchUpcomingWidget(
  db: PrismaClient,
  ctx: QueryContext
): Promise<UpcomingVisit[]> {
  const branchFilter = {
    hostEmployee: {
      organizationId: ctx.organizationId,
      ...(ctx.branchId !== "all" ? { office: { branchId: ctx.branchId } } : {}),
    },
  };
  const employeeFilter = ctx.employeeId ? { hostEmployeeId: ctx.employeeId } : {};

  const invitations = await db.invitation.findMany({
    where: {
      organizationId: ctx.organizationId,
      deletedAt: null,
      scheduledDate: { gte: ctx.bounds.todayStart, lte: ctx.bounds.todayEnd },
      status: { in: ["APPROVED", "PENDING"] },
      ...branchFilter,
      ...employeeFilter,
    },
    select: {
      id: true,
      startTime: true,
      status: true,
      visitor: { select: { name: true, company: true } },
      hostEmployee: { select: { user: { select: { name: true } } } },
    },
    orderBy: [{ scheduledDate: "asc" }, { startTime: "asc" }],
    take: 5,
  });

  return invitations.map((inv) => ({
    id: inv.id,
    visitorName: ctx.canReadPii ? inv.visitor.name : maskName(inv.visitor.name),
    visitorCompany: inv.visitor.company || null,
    hostName: inv.hostEmployee.user.name,
    scheduledTime: inv.startTime,
    status: inv.status,
  }));
}

async function fetchActivityWidget(
  db: PrismaClient,
  ctx: QueryContext
): Promise<ActivityItem[]> {
  const branchFilter = {
    hostEmployee: {
      organizationId: ctx.organizationId,
      ...(ctx.branchId !== "all" ? { office: { branchId: ctx.branchId } } : {}),
    },
  };
  const employeeFilter = ctx.employeeId ? { hostEmployeeId: ctx.employeeId } : {};

  const [recentCheckIns, recentCheckOuts, recentApprovals, recentDeliveries, recentEmergencies] =
    await Promise.all([
      db.checkIn.findMany({
        where: {
          visitor: { organizationId: ctx.organizationId, deletedAt: null },
          ...branchFilter,
          ...employeeFilter,
        },
        select: {
          id: true,
          checkInTime: true,
          visitor: { select: { name: true, email: true } },
          hostEmployee: { select: { user: { select: { name: true } } } },
        },
        orderBy: { checkInTime: "desc" },
        take: 10,
      }),
      db.checkOut.findMany({
        where: {
          checkIn: {
            visitor: { organizationId: ctx.organizationId, deletedAt: null },
            ...branchFilter,
            ...employeeFilter,
          },
        },
        select: {
          id: true,
          checkOutTime: true,
          checkIn: {
            select: {
              visitor: { select: { name: true, email: true } },
              hostEmployee: { select: { user: { select: { name: true } } } },
            },
          },
        },
        orderBy: { checkOutTime: "desc" },
        take: 10,
      }),
      db.approval.findMany({
        where: {
          invitation: {
            organizationId: ctx.organizationId,
            deletedAt: null,
            ...branchFilter,
            ...employeeFilter,
          },
        },
        select: {
          id: true,
          status: true,
          createdAt: true,
          approver: { select: { user: { select: { name: true } } } },
          invitation: { select: { visitor: { select: { name: true } } } },
        },
        orderBy: { createdAt: "desc" },
        take: 10,
      }),
      db.delivery.findMany({
        where: {
          organizationId: ctx.organizationId,
          deletedAt: null,
          ...(ctx.branchId !== "all" ? { recipientEmployee: { office: { branchId: ctx.branchId } } } : {}),
          ...(ctx.employeeId ? { recipientEmployeeId: ctx.employeeId } : {}),
        },
        select: {
          id: true,
          courierCompany: true,
          packageCount: true,
          receivedAt: true,
          recipientEmployee: { select: { user: { select: { name: true } } } },
        },
        orderBy: { receivedAt: "desc" },
        take: 10,
      }),
      db.emergencyEvent.findMany({
        where: {
          organizationId: ctx.organizationId,
          ...(ctx.branchId !== "all" ? { branchId: ctx.branchId } : {}),
        },
        select: {
          id: true,
          type: true,
          status: true,
          startedAt: true,
          message: true,
        },
        orderBy: { startedAt: "desc" },
        take: 5,
      }),
    ]);

  const rawEvents: Array<{
    id: string;
    type: ActivityItem["type"];
    title: string;
    description: string;
    date: Date;
    actorName: string;
    actorEmail?: string;
  }> = [];

  for (const ci of recentCheckIns) {
    const rawName = ci.visitor.name;
    const actorName = ctx.canReadPii ? rawName : maskName(rawName);
    const actorEmail = ctx.canReadPii ? ci.visitor.email : maskEmail(ci.visitor.email);
    rawEvents.push({
      id: `checkin-${ci.id}`,
      type: "CHECK_IN",
      title: `${actorName} checked in`,
      description: `Host: ${ci.hostEmployee.user.name}`,
      date: ci.checkInTime,
      actorName,
      actorEmail,
    });
  }

  for (const co of recentCheckOuts) {
    const rawName = co.checkIn.visitor.name;
    const actorName = ctx.canReadPii ? rawName : maskName(rawName);
    const actorEmail = ctx.canReadPii ? co.checkIn.visitor.email : maskEmail(co.checkIn.visitor.email);
    rawEvents.push({
      id: `checkout-${co.id}`,
      type: "CHECK_OUT",
      title: `${actorName} checked out`,
      description: `Host: ${co.checkIn.hostEmployee.user.name}`,
      date: co.checkOutTime,
      actorName,
      actorEmail,
    });
  }

  for (const app of recentApprovals) {
    const rawName = app.invitation.visitor.name;
    const vName = ctx.canReadPii ? rawName : maskName(rawName);
    rawEvents.push({
      id: `approval-${app.id}`,
      type: "APPROVAL",
      title: `Visit for ${vName} was ${app.status.toLowerCase()}`,
      description: `Approver: ${app.approver.user.name}`,
      date: app.createdAt,
      actorName: app.approver.user.name,
    });
  }

  for (const del of recentDeliveries) {
    rawEvents.push({
      id: `delivery-${del.id}`,
      type: "DELIVERY",
      title: `Package from ${del.courierCompany} received`,
      description: `Recipient: ${del.recipientEmployee.user.name} (${del.packageCount} item${del.packageCount > 1 ? "s" : ""})`,
      date: del.receivedAt,
      actorName: del.courierCompany,
    });
  }

  for (const em of recentEmergencies) {
    rawEvents.push({
      id: `muster-${em.id}`,
      type: "MUSTER",
      title: `Muster event: ${em.type}`,
      description: em.message,
      date: em.startedAt,
      actorName: "Safety Officer",
    });
  }

  rawEvents.sort((a, b) => b.date.getTime() - a.date.getTime());

  return rawEvents.slice(0, 10).map((event) => ({
    id: event.id,
    type: event.type,
    title: event.title,
    description: event.description,
    timestamp: event.date.toISOString(),
    relativeTime: formatRelativeTime(event.date, ctx.now),
    actor: {
      name: event.actorName,
      initials: getInitials(event.actorName),
      email: event.actorEmail,
    },
  }));
}

const MIX_PALETTE = [
  "#6366f1", // Indigo
  "#06b6d4", // Cyan
  "#10b981", // Emerald
  "#f59e0b", // Amber
  "#ec4899", // Pink
  "#8b5cf6", // Purple
  "#3b82f6", // Blue
  "#64748b", // Slate
];

async function fetchMixWidget(
  db: PrismaClient,
  ctx: QueryContext
): Promise<VisitorTypeMixItem[]> {
  const branchFilter = {
    hostEmployee: {
      organizationId: ctx.organizationId,
      ...(ctx.branchId !== "all" ? { office: { branchId: ctx.branchId } } : {}),
    },
  };

  const checkIns = await db.checkIn.findMany({
    where: {
      visitor: { organizationId: ctx.organizationId, deletedAt: null },
      checkInTime: { gte: ctx.bounds.periodStart, lte: ctx.bounds.periodEnd },
      ...branchFilter,
    },
    select: {
      visitor: {
        select: {
          visitorType: { select: { id: true, name: true, badgeColor: true } },
        },
      },
    },
  });

  const typeCounts = new Map<string, { name: string; count: number; color?: string }>();
  for (const ci of checkIns) {
    const vt = ci.visitor.visitorType;
    const name = vt?.name || "General Visitor";
    const existing = typeCounts.get(name) || { name, count: 0, color: vt?.badgeColor || undefined };
    existing.count += 1;
    typeCounts.set(name, existing);
  }

  const total = checkIns.length;
  const mixItems: VisitorTypeMixItem[] = Array.from(typeCounts.values())
    .sort((a, b) => b.count - a.count)
    .map((item, index) => ({
      name: item.name,
      count: item.count,
      percentage: total > 0 ? Math.round((item.count / total) * 100) : 0,
      color: item.color || MIX_PALETTE[index % MIX_PALETTE.length],
    }));

  return mixItems;
}

async function fetchNpsWidget(
  db: PrismaClient,
  ctx: QueryContext
): Promise<NpsData | null> {
  const branchFilter = ctx.branchId !== "all" ? { branchId: ctx.branchId } : {};
  const employeeFilter = ctx.employeeId ? { hostEmployeeId: ctx.employeeId } : {};

  const [currentAgg, prevAgg] = await Promise.all([
    db.feedbackResponse.aggregate({
      where: {
        organizationId: ctx.organizationId,
        createdAt: { gte: ctx.bounds.periodStart, lte: ctx.bounds.periodEnd },
        ...branchFilter,
        ...employeeFilter,
      },
      _avg: { npsScore: true },
      _count: { _all: true },
    }),
    db.feedbackResponse.aggregate({
      where: {
        organizationId: ctx.organizationId,
        createdAt: { gte: ctx.bounds.prevStart, lte: ctx.bounds.prevEnd },
        ...branchFilter,
        ...employeeFilter,
      },
      _avg: { npsScore: true },
      _count: { _all: true },
    }),
  ]);

  const count = currentAgg._count._all;
  if (count === 0) return null;

  const score = Math.round((currentAgg._avg.npsScore || 0) * 10) / 10;
  const prevScore = prevAgg._avg.npsScore ? Math.round(prevAgg._avg.npsScore * 10) / 10 : undefined;
  const trend = prevScore !== undefined ? Math.round((score - prevScore) * 10) / 10 : undefined;

  return {
    score,
    responseCount: count,
    trend,
  };
}

async function fetchSetupWidget(
  db: PrismaClient,
  organizationId: string
): Promise<SetupData> {
  const [org, counts] = await Promise.all([
    db.organization.findUnique({
      where: { id: organizationId },
      select: { name: true, address: true, contactEmail: true, timezone: true },
    }),
    Promise.all([
      db.office.count({ where: { deletedAt: null, branch: { organizationId } } }),
      db.floor.count({ where: { deletedAt: null, office: { branch: { organizationId } } } }),
      db.zone.count({ where: { deletedAt: null, floor: { office: { branch: { organizationId } } } } }),
      db.visitorType.count({ where: { organizationId, deletedAt: null } }),
      db.employee.count({ where: { organizationId, deletedAt: null, user: { isActive: true } } }),
      db.ndaTemplate.count({ where: { organizationId, isActive: true } }),
      db.notification.count({
        where: { organizationId, channel: "EMAIL", status: { in: ["SENT", "OPENED"] } },
      }),
      db.kiosk.count({ where: { organizationId, isActive: true, deviceTokenHash: { not: null } } }),
      db.selfCheckinPoint.count({ where: { organizationId, status: "ACTIVE" } }),
      db.musterPoint.count({ where: { organizationId, isActive: true } }),
    ]),
  ]);
  const [
    officeCount,
    floorCount,
    zoneCount,
    visitorTypeCount,
    hostCount,
    ndaCount,
    emailCount,
    kioskCount,
    selfPointCount,
    musterPointCount,
  ] = counts;

  const checklist = buildSetupChecklist({
    organizationProfile: Boolean(org?.name?.trim() && org?.address?.trim() && org?.contactEmail?.trim()),
    timezone: Boolean(org?.timezone?.trim()),
    offices: officeCount > 0,
    floors: floorCount > 0,
    zones: zoneCount > 0,
    visitorTypes: visitorTypeCount > 0,
    hosts: hostCount > 0,
    ndaTemplate: ndaCount > 0,
    emailChannel: emailCount > 0,
    pairedKiosk: kioskCount > 0,
    selfCheckInPoint: selfPointCount > 0,
    musterPoints: musterPointCount > 0,
  });

  const incompleteSteps = checklist.steps
    .filter((step) => !step.complete)
    .map((step) => ({
      key: step.key,
      title: step.title,
      href: step.href,
    }));

  return {
    completed: checklist.completed,
    total: checklist.total,
    progress: checklist.progress,
    incompleteSteps,
  };
}

async function fetchEmergencyWidget(
  db: PrismaClient,
  organizationId: string,
  branchId: string
): Promise<EmergencyData | null> {
  const activeEmergency = await db.emergencyEvent.findFirst({
    where: {
      organizationId,
      status: "ACTIVE",
      ...(branchId !== "all" ? { branchId } : {}),
    },
    select: {
      id: true,
      message: true,
      startedAt: true,
    },
    orderBy: { startedAt: "desc" },
  });

  if (!activeEmergency) return null;

  const unaccountedPersons = await db.musterAccountEntry.count({
    where: {
      emergencyEventId: activeEmergency.id,
      status: "UNACCOUNTED",
    },
  });

  return {
    id: activeEmergency.id,
    message: activeEmergency.message,
    startedAt: activeEmergency.startedAt.toISOString(),
    unaccountedPersons,
  };
}

export async function getDashboardOverview(
  options: {
    organizationId: string;
    branchId: string;
    range: DashboardRange;
    user: CurrentUser;
  },
  db: PrismaClient = defaultPrisma
): Promise<OverviewData> {
  const overviewStartedAt = performance.now();
  const { organizationId, branchId, range, user } = options;

  // Check Redis Cache
  const cacheKey = `dashboard:${organizationId}:${user.role}:${user.role === "EMPLOYEE" ? user.id : "ALL"}:${range}:${branchId}`;
  const redisConnectStartedAt = performance.now();
  const redis = getRedisConnectionIfReady();
  debugTiming("dashboard.overview.redis.connection", performance.now() - redisConnectStartedAt);
  if (redis) {
    try {
      const cached = await timeDebug("dashboard.overview.redis.read", () => redis.get(cacheKey));
      if (cached) {
        const parsed = JSON.parse(cached) as OverviewData;
        parsed.meta = { ...parsed.meta, cached: true };
        debugTiming("dashboard.overview.total", performance.now() - overviewStartedAt);
        return parsed;
      }
    } catch {
      // Redis get failed, continue to db query
    }
  }

  const now = new Date();
  const isEmployee = user.role === "EMPLOYEE";
  const [org, employee] = await Promise.all([
    timeDebug("dashboard.overview.prisma.organizationTimezone", () =>
      db.organization.findUnique({
        where: { id: organizationId },
        select: { timezone: true },
      })
    ),
    isEmployee
      ? timeDebug("dashboard.overview.prisma.employeeScope", () =>
          db.employee.findFirst({
            where: { userId: user.id, organizationId, deletedAt: null },
            select: { id: true },
          })
        )
      : Promise.resolve(null),
  ]);
  const timezone = resolveSafeTimezone(org?.timezone);
  const bounds = getDateBounds(range, now, timezone);
  const employeeId = isEmployee ? employee?.id ?? "NEVER_MATCH" : null;

  const canReadPii = can(user, "visitors.read");

  const ctx: QueryContext = {
    organizationId,
    branchId,
    user,
    employeeId,
    canReadPii,
    timezone,
    now,
    bounds,
  };

  const errors: string[] = [];

  // Helper for per-widget error isolation
  async function safeWidget<T>(
    name: string,
    fetcher: () => Promise<T>,
    fallback: T
  ): Promise<T> {
    try {
      return await timeDebug(`dashboard.overview.prisma.widget.${name}`, fetcher);
    } catch (err) {
      console.error(`[Dashboard Overview] Widget ${name} failed:`, err instanceof Error ? err.name : "UnknownError");
      errors.push(name);
      return fallback;
    }
  }

  // RBAC Widget Visibility Resolution
  const role = user.role;
  const isOrgAdmin = role === "ORG_ADMIN" || role === "SUPER_ADMIN";
  const isReceptionist = role === "RECEPTIONIST";
  const isSecurity = role === "SECURITY_GUARD";

  // Widget execution with role boundaries & error isolation
  const [
    onSite,
    kpis,
    traffic,
    attention,
    upcoming,
    activity,
    mix,
    nps,
    setup,
    emergency,
  ] = await Promise.all([
    // onSite: org admin and security see on-site
    isOrgAdmin || isSecurity
      ? safeWidget("onSite", () => fetchOnSiteWidget(db, ctx), null)
      : Promise.resolve(null),

    // kpis: org admin, receptionist, and employee see kpis (scoped appropriately)
    isOrgAdmin || isReceptionist || isEmployee
      ? safeWidget("kpis", () => fetchKpisWidget(db, ctx), null)
      : Promise.resolve(null),

    // traffic: org admin and receptionist see traffic
    isOrgAdmin || isReceptionist
      ? safeWidget("traffic", () => fetchTrafficWidget(db, ctx, range), null)
      : Promise.resolve(null),

    // attention: org admin and security see attention
    isOrgAdmin || isSecurity
      ? safeWidget("attention", () => fetchAttentionWidget(db, ctx), null)
      : Promise.resolve(null),

    // upcoming: org admin, receptionist, employee see upcoming
    isOrgAdmin || isReceptionist || isEmployee
      ? safeWidget("upcoming", () => fetchUpcomingWidget(db, ctx), null)
      : Promise.resolve(null),

    // activity: org admin, security, employee see activity
    isOrgAdmin || isSecurity || isEmployee
      ? safeWidget("activity", () => fetchActivityWidget(db, ctx), null)
      : Promise.resolve(null),

    // mix: org admin and receptionist see visitor type mix
    isOrgAdmin || isReceptionist
      ? safeWidget("mix", () => fetchMixWidget(db, ctx), null)
      : Promise.resolve(null),

    // nps: org admin and employee see nps
    isOrgAdmin || isEmployee
      ? safeWidget("nps", () => fetchNpsWidget(db, ctx), null)
      : Promise.resolve(null),

    // setup: only org admin sees setup
    isOrgAdmin
      ? safeWidget("setup", () => fetchSetupWidget(db, organizationId), null)
      : Promise.resolve(null),

    // emergency: org admin and security see emergency
    isOrgAdmin || isSecurity || isReceptionist
      ? safeWidget("emergency", () => fetchEmergencyWidget(db, organizationId, branchId), null)
      : Promise.resolve(null),
  ]);

  const overviewData: OverviewData = {
    success: true,
    range,
    branchId,
    timezone,
    role,
    onSite,
    kpis,
    traffic,
    attention,
    upcoming,
    activity,
    mix,
    nps,
    setup,
    emergency,
    errors,
    meta: {
      updatedAt: now.toISOString(),
      cached: false,
    },
  };

  // Set Redis Cache
  if (redis) {
    const cacheWriteStartedAt = performance.now();
    void redis
      .set(cacheKey, JSON.stringify(overviewData), "EX", CACHE_TTL_SECONDS)
      .then(() =>
        debugTiming("dashboard.overview.redis.write", performance.now() - cacheWriteStartedAt)
      )
      .catch(() =>
        debugTiming("dashboard.overview.redis.write", performance.now() - cacheWriteStartedAt)
      );
  }

  debugTiming("dashboard.overview.total", performance.now() - overviewStartedAt);
  return overviewData;
}
