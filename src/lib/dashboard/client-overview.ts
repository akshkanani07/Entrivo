import "server-only";

import type { PrismaClient } from "@prisma/client";
import type { CurrentUser } from "@/types";
import { getRedisConnectionIfReady } from "@/lib/queue";
import { buildSetupChecklist } from "@/lib/setup-checklist";
import { getRangeBounds, getZonedDayBounds, resolveSafeTimezone } from "./timezone";
import type { DashboardOverview } from "@/components/dashboard/dashboard-types";
import { activeVisitWhere } from "@/lib/visit-predicates";

export async function getDashboardClientOverview({
  db,
  organizationId,
  user,
  branchId,
  now = new Date(),
}: {
  db: PrismaClient;
  organizationId: string;
  user: CurrentUser;
  branchId?: string;
  now?: Date;
}): Promise<DashboardOverview> {
  const organization = await db.organization.findFirst({
    where: { id: organizationId, deletedAt: null },
    select: {
      name: true,
      address: true,
      contactEmail: true,
      timezone: true,
    },
  });
  if (!organization) throw new Error("Organization not found");

  const timezone = resolveSafeTimezone(organization.timezone);
  const { start: startOfToday } = getZonedDayBounds(now, timezone);
  const upcomingDays = getRangeBounds("30d", timezone, now).days;
  const nextThirtyDays = upcomingDays[upcomingDays.length - 1]?.end;
  const nextThreeHours = new Date(now.getTime() + 3 * 60 * 60 * 1000);
  const last24Hours = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  const last30Days = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  const role = user.role;
  const isEmployee = role === "EMPLOYEE";
  const isAdmin = role === "ORG_ADMIN" || role === "SUPER_ADMIN";

  const employee = isEmployee
    ? await db.employee.findFirst({
        where: { userId: user.id, organizationId, deletedAt: null },
        select: { id: true },
      })
    : null;
  const employeeScope = isEmployee
    ? { hostEmployeeId: employee?.id ?? "__never_match__" }
    : {};
  const hostEmployeeScope = {
    hostEmployee: {
      organizationId,
      ...(branchId ? { office: { branchId } } : {}),
    },
  };
  const branchScope = hostEmployeeScope;
  const checkInScope = {
    visitor: { organizationId, deletedAt: null },
    ...employeeScope,
    ...hostEmployeeScope,
  };
  const invitationScope = {
    organizationId,
    deletedAt: null,
    ...employeeScope,
    ...hostEmployeeScope,
  };
  const activeEmergencyScope = {
    organizationId,
    status: "ACTIVE" as const,
    ...(branchId ? { branchId } : {}),
  };

  const [
    activeVisitorCount,
    activeVisitors,
    arrivalsSoon,
    upcomingInvitations,
    timeline,
    pendingApprovalsCount,
    pendingApprovals,
    pendingSelfCheckIns,
    deliveriesWaiting,
    occupiedParking,
    totalParkingSlots,
    expiringDocuments,
    overdueVisitors,
    blacklistHits,
    failedNotifications,
    activeEmergency,
    unaccountedPersons,
    visitorCount,
    invitationCount,
    checkInCount,
    feedback,
  ] = await Promise.all([
    db.checkIn.count({
      where: { ...checkInScope, ...activeVisitWhere() },
    }),
    db.checkIn.findMany({
      where: { ...checkInScope, ...activeVisitWhere() },
      select: {
        id: true,
        checkInTime: true,
        expectedCheckout: true,
        status: true,
        badgeNumber: true,
        visitor: {
          select: {
            id: true,
            name: true,
            company: true,
            visitorType: { select: { name: true, badgeColor: true } },
          },
        },
        hostEmployee: { select: { user: { select: { name: true } } } },
      },
      orderBy: { checkInTime: "asc" },
      take: 8,
    }),
    db.invitation.findMany({
      where: {
        ...invitationScope,
        scheduledDate: { gte: startOfToday, lte: nextThreeHours },
        status: { in: ["APPROVED", "PENDING"] },
      },
      select: {
        id: true,
        scheduledDate: true,
        startTime: true,
        status: true,
        visitor: { select: { name: true, company: true } },
        hostEmployee: { select: { user: { select: { name: true } } } },
      },
      orderBy: [{ scheduledDate: "asc" }, { startTime: "asc" }],
      take: 8,
    }),
    db.invitation.findMany({
      where: {
        ...invitationScope,
        scheduledDate: {
          gte: startOfToday,
          lte: nextThirtyDays ?? startOfToday,
        },
        status: { in: ["APPROVED", "PENDING"] },
      },
      select: {
        id: true,
        scheduledDate: true,
        startTime: true,
        endTime: true,
        status: true,
        purpose: true,
        visitor: { select: { name: true, company: true } },
        hostEmployee: { select: { user: { select: { name: true } } } },
        meetingRoom: { select: { name: true } },
      },
      orderBy: [{ scheduledDate: "asc" }, { startTime: "asc" }],
      take: 8,
    }),
    db.checkIn.findMany({
      where: { ...checkInScope, checkInTime: { gte: startOfToday } },
      select: {
        id: true,
        checkInTime: true,
        status: true,
        visitor: { select: { name: true, company: true } },
        hostEmployee: { select: { user: { select: { name: true } } } },
      },
      orderBy: { checkInTime: "desc" },
      take: 8,
    }),
    db.approval.count({
      where: {
        status: "PENDING",
        invitation: { organizationId, deletedAt: null, ...branchScope, ...employeeScope },
        ...(isEmployee ? { approverId: employee?.id ?? "__never_match__" } : {}),
      },
    }),
    isEmployee && employee
      ? db.approval.findMany({
          where: {
            approverId: employee.id,
            status: "PENDING",
            invitation: { organizationId, deletedAt: null, ...branchScope },
          },
          select: {
            id: true,
            invitation: {
              select: {
                id: true,
                scheduledDate: true,
                visitor: { select: { name: true, company: true } },
              },
            },
          },
          orderBy: { createdAt: "asc" },
          take: 5,
        })
      : Promise.resolve([]),
    role === "RECEPTIONIST"
      ? db.selfCheckinSession.count({
          where: {
            organizationId,
            status: "AWAITING_CONFIRMATION",
            ...(branchId ? { point: { office: { branchId } } } : {}),
          },
        })
      : Promise.resolve(0),
    role === "RECEPTIONIST"
      ? db.delivery.count({
          where: {
            organizationId,
            deletedAt: null,
            status: { in: ["RECEIVED", "NOTIFIED"] },
            recipientEmployee: {
              organizationId,
              ...(branchId ? { office: { branchId } } : {}),
            },
          },
        })
      : Promise.resolve(0),
    role === "RECEPTIONIST"
      ? db.parkingAssignment.count({
          where: {
            organizationId,
            status: "OCCUPIED",
            ...(branchId ? { slot: { lot: { office: { branchId } } } } : {}),
          },
        })
      : Promise.resolve(0),
    role === "RECEPTIONIST"
      ? db.parkingSlot.count({
          where: {
            isActive: true,
            lot: {
              organizationId,
              isActive: true,
              ...(branchId ? { office: { branchId } } : {}),
            },
          },
        })
      : Promise.resolve(0),
    isAdmin
      ? db.document.count({
          where: {
            organizationId,
            deletedAt: null,
            OR: [{ contractorCompanyId: { not: null } }, { contractorWorkerId: { not: null } }],
            expiryDate: { gte: now, lte: new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000) },
          },
        })
      : Promise.resolve(0),
    db.checkIn.count({
      where: {
        ...checkInScope,
        OR: [
          { status: "OVERSTAYED" },
          { status: "CHECKED_IN", expectedCheckout: { lt: now } },
        ],
      },
    }),
    role === "SECURITY_GUARD"
      ? db.securityLog.count({
          where: { organizationId, logType: "BLACKLIST_MATCH", createdAt: { gte: startOfToday } },
        })
      : Promise.resolve(0),
    db.notification.count({
      where: { organizationId, status: "FAILED", createdAt: { gte: last24Hours } },
    }),
    db.emergencyEvent.findFirst({
      where: activeEmergencyScope,
      select: { id: true, message: true, startedAt: true },
      orderBy: { startedAt: "desc" },
    }),
    db.musterAccountEntry.count({
      where: { status: "UNACCOUNTED", emergencyEvent: activeEmergencyScope },
    }),
    db.visitor.count({ where: { organizationId, deletedAt: null } }),
    db.invitation.count({ where: { organizationId, deletedAt: null } }),
    db.checkIn.count({ where: { visitor: { organizationId, deletedAt: null } } }),
    isEmployee && employee
      ? db.feedbackResponse.aggregate({
          where: {
            organizationId,
            hostEmployeeId: employee.id,
            createdAt: { gte: last30Days },
            ...(branchId ? { branchId } : {}),
          },
          _avg: { npsScore: true },
          _count: { _all: true },
        })
      : Promise.resolve(null),
  ]);

  const setupChecklist = isAdmin
    ? await (async () => {
        const [
          officeCount,
          floorCount,
          zoneCount,
          visitorTypeCount,
          hostCount,
          activeNdaCount,
          recentSuccessfulEmailCount,
          pairedKioskCount,
          selfCheckInPointCount,
          musterPointCount,
        ] = await Promise.all([
          db.office.count({ where: { deletedAt: null, branch: { organizationId } } }),
          db.floor.count({ where: { deletedAt: null, office: { branch: { organizationId } } } }),
          db.zone.count({ where: { deletedAt: null, floor: { office: { branch: { organizationId } } } } }),
          db.visitorType.count({ where: { organizationId, deletedAt: null } }),
          db.employee.count({
            where: { organizationId, deletedAt: null, user: { isActive: true } },
          }),
          db.ndaTemplate.count({ where: { organizationId, isActive: true } }),
          db.notification.count({
            where: {
              organizationId,
              channel: "EMAIL",
              status: { in: ["SENT", "OPENED"] },
              createdAt: { gte: last30Days },
            },
          }),
          db.kiosk.count({
            where: { organizationId, isActive: true, deviceTokenHash: { not: null } },
          }),
          db.selfCheckinPoint.count({ where: { organizationId, status: "ACTIVE" } }),
          db.musterPoint.count({ where: { organizationId, isActive: true } }),
        ]);
        return buildSetupChecklist({
          organizationProfile: Boolean(
            organization.name.trim() &&
              organization.address?.trim() &&
              organization.contactEmail?.trim()
          ),
          timezone: Boolean(organization.timezone.trim()),
          offices: officeCount > 0,
          floors: floorCount > 0,
          zones: zoneCount > 0,
          visitorTypes: visitorTypeCount > 0,
          hosts: hostCount > 0,
          ndaTemplate: activeNdaCount > 0,
          emailChannel: recentSuccessfulEmailCount > 0,
          pairedKiosk: pairedKioskCount > 0,
          selfCheckInPoint: selfCheckInPointCount > 0,
          musterPoints: musterPointCount > 0,
        });
      })()
    : null;

  const [emailFailures, webhookFailures] = isAdmin
    ? await Promise.all([
        db.notification.count({
          where: { organizationId, channel: "EMAIL", status: "FAILED", createdAt: { gte: last24Hours } },
        }),
        db.webhookDelivery.count({
          where: { organizationId, status: "FAILED", createdAt: { gte: last24Hours } },
        }),
      ])
    : [0, 0];

  const attention = [
    ...(pendingApprovalsCount > 0
      ? [{ key: "approvals", label: "Pending approvals", count: pendingApprovalsCount, href: "/approvals" }]
      : []),
    ...(overdueVisitors > 0
      ? [{ key: "overstays", label: "Overstays", count: overdueVisitors, href: "/visitors?status=OVERSTAYED" }]
      : []),
    ...(expiringDocuments > 0
      ? [{ key: "documents", label: "Expiring contractor documents", count: expiringDocuments, href: "/contractors?filter=expiring" }]
      : []),
    ...(failedNotifications > 0
      ? [{ key: "notifications", label: "Failed notifications", count: failedNotifications, href: "/notifications" }]
      : []),
    ...(activeEmergency && unaccountedPersons > 0
      ? [{ key: "muster", label: "People not accounted for", count: unaccountedPersons, href: "/muster" }]
      : []),
  ];

  const redis = isAdmin ? getRedisConnectionIfReady() : null;
  const response: DashboardOverview = {
    role,
    branchId: branchId ?? null,
    activeVisitorCount,
    activeVisitors: activeVisitors.map((item) => ({
      id: item.id,
      checkInTime: item.checkInTime.toISOString(),
      expectedCheckout: item.expectedCheckout?.toISOString() ?? null,
      isOverstaying:
        item.status === "OVERSTAYED" ||
        Boolean(item.expectedCheckout && item.expectedCheckout < now),
      badgeNumber: item.badgeNumber,
      visitor: item.visitor,
      hostName: item.hostEmployee.user.name,
    })),
    arrivalsSoon: arrivalsSoon.map((item) => ({
      ...item,
      scheduledDate: item.scheduledDate.toISOString(),
    })),
    upcomingInvitations: upcomingInvitations.map((item) => ({
      ...item,
      scheduledDate: item.scheduledDate.toISOString(),
    })),
    timeline: timeline.map((item) => ({
      ...item,
      checkInTime: item.checkInTime.toISOString(),
    })),
    pendingApprovalsCount,
    pendingApprovals: pendingApprovals.map((approval) => ({
      ...approval,
      invitation: {
        ...approval.invitation,
        scheduledDate: approval.invitation.scheduledDate.toISOString(),
      },
    })),
    pendingSelfCheckIns,
    deliveriesWaiting,
    parking: { occupied: occupiedParking, total: totalParkingSlots },
    expiringDocuments,
    overdueVisitors,
    blacklistHits,
    activeEmergency: activeEmergency
      ? {
          id: activeEmergency.id,
          message: activeEmergency.message,
          startedAt: activeEmergency.startedAt.toISOString(),
          unaccountedPersons,
        }
      : null,
    attention,
    feedback: feedback
      ? {
          averageScore: Math.round((feedback._avg.npsScore ?? 0) * 10) / 10,
          responses: feedback._count._all,
        }
      : null,
    setupChecklist,
    isEmptyOrganization: visitorCount === 0 && invitationCount === 0 && checkInCount === 0,
    systemHealth: isAdmin
      ? {
          queue: redis ? "Redis connected" : "In-process fallback",
          notificationWorkerFailures: failedNotifications,
          emailFailures,
          webhookFailures,
        }
      : null,
  };

  return response;
}
