import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requirePermission } from "@/lib/rbac";
import { requireOrg } from "@/lib/tenant";
import { normalizePlateNumber } from "@/lib/plate";
import { activeVisitWhere, upcomingInvitationWhere } from "@/lib/visit-predicates";

const activeAssignmentStatuses = ["RESERVED", "OCCUPIED", "OVERSTAY"] as const;

async function getVisitCenteredSource(organizationId: string, now: Date) {
  const activeAssignments = {
    organizationId,
    status: { in: [...activeAssignmentStatuses] },
  };
  const activeCheckIns = await prisma.checkIn.findMany({
    where: {
      ...activeVisitWhere(),
      visitor: { organizationId },
      hostEmployee: { organizationId },
    },
    include: {
      visitor: {
        select: {
          id: true,
          name: true,
          company: true,
          vehicles: {
            where: { organizationId },
            select: { id: true, plateDisplay: true, type: true },
            orderBy: { createdAt: "desc" },
          },
        },
      },
      vehicle: { select: { id: true, organizationId: true, plateDisplay: true, type: true } },
      hostEmployee: { select: { user: { select: { name: true } } } },
      parkingAssignments: {
        where: activeAssignments,
        orderBy: { createdAt: "desc" },
        take: 1,
        include: { slot: { include: { lot: { select: { name: true } } } } },
      },
    },
    orderBy: { checkInTime: "desc" },
  });
  const inside = activeCheckIns.map((checkIn) => {
    const assignment = checkIn.parkingAssignments[0];
    return {
      selectionId: `checkin:${checkIn.id}`,
      checkInId: checkIn.id,
      invitationId: checkIn.invitationId,
      visitorId: checkIn.visitor.id,
      visitorName: checkIn.visitor.name,
      company: checkIn.visitor.company,
      badgeNumber: checkIn.badgeNumber,
      status: checkIn.status,
      host: checkIn.hostEmployee.user.name,
      arrivalTime: checkIn.checkInTime,
      vehicle: checkIn.vehicle?.organizationId === organizationId
        ? {
            id: checkIn.vehicle.id,
            plateDisplay: checkIn.vehicle.plateDisplay,
            type: checkIn.vehicle.type,
          }
        : checkIn.visitor.vehicles[0] ?? null,
      assignment: assignment
        ? { id: assignment.id, slotCode: assignment.slot.code, lotName: assignment.slot.lot.name }
        : null,
    };
  });

  const invitations = await prisma.invitation.findMany({
    where: {
      ...upcomingInvitationWhere(now),
      organizationId,
      hostEmployee: { organizationId },
      OR: [
        { visitor: { organizationId } },
        { visitors: { some: { visitor: { organizationId } } } },
      ],
    },
    include: {
      visitor: {
        select: {
          id: true,
          name: true,
          company: true,
          vehicles: {
            where: { organizationId },
            select: { id: true, plateDisplay: true, type: true },
            orderBy: { createdAt: "desc" },
          },
        },
      },
      visitors: {
        where: { visitor: { organizationId } },
        include: {
          visitor: {
            select: {
              id: true,
              name: true,
              company: true,
              vehicles: {
                where: { organizationId },
                select: { id: true, plateDisplay: true, type: true },
                orderBy: { createdAt: "desc" },
              },
            },
          },
        },
      },
      hostEmployee: { select: { user: { select: { name: true } } } },
      parkingAssignments: {
        where: { ...activeAssignments, checkInId: null },
        orderBy: { createdAt: "desc" },
        include: {
          vehicle: { select: { id: true, organizationId: true, visitorId: true, plateDisplay: true, type: true } },
          slot: { include: { lot: { select: { name: true } } } },
        },
      },
    },
    orderBy: [{ scheduledDate: "asc" }, { startTime: "asc" }],
  });
  const expected = invitations.flatMap((invitation) => {
    const members = invitation.visitors.length
      ? invitation.visitors
          .filter((member) => ["INVITED", "PREREGISTERED"].includes(member.status))
          .map((member) => member.visitor)
      : invitation.visitor
        ? [invitation.visitor]
        : [];
    return members.map((visitor) => {
      const assignment = invitation.parkingAssignments.find(
        (item) => item.vehicle.organizationId === organizationId && item.vehicle.visitorId === visitor.id
      );
      const assignedVehicle = assignment
        ? {
            id: assignment.vehicle.id,
            plateDisplay: assignment.vehicle.plateDisplay,
            type: assignment.vehicle.type,
          }
        : null;
      return {
        selectionId: `invitation:${invitation.id}:visitor:${visitor.id}`,
        checkInId: null,
        invitationId: invitation.id,
        visitorId: visitor.id,
        visitorName: visitor.name,
        company: visitor.company,
        badgeNumber: null,
        status: "EXPECTED" as const,
        host: invitation.hostEmployee.user.name,
        arrivalTime: invitation.scheduledDate,
        arrivalTimeLabel: invitation.startTime,
        vehicle: assignedVehicle ?? visitor.vehicles[0] ?? null,
        assignment: assignment
          ? {
              id: assignment.id,
              slotCode: assignment.slot.code,
              lotName: assignment.slot.lot.name,
            }
          : null,
      };
    });
  });
  return { inside, expected };
}

export async function GET(request: Request) {
  const auth = await requirePermission("parking.read");
  if (auth.response) return auth.response;
  const tenant = requireOrg(auth.user);
  if (tenant.response) return tenant.response;
  const query = new URL(request.url).searchParams.get("q")?.trim().slice(0, 40);
  const normalized = query ? normalizePlateNumber(query) : undefined;
  const organizationId = tenant.organizationId;
  const now = new Date();
  if (new URL(request.url).searchParams.get("view") === "visits") {
    const data = await getVisitCenteredSource(organizationId, now);
    return NextResponse.json({ success: true, data });
  }
  const activeAssignments = {
    organizationId,
    status: { in: [...activeAssignmentStatuses] },
  };
  const activeVisits = {
    ...activeVisitWhere(),
    hostEmployee: { organizationId },
  };
  const upcomingInvitations = {
    ...upcomingInvitationWhere(now),
    organizationId,
    hostEmployee: { organizationId },
  };
  const vehicles = await prisma.vehicle.findMany({
    where: {
      organizationId,
      AND: [{
        OR: [
          { visitor: { is: null } },
          { visitor: { is: { organizationId } } },
        ],
      }],
      ...(query ? {
        OR: [
          { plateNumber: { contains: normalized, mode: "insensitive" } },
          { visitor: { name: { contains: query, mode: "insensitive" } } },
        ],
      } : {}),
    },
    select: {
      id: true,
      plateDisplay: true,
      type: true,
      make: true,
      color: true,
      visitor: {
        select: {
          id: true,
          name: true,
          company: true,
          checkIns: {
            where: {
              ...activeVisits,
              parkingAssignments: { none: activeAssignments },
            },
            select: {
              id: true,
              invitationId: true,
              status: true,
              checkInTime: true,
              expectedCheckout: true,
              badgeNumber: true,
              hostEmployee: { select: { user: { select: { name: true } } } },
            },
            orderBy: { checkInTime: "desc" },
            take: 10,
          },
          invitations: {
            where: {
              ...upcomingInvitations,
              parkingAssignments: { none: activeAssignments },
            },
            select: {
              id: true,
              scheduledDate: true,
              startTime: true,
              endTime: true,
              status: true,
              hostEmployee: { select: { user: { select: { name: true } } } },
            },
            orderBy: { scheduledDate: "asc" },
            take: 10,
          },
          invitationVisitors: {
            where: {
              invitation: {
                ...upcomingInvitations,
                parkingAssignments: { none: activeAssignments },
              },
            },
            select: {
              invitation: {
                select: {
                  id: true,
                  scheduledDate: true,
                  startTime: true,
                  endTime: true,
                  status: true,
                  hostEmployee: { select: { user: { select: { name: true } } } },
                },
              },
            },
            take: 10,
          },
        },
      },
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
  return NextResponse.json({ success: true, data: vehicles });
}
