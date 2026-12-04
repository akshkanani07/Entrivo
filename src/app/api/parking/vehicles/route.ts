import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requirePermission } from "@/lib/rbac";
import { requireOrg } from "@/lib/tenant";
import { normalizePlateNumber } from "@/lib/plate";
import { activeVisitWhere, upcomingInvitationWhere } from "@/lib/visit-predicates";
import { z } from "zod";
import { checkRateLimit } from "@/lib/rate-limit";
import { audit } from "@/services/audit/audit.service";
import { displayPlateNumber, isValidForeignPlateNumber, isValidIndianPlateNumber } from "@/lib/plate";
import { findActiveVisitByPlate } from "@/services/parking/active-vehicle-visit.service";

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

const registerVehicleSchema = z.object({
  visitorId: z.string().trim().min(1).max(100),
  plateNumber: z.string().trim().min(2).max(24),
  type: z.enum(["CAR", "BIKE", "EV", "OTHER"]),
  otherPlate: z.boolean().default(false),
  make: z.string().trim().max(80).optional(),
  color: z.string().trim().max(40).optional(),
});

export async function POST(request: Request) {
  const auth = await requirePermission("parking.assign");
  if (auth.response) return auth.response;
  const tenant = requireOrg(auth.user);
  if (tenant.response) return tenant.response;
  const organizationId = tenant.organizationId;
  const limit = checkRateLimit(`parking-vehicle:${auth.user.id}`, {
    maxRequests: 60,
    windowMs: 60 * 60 * 1000,
  });
  if (!limit.allowed) {
    return NextResponse.json({ success: false, error: "Too many vehicle requests." }, { status: 429 });
  }
  const parsed = registerVehicleSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ success: false, error: parsed.error.issues[0]?.message ?? "Invalid vehicle." }, { status: 400 });
  }
  const plateNumber = normalizePlateNumber(parsed.data.plateNumber);
  const valid = parsed.data.otherPlate
    ? isValidForeignPlateNumber(parsed.data.plateNumber)
    : isValidIndianPlateNumber(parsed.data.plateNumber);
  if (!valid) {
    return NextResponse.json({ success: false, error: "Vehicle plate number is invalid." }, { status: 400 });
  }

  try {
    const vehicle = await prisma.$transaction(async (tx) => {
      const visitor = await tx.visitor.findFirst({
        where: { id: parsed.data.visitorId, organizationId },
        select: { id: true },
      });
      if (!visitor) throw Object.assign(new Error("VISITOR_NOT_FOUND"), { status: 404 });

      await tx.$queryRaw<Array<{ locked: boolean }>>`
        SELECT pg_advisory_xact_lock(hashtext(${organizationId}), hashtext(${plateNumber})) IS NULL AS locked
      `;
      const activeVisit = await findActiveVisitByPlate(tx, organizationId, plateNumber);
      if (activeVisit && activeVisit.visitorId !== parsed.data.visitorId) {
        throw Object.assign(new Error("ACTIVE_VEHICLE_CONFLICT"), {
          status: 409,
          checkInId: activeVisit.id,
          visitorId: activeVisit.visitorId,
        });
      }
      const existing = await tx.vehicle.findFirst({
        where: { organizationId, visitorId: parsed.data.visitorId, plateNumber },
        select: { id: true, plateDisplay: true, type: true },
      });
      if (existing) return existing;
      const created = await tx.vehicle.create({
        data: {
          organizationId,
          visitorId: parsed.data.visitorId,
          plateNumber,
          plateDisplay: displayPlateNumber(parsed.data.plateNumber),
          type: parsed.data.type,
          make: parsed.data.make || null,
          color: parsed.data.color || null,
        },
        select: { id: true, plateDisplay: true, type: true },
      });
      await tx.auditLog.create({
        data: {
          organizationId,
          userId: auth.user.id,
          action: "VEHICLE_ADDED_FROM_PARKING",
          entity: "VEHICLE",
          entityId: created.id,
          details: JSON.stringify({
            visitorId: parsed.data.visitorId,
            maskedPlate: `***${plateNumber.slice(-2)}`,
            type: created.type,
          }),
        },
      });
      return created;
    });
    await audit({
      organizationId,
      userId: auth.user.id,
      action: "VEHICLE_ADDED_FROM_PARKING",
      entity: "VEHICLE",
      entityId: vehicle.id,
      details: { visitorId: parsed.data.visitorId, maskedPlate: `***${plateNumber.slice(-2)}`, type: vehicle.type },
    }).catch(() => undefined);
    return NextResponse.json({ success: true, data: vehicle }, { status: 201 });
  } catch (error) {
    const status = typeof error === "object" && error !== null && "status" in error
      ? Number((error as { status: number }).status)
      : 500;
    if (status === 404) return NextResponse.json({ success: false, error: "Visitor not found in organization." }, { status: 404 });
    if (status === 409) {
      const conflict = error as { checkInId?: string; visitorId?: string };
      return NextResponse.json({
        success: false,
        error: "This vehicle is already linked to an active visitor check-in.",
        conflict: {
          checkInId: conflict.checkInId,
          visitorId: conflict.visitorId,
          href: conflict.visitorId ? `/visitors/${conflict.visitorId}` : "/visitors",
        },
      }, { status: 409 });
    }
    return NextResponse.json({ success: false, error: "Unable to register vehicle." }, { status: 500 });
  }
}
