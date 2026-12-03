import { PrismaClient } from "@prisma/client";
import { prisma as defaultPrisma } from "@/lib/db";
import { getRedisConnection, getRedisConnectionIfReady } from "@/lib/queue";
import { debugTiming, timeDebug } from "@/lib/debug-timing";
import { CurrentUser } from "@/types";
import {
  BranchComparisonItem,
  DashboardRange,
  DashboardStatsResponse,
  DeltaDirection,
  KpiMetric,
  MetricComparison,
  NamedValueColor,
  PeakHourCell,
  SourceSplitItem,
  TopCompanyItem,
} from "./stats-types";
import {
  getRangeBounds,
  getShiftedZonedDayBounds,
  getZonedDayBounds,
  getZonedParts,
  resolveSafeTimezone,
} from "./timezone";

const STATS_CACHE_TTL_SECONDS = 20;
const PALETTE = [
  "hsl(var(--chart-1))",
  "hsl(var(--chart-2))",
  "hsl(var(--chart-3))",
  "hsl(var(--chart-4))",
  "hsl(var(--chart-5))",
];
const WEEKDAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function calculateComparison(current: number, previous: number): MetricComparison {
  if (previous === 0) {
    const direction: DeltaDirection = current > 0 ? "up" : "flat";
    return { current, previous, deltaPercent: 0, direction };
  }
  if (previous < 5) {
    const difference = current - previous;
    const direction: DeltaDirection =
      difference > 0 ? "up" : difference < 0 ? "down" : "flat";
    return { current, previous, deltaPercent: 0, direction };
  }
  const deltaPercent = Math.round(((current - previous) / previous) * 100);
  const direction: DeltaDirection =
    deltaPercent > 0 ? "up" : deltaPercent < 0 ? "down" : "flat";
  return { current, previous, deltaPercent, direction };
}

function buildKpiMetric(value: number, previousValue: number, sparkline: number[]): KpiMetric {
  const cmp = calculateComparison(value, previousValue);
  return {
    value,
    previousValue,
    deltaPercent: cmp.deltaPercent,
    direction: cmp.direction,
    sparkline,
  };
}

export interface GetDashboardStatsParams {
  organizationId: string;
  user: CurrentUser;
  branchId?: string;
  range: DashboardRange;
  startDate?: string;
  endDate?: string;
  now?: Date;
  db?: PrismaClient;
  skipCache?: boolean;
}

export async function getDashboardStats(
  params: GetDashboardStatsParams
): Promise<DashboardStatsResponse> {
  const db = params.db ?? defaultPrisma;
  const now = params.now ?? new Date();
  const { organizationId, user, branchId, range, startDate, endDate } = params;

  // Employee scoping: if EMPLOYEE, restrict to their hosted visits
  const isEmployee = user.role === "EMPLOYEE";
  let employeeId: string | null = null;
  if (isEmployee) {
    const emp = await db.employee.findFirst({
      where: { userId: user.id, organizationId },
      select: { id: true },
    });
    employeeId = emp?.id ?? "NEVER_MATCH";
  }

  const roleScope = isEmployee ? `EMP:${user.id}` : user.role;
  const cacheKey = `entrivo:dashboard:stats:${organizationId}:${roleScope}:${branchId || "ALL"}:${range}:${startDate || ""}:${endDate || ""}`;

  if (!params.skipCache) {
    try {
      const redisConnectStartedAt = performance.now();
      const redis = getRedisConnectionIfReady();
      debugTiming("dashboard.stats.redis.connection", performance.now() - redisConnectStartedAt);
      if (redis) {
        const cachedRaw = await timeDebug("dashboard.stats.redis.read", () => redis.get(cacheKey));
        if (cachedRaw) {
          return JSON.parse(cachedRaw) as DashboardStatsResponse;
        }
      }
    } catch {
      // Degrade gracefully if Redis is unavailable
    }
  }

  // Organization timezone
  const orgRecord = await db.organization.findUnique({
    where: { id: organizationId },
    select: { timezone: true },
  });
  const timezone = resolveSafeTimezone(orgRecord?.timezone);

  const bounds = getRangeBounds(range, timezone, now, startDate, endDate);
  const { todayStart, todayEnd, periodStart, periodEnd, prevStart, prevEnd, days } = bounds;

  // Sparkline 7-day window (always last 7 days in org timezone)
  const nowParts = getZonedParts(now, timezone);
  const sparkDays = Array.from({ length: 7 }, (_, idx) =>
    getShiftedZonedDayBounds(nowParts, idx - 6, timezone)
  );
  const sparkStart = sparkDays[0].start;
  const sparkEnd = sparkDays[sparkDays.length - 1].end;

  const in3Hours = new Date(now.getTime() + 3 * 60 * 60 * 1000);
  const in30Days = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

  const branchCheckInFilter = {
    hostEmployee: {
      organizationId,
      ...(branchId ? { office: { branchId } } : {}),
    },
  };
  const branchInvitationFilter = {
    hostEmployee: {
      organizationId,
      ...(branchId ? { office: { branchId } } : {}),
    },
  };
  const employeeFilter = isEmployee && employeeId ? { hostEmployeeId: employeeId } : {};

  // Parallelized DB queries
  const [
    checkedInNow,
    todayCheckInsCount,
    todayInvitationsCount,
    pendingApprovals,
    upcomingNext3h,
    overstaying,
    checkedOutToday,
    yesterdayCheckIns,
    yesterdayInvitations,
    onSiteAtPrevWindow,
    pendingApprovalsPrev,
    upcomingPrev,
    overstaysPrev,
    checkedOutPrev,
    sparkCheckIns,
    sparkInvitations,
    sparkCheckOuts,
    periodCheckIns,
    periodInvitations,
    prevPeriodInvitations,
    periodCheckOuts,
    prevPeriodCheckOuts,
    periodApprovals,
    prevPeriodApprovals,
    departments,
    visitorTypes,
    topHostEmployees,
    branches,
    activeCheckedInsByBranch,
    contractorDocsExpiring30d,
    totalParkingSlots,
    occupiedParkingCount,
    pendingDeliveries,
    feedbackResponses,
  ] = await Promise.all([
    // 1. Checked-in now
    db.checkIn.count({
      where: {
        status: { in: ["CHECKED_IN", "OVERSTAYED"] },
        deletedAt: null,
        visitor: { organizationId, deletedAt: null },
        ...branchCheckInFilter,
        ...employeeFilter,
      },
    }),

    // 2. Check-ins today (org timezone)
    db.checkIn.count({
      where: {
        checkInTime: { gte: todayStart, lte: todayEnd },
        deletedAt: null,
        visitor: { organizationId, deletedAt: null },
        ...branchCheckInFilter,
        ...employeeFilter,
      },
    }),

    // 3. Scheduled invitations today (org timezone)
    db.invitation.count({
      where: {
        scheduledDate: { gte: todayStart, lte: todayEnd },
        deletedAt: null,
        organizationId,
        ...branchInvitationFilter,
        ...employeeFilter,
      },
    }),

    // 4. Pending approvals
    db.approval.count({
      where: {
        status: "PENDING",
        invitation: {
          organizationId,
          deletedAt: null,
          ...branchInvitationFilter,
          ...employeeFilter,
        },
      },
    }),

    // 5. Upcoming in next 3h
    db.invitation.count({
      where: {
        scheduledDate: { gte: todayStart, lte: in3Hours },
        status: { in: ["APPROVED", "PENDING"] },
        deletedAt: null,
        organizationId,
        ...branchInvitationFilter,
        ...employeeFilter,
      },
    }),

    // 6. Overstaying now
    db.checkIn.count({
      where: {
        deletedAt: null,
        visitor: { organizationId, deletedAt: null },
        ...branchCheckInFilter,
        ...employeeFilter,
        OR: [
          { status: "OVERSTAYED" },
          { status: "CHECKED_IN", expectedCheckout: { lt: now } },
        ],
      },
    }),

    // 7. Checked-out today (org timezone)
    db.checkIn.count({
      where: {
        status: "CHECKED_OUT",
        deletedAt: null,
        visitor: { organizationId, deletedAt: null },
        ...branchCheckInFilter,
        ...employeeFilter,
        checkOut: {
          checkOutTime: { gte: todayStart, lte: todayEnd },
        },
      },
    }),

    // Previous period comparisons for KPIs
    db.checkIn.count({
      where: {
        checkInTime: { gte: prevStart, lte: prevEnd },
        deletedAt: null,
        visitor: { organizationId, deletedAt: null },
        ...branchCheckInFilter,
        ...employeeFilter,
      },
    }),
    db.invitation.count({
      where: {
        scheduledDate: { gte: prevStart, lte: prevEnd },
        deletedAt: null,
        organizationId,
        ...branchInvitationFilter,
        ...employeeFilter,
      },
    }),
    db.checkIn.count({
      where: {
        deletedAt: null,
        visitor: { organizationId, deletedAt: null },
        checkInTime: { lte: prevEnd },
        ...branchCheckInFilter,
        ...employeeFilter,
        OR: [
          { status: "CHECKED_IN" },
          { status: "OVERSTAYED" },
          {
            status: "CHECKED_OUT",
            checkOut: { is: { checkOutTime: { gt: prevEnd } } },
          },
        ],
      },
    }),
    db.approval.count({
      where: {
        status: "PENDING",
        createdAt: { gte: prevStart, lte: prevEnd },
        invitation: {
          organizationId,
          deletedAt: null,
          ...branchInvitationFilter,
          ...employeeFilter,
        },
      },
    }),
    db.invitation.count({
      where: {
        scheduledDate: { gte: prevStart, lte: prevEnd },
        status: { in: ["APPROVED", "PENDING"] },
        deletedAt: null,
        organizationId,
        ...branchInvitationFilter,
        ...employeeFilter,
      },
    }),
    db.checkIn.count({
      where: {
        deletedAt: null,
        visitor: { organizationId, deletedAt: null },
        status: "OVERSTAYED",
        expectedCheckout: { gte: prevStart, lte: prevEnd },
        ...branchCheckInFilter,
        ...employeeFilter,
      },
    }),
    db.checkIn.count({
      where: {
        status: "CHECKED_OUT",
        deletedAt: null,
        visitor: { organizationId, deletedAt: null },
        ...branchCheckInFilter,
        ...employeeFilter,
        checkOut: {
          checkOutTime: { gte: prevStart, lte: prevEnd },
        },
      },
    }),

    // Sparkline raw timestamps (last 7 days + range window)
    db.checkIn.findMany({
      where: {
        checkInTime: {
          gte: sparkStart < days[0].start ? sparkStart : days[0].start,
          lte: sparkEnd > days[days.length - 1].end ? sparkEnd : days[days.length - 1].end,
        },
        deletedAt: null,
        visitor: { organizationId, deletedAt: null },
        ...branchCheckInFilter,
        ...employeeFilter,
      },
      select: { checkInTime: true },
    }),
    db.invitation.findMany({
      where: {
        scheduledDate: {
          gte: sparkStart < days[0].start ? sparkStart : days[0].start,
          lte: sparkEnd > days[days.length - 1].end ? sparkEnd : days[days.length - 1].end,
        },
        deletedAt: null,
        organizationId,
        ...branchInvitationFilter,
        ...employeeFilter,
      },
      select: { scheduledDate: true },
    }),
    db.checkOut.findMany({
      where: {
        checkOutTime: { gte: sparkStart, lte: sparkEnd },
        checkIn: {
          deletedAt: null,
          visitor: { organizationId, deletedAt: null },
          ...branchCheckInFilter,
          ...employeeFilter,
        },
      },
      select: { checkOutTime: true },
    }),

    // Period check-ins for purpose, hourly footfall, heatmap, source split, top companies
    db.checkIn.findMany({
      where: {
        checkInTime: { gte: periodStart, lte: periodEnd },
        deletedAt: null,
        visitor: { organizationId, deletedAt: null },
        ...branchCheckInFilter,
        ...employeeFilter,
      },
      select: {
        checkInTime: true,
        visitor: { select: { company: true } },
        invitation: { select: { purpose: true, isWalkIn: true } },
        selfCheckinSession: { select: { id: true } },
        hostEmployee: {
          select: { office: { select: { branchId: true } } },
        },
      },
    }),

    // Period & prev period invitations for no-show rate
    db.invitation.findMany({
      where: {
        scheduledDate: { gte: periodStart, lte: periodEnd },
        deletedAt: null,
        organizationId,
        ...branchInvitationFilter,
        ...employeeFilter,
      },
      select: { status: true },
    }),
    db.invitation.findMany({
      where: {
        scheduledDate: { gte: prevStart, lte: prevEnd },
        deletedAt: null,
        organizationId,
        ...branchInvitationFilter,
        ...employeeFilter,
      },
      select: { status: true },
    }),

    // Period & prev period check-outs for avg visit duration
    db.checkOut.aggregate({
      where: {
        checkOutTime: { gte: periodStart, lte: periodEnd },
        durationMinutes: { gt: 0 },
        checkIn: {
          deletedAt: null,
          visitor: { organizationId, deletedAt: null },
          ...branchCheckInFilter,
          ...employeeFilter,
        },
      },
      _avg: { durationMinutes: true },
    }),
    db.checkOut.aggregate({
      where: {
        checkOutTime: { gte: prevStart, lte: prevEnd },
        durationMinutes: { gt: 0 },
        checkIn: {
          deletedAt: null,
          visitor: { organizationId, deletedAt: null },
          ...branchCheckInFilter,
          ...employeeFilter,
        },
      },
      _avg: { durationMinutes: true },
    }),

    // Period & prev period decided approvals for turnaround time
    db.approval.findMany({
      where: {
        approvedAt: { gte: periodStart, lte: periodEnd },
        status: { in: ["APPROVED", "REJECTED"] },
        invitation: {
          organizationId,
          deletedAt: null,
          ...branchInvitationFilter,
          ...employeeFilter,
        },
      },
      select: { createdAt: true, approvedAt: true },
    }),
    db.approval.findMany({
      where: {
        approvedAt: { gte: prevStart, lte: prevEnd },
        status: { in: ["APPROVED", "REJECTED"] },
        invitation: {
          organizationId,
          deletedAt: null,
          ...branchInvitationFilter,
          ...employeeFilter,
        },
      },
      select: { createdAt: true, approvedAt: true },
    }),

    // By Department
    db.department.findMany({
      where: { organizationId },
      select: {
        id: true,
        name: true,
        employees: {
          where: isEmployee && employeeId ? { id: employeeId } : {},
          select: {
            _count: { select: { checkInsHosted: true } },
          },
        },
      },
    }),

    // Visitor-Type Mix
    db.visitorType.findMany({
      where: { organizationId },
      select: {
        id: true,
        name: true,
        badgeColor: true,
        _count: { select: { visitors: true } },
      },
    }),

    // Top Hosts
    db.employee.findMany({
      where: {
        organizationId,
        ...(isEmployee && employeeId ? { id: employeeId } : {}),
      },
      select: {
        id: true,
        user: { select: { name: true } },
        office: { select: { name: true } },
        _count: { select: { checkInsHosted: true } },
      },
      orderBy: { checkInsHosted: { _count: "desc" } },
      take: 5,
    }),

    // Branches for branch comparison
    db.branch.findMany({
      where: { organizationId, deletedAt: null },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),

    // Active checked-in visitors by branch
    db.checkIn.findMany({
      where: {
        status: { in: ["CHECKED_IN", "OVERSTAYED"] },
        deletedAt: null,
        visitor: { organizationId, deletedAt: null },
        hostEmployee: { organizationId },
        ...employeeFilter,
      },
      select: {
        hostEmployee: { select: { office: { select: { branchId: true } } } },
      },
    }),

    // Contractor documents expiring in 30 days
    db.document.count({
      where: {
        organizationId,
        deletedAt: null,
        OR: [
          { contractorCompanyId: { not: null } },
          { contractorWorkerId: { not: null } },
        ],
        expiryDate: { gte: now, lte: in30Days },
      },
    }),

    // Parking slots & occupancy today
    db.parkingSlot.count({
      where: {
        isActive: true,
        lot: {
          organizationId,
          isActive: true,
          ...(branchId ? { office: { branchId } } : {}),
        },
      },
    }),
    db.parkingAssignment.count({
      where: {
        organizationId,
        status: { in: ["RESERVED", "OCCUPIED", "OVERSTAY"] },
        reservedFrom: { lte: todayEnd },
        reservedUntil: { gte: todayStart },
        ...(branchId ? { slot: { lot: { office: { branchId } } } } : {}),
      },
    }),

    // Pending deliveries
    db.delivery.count({
      where: {
        organizationId,
        deletedAt: null,
        status: { in: ["RECEIVED", "NOTIFIED"] },
        ...(branchId ? { recipientEmployee: { office: { branchId } } } : {}),
        ...(isEmployee && employeeId ? { recipientEmployeeId: employeeId } : {}),
      },
    }),

    // Feedback / NPS in period
    db.feedbackResponse.findMany({
      where: {
        organizationId,
        createdAt: { gte: periodStart, lte: periodEnd },
        ...(branchId ? { branchId } : {}),
        ...(isEmployee && employeeId ? { hostEmployeeId: employeeId } : {}),
      },
      select: { npsScore: true, csatScore: true },
    }),
  ]);

  const todayVisitors = todayCheckInsCount + todayInvitationsCount;
  const prevTodayVisitors = yesterdayCheckIns + yesterdayInvitations;

  // Daily buckets for chart & 7-day sparklines (all in org timezone)
  const checkInByDateKey = new Map<string, number>();
  for (const row of sparkCheckIns) {
    const key = getZonedDayBounds(row.checkInTime, timezone).dateKey;
    checkInByDateKey.set(key, (checkInByDateKey.get(key) ?? 0) + 1);
  }
  const inviteByDateKey = new Map<string, number>();
  for (const row of sparkInvitations) {
    const key = getZonedDayBounds(row.scheduledDate, timezone).dateKey;
    inviteByDateKey.set(key, (inviteByDateKey.get(key) ?? 0) + 1);
  }
  const checkOutByDateKey = new Map<string, number>();
  for (const row of sparkCheckOuts) {
    const key = getZonedDayBounds(row.checkOutTime, timezone).dateKey;
    checkOutByDateKey.set(key, (checkOutByDateKey.get(key) ?? 0) + 1);
  }

  const dailyVisitors = days.map((d) => {
    const ci = checkInByDateKey.get(d.dateKey) ?? 0;
    const inv = inviteByDateKey.get(d.dateKey) ?? 0;
    return {
      date: d.label,
      fullDate: d.dateKey,
      visitors: ci + inv,
      checkedIn: ci,
    };
  });

  const checkInsSparkline = sparkDays.map((d) => checkInByDateKey.get(d.dateKey) ?? 0);
  const visitorsSparkline = sparkDays.map(
    (d) => (checkInByDateKey.get(d.dateKey) ?? 0) + (inviteByDateKey.get(d.dateKey) ?? 0)
  );
  const checkOutsSparkline = sparkDays.map((d) => checkOutByDateKey.get(d.dateKey) ?? 0);
  const invitesSparkline = sparkDays.map((d) => inviteByDateKey.get(d.dateKey) ?? 0);

  // Purpose analysis, hourly footfall (org timezone), peak-hour heatmap, source split, top companies
  const purposeCounts = new Map<string, number>();
  const hourlyCounts = new Array<number>(24).fill(0);
  const heatmapGrid = new Array<number>(7 * 24).fill(0);
  const companyCounts = new Map<string, number>();
  const branchPeriodCounts = new Map<string, number>();
  let walkInCount = 0;
  let preRegisteredCount = 0;
  let selfCheckInCount = 0;

  for (const ci of periodCheckIns) {
    const purpose = ci.invitation?.purpose || "General Visit";
    purposeCounts.set(purpose, (purposeCounts.get(purpose) ?? 0) + 1);

    const zp = getZonedParts(ci.checkInTime, timezone);
    hourlyCounts[zp.hour] += 1;
    heatmapGrid[zp.weekday * 24 + zp.hour] += 1;

    if (ci.selfCheckinSession) {
      selfCheckInCount += 1;
    } else if (!ci.invitation || ci.invitation.isWalkIn) {
      walkInCount += 1;
    } else {
      preRegisteredCount += 1;
    }

    const company = ci.visitor.company?.trim();
    if (company) {
      companyCounts.set(company, (companyCounts.get(company) ?? 0) + 1);
    }

    const bId = ci.hostEmployee.office?.branchId;
    if (bId) {
      branchPeriodCounts.set(bId, (branchPeriodCounts.get(bId) ?? 0) + 1);
    }
  }

  const purposeAnalysis: NamedValueColor[] = Array.from(purposeCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([name, value], idx) => ({
      name: name.length > 20 ? `${name.slice(0, 20)}...` : name,
      value,
      color: PALETTE[idx % PALETTE.length],
    }));

  const hourlyFootfall = [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19].map((hour) => ({
    time: hour === 12 ? "12 PM" : hour > 12 ? `${hour - 12} PM` : `${hour} AM`,
    count: hourlyCounts[hour],
  }));

  const peakHourHeatmap: PeakHourCell[] = [];
  for (let weekday = 0; weekday < 7; weekday++) {
    for (let hour = 0; hour < 24; hour++) {
      peakHourHeatmap.push({
        weekday,
        weekdayLabel: WEEKDAY_LABELS[weekday],
        hour,
        count: heatmapGrid[weekday * 24 + hour],
      });
    }
  }

  const totalSource = walkInCount + preRegisteredCount + selfCheckInCount;
  const sourceSplit: SourceSplitItem[] = [
    {
      source: "PRE_REGISTERED",
      label: "Pre-registered",
      count: preRegisteredCount,
      percent: totalSource > 0 ? Math.round((preRegisteredCount / totalSource) * 100) : 0,
    },
    {
      source: "WALK_IN",
      label: "Walk-in",
      count: walkInCount,
      percent: totalSource > 0 ? Math.round((walkInCount / totalSource) * 100) : 0,
    },
    {
      source: "SELF_CHECKIN",
      label: "Self check-in",
      count: selfCheckInCount,
      percent: totalSource > 0 ? Math.round((selfCheckInCount / totalSource) * 100) : 0,
    },
  ];

  const topCompanies: TopCompanyItem[] = Array.from(companyCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([company, count]) => ({ company, count }));

  const activeByBranch = new Map<string, number>();
  for (const row of activeCheckedInsByBranch) {
    const bId = row.hostEmployee.office?.branchId;
    if (bId) {
      activeByBranch.set(bId, (activeByBranch.get(bId) ?? 0) + 1);
    }
  }

  const branchComparison: BranchComparisonItem[] = branches.map((b) => ({
    branchId: b.id,
    branchName: b.name,
    checkIns: branchPeriodCounts.get(b.id) ?? 0,
    checkedInNow: activeByBranch.get(b.id) ?? 0,
  }));

  const byDepartment: NamedValueColor[] = departments
    .map((dept, idx) => ({
      name: dept.name,
      value: dept.employees.reduce((sum, e) => sum + e._count.checkInsHosted, 0),
      color: PALETTE[idx % PALETTE.length],
    }))
    .filter((d) => d.value > 0);

  const visitorTypeMix: NamedValueColor[] = visitorTypes.map((vt, index) => ({
    name: vt.name,
    value: vt._count.visitors,
    color: PALETTE[index % PALETTE.length],
  }));

  const topHosts = topHostEmployees.map((h) => ({
    name: h.user.name,
    office: h.office?.name || "Main Reception",
    visitorCount: h._count.checkInsHosted,
  }));

  // Insights calculations
  const avgDurationCurrent = Math.round(periodCheckOuts._avg.durationMinutes ?? 0);
  const avgDurationPrevious = Math.round(prevPeriodCheckOuts._avg.durationMinutes ?? 0);
  const avgVisitDurationMinutes = calculateComparison(avgDurationCurrent, avgDurationPrevious);

  const calcNoShow = (rows: Array<{ status: string }>) => {
    const total = rows.length;
    const noShows = rows.filter((r) => r.status === "EXPIRED").length;
    const rate = total > 0 ? Math.round((noShows / total) * 1000) / 10 : 0;
    return { total, noShows, rate };
  };
  const currentNoShow = calcNoShow(periodInvitations);
  const prevNoShow = calcNoShow(prevPeriodInvitations);
  const noShowCmp = calculateComparison(currentNoShow.rate, prevNoShow.rate);
  const noShowRate = {
    ratePercent: currentNoShow.rate,
    noShowCount: currentNoShow.noShows,
    totalScheduled: currentNoShow.total,
    previousRatePercent: prevNoShow.rate,
    deltaPercent: noShowCmp.deltaPercent,
    direction: noShowCmp.direction,
  };

  const calcTurnaround = (rows: Array<{ createdAt: Date; approvedAt: Date | null }>) => {
    const valid = rows.filter((r): r is { createdAt: Date; approvedAt: Date } => r.approvedAt !== null);
    if (valid.length === 0) return 0;
    const totalMins = valid.reduce(
      (sum, r) => sum + Math.max(0, (r.approvedAt.getTime() - r.createdAt.getTime()) / 60000),
      0
    );
    return Math.round(totalMins / valid.length);
  };
  const approvalTurnaroundMinutes = calculateComparison(
    calcTurnaround(periodApprovals),
    calcTurnaround(prevPeriodApprovals)
  );

  const occupancyPercent =
    totalParkingSlots > 0
      ? Math.min(100, Math.round((occupiedParkingCount / totalParkingSlots) * 100))
      : 0;

  let npsScore: number | null = null;
  let avgCsat: number | null = null;
  if (feedbackResponses.length > 0) {
    const promoters = feedbackResponses.filter((r) => r.npsScore >= 9).length;
    const detractors = feedbackResponses.filter((r) => r.npsScore <= 6).length;
    npsScore = Math.round(((promoters - detractors) / feedbackResponses.length) * 100);
    const csatRows = feedbackResponses.filter((r) => r.csatScore !== null);
    if (csatRows.length > 0) {
      const csatSum = csatRows.reduce((acc, r) => acc + (r.csatScore ?? 0), 0);
      avgCsat = Math.round((csatSum / csatRows.length) * 10) / 10;
    }
  }

  const responseData: DashboardStatsResponse = {
    cards: {
      todayVisitors,
      checkedInNow,
      pendingApprovals,
      upcomingNext3h,
      overstaying,
      checkedOutToday,
      deltas: {
        todayVisitors: todayVisitors - prevTodayVisitors,
        checkedInNow: checkedInNow - onSiteAtPrevWindow,
        pendingApprovals: pendingApprovals - pendingApprovalsPrev,
        overstaying: overstaying - overstaysPrev,
      },
      kpis: {
        checkedInNow: buildKpiMetric(checkedInNow, onSiteAtPrevWindow, checkInsSparkline),
        todayVisitors: buildKpiMetric(todayVisitors, prevTodayVisitors, visitorsSparkline),
        pendingApprovals: buildKpiMetric(pendingApprovals, pendingApprovalsPrev, invitesSparkline),
        upcomingNext3h: buildKpiMetric(upcomingNext3h, upcomingPrev, invitesSparkline),
        overstaying: buildKpiMetric(overstaying, overstaysPrev, checkInsSparkline),
        checkedOutToday: buildKpiMetric(checkedOutToday, checkedOutPrev, checkOutsSparkline),
      },
    },
    charts: {
      dailyVisitors,
      byDepartment,
      visitorTypeMix,
      purposeAnalysis,
      hourlyFootfall,
      topHosts,
      sourceSplit,
      peakHourHeatmap,
      topCompanies,
      branchComparison,
    },
    insights: {
      avgVisitDurationMinutes,
      noShowRate,
      approvalTurnaroundMinutes,
      contractorDocsExpiring30d,
      parkingOccupancy: {
        occupied: occupiedParkingCount,
        totalSlots: totalParkingSlots,
        occupancyPercent,
      },
      pendingDeliveries,
      feedbackNps: {
        npsScore,
        avgCsat,
        responseCount: feedbackResponses.length,
      },
    },
    meta: {
      timezone,
      range,
      branchId: branchId || null,
      isEmployee,
      lastRefreshedAt: now.toISOString(),
    },
  };

  if (!params.skipCache) {
    const redisConnectStartedAt = performance.now();
    void getRedisConnection()
      .then((redis) => {
        debugTiming("dashboard.stats.redis.connection", performance.now() - redisConnectStartedAt);
        if (!redis) return;
        const cacheWriteStartedAt = performance.now();
        return redis
          .set(cacheKey, JSON.stringify(responseData), "EX", STATS_CACHE_TTL_SECONDS)
          .then(() =>
            debugTiming("dashboard.stats.redis.write", performance.now() - cacheWriteStartedAt)
          )
          .catch(() =>
            debugTiming("dashboard.stats.redis.write", performance.now() - cacheWriteStartedAt)
          );
      })
      .catch(() =>
        debugTiming("dashboard.stats.redis.connection", performance.now() - redisConnectStartedAt)
      );
  }

  return responseData;
}
