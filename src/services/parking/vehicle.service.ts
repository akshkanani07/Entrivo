import "server-only";
import { Prisma, VehicleType } from "@prisma/client";
import { prisma } from "@/lib/db";
import { displayPlateNumber, maskPlateNumber, normalizePlateNumber } from "@/lib/parking";
import { getOrgPolicy } from "@/lib/settings-registry";
import { hasVehicle, OptionalVehicleInput } from "@/lib/vehicle-input";
import { notify } from "@/services/notifications/dispatcher";
import { NotificationEvent } from "@/services/notifications/events";

export class VehicleBlacklistedError extends Error {
  public readonly status = 403;

  constructor(message = "Vehicle is blacklisted by organization parking policy.") {
    super(message);
    this.name = "VehicleBlacklistedError";
  }
}

export interface SaveVisitorVehicleParams {
  organizationId: string;
  visitorId: string;
  vehicle?: Partial<OptionalVehicleInput> | null;
  actor?: {
    userId?: string | null;
    name?: string | null;
  };
}

export interface SaveVisitorVehicleResult {
  id: string;
  plateDisplay: string;
  type: VehicleType;
}

export async function saveVisitorVehicle(
  tx: Prisma.TransactionClient,
  params: SaveVisitorVehicleParams
): Promise<SaveVisitorVehicleResult | null> {
  if (!hasVehicle(params.vehicle)) {
    return null;
  }

  const rawPlate = params.vehicle?.plateNumber?.trim() ?? "";
  const plateNumber = normalizePlateNumber(rawPlate);
  const plateDisplay = displayPlateNumber(rawPlate);
  const maskedPlate = maskPlateNumber(plateNumber);
  const vehicleType = params.vehicle?.type ?? "CAR";
  const make = params.vehicle?.make?.trim() || null;
  const color = params.vehicle?.color?.trim() || null;

  const blacklistMatch = await tx.blacklistVisitor.findFirst({
    where: {
      organizationId: params.organizationId,
      vehiclePlateNumber: plateNumber,
    },
    select: { id: true },
  });

  if (blacklistMatch) {
    await prisma.securityLog.create({
      data: {
        organizationId: params.organizationId,
        logType: "BLACKLIST_MATCH",
        description: `Vehicle registration matched a blacklisted vehicle (plate ${maskedPlate}).`,
        severity: "CRITICAL",
        guardName: params.actor?.name?.trim() || "System",
      },
    });

    await notify(NotificationEvent.SECURITY_ALERT, {
      organizationId: params.organizationId,
      visitorName: "Vehicle blacklist match",
      hostName: "Security team",
      severity: "CRITICAL",
      reason: "A vehicle matched the organization parking blacklist.",
      entityId: `vehicle-blacklist-${params.visitorId}`,
    });

    const { policy } = await getOrgPolicy(params.organizationId);
    if (policy.parkingBlacklistEnforcement === "BLOCK") {
      throw new VehicleBlacklistedError(
        "Vehicle registration blocked by organization parking blacklist policy."
      );
    }
  }

  const saved = await tx.vehicle.upsert({
    where: {
      organizationId_plateNumber_visitorId: {
        organizationId: params.organizationId,
        plateNumber,
        visitorId: params.visitorId,
      },
    },
    create: {
      organizationId: params.organizationId,
      visitorId: params.visitorId,
      plateNumber,
      plateDisplay,
      type: vehicleType,
      make,
      color,
    },
    update: {
      plateDisplay,
      type: vehicleType,
      make,
      color,
    },
    select: {
      id: true,
      plateDisplay: true,
      type: true,
    },
  });

  await tx.auditLog.create({
    data: {
      organizationId: params.organizationId,
      userId: params.actor?.userId ?? null,
      action: "VEHICLE_UPSERT",
      entity: "VEHICLE",
      entityId: saved.id,
      details: JSON.stringify({
        visitorId: params.visitorId,
        maskedPlate,
        type: saved.type,
      }),
    },
  });

  return saved;
}
