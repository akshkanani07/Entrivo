import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Prisma } from "@prisma/client";

const mocks = vi.hoisted(() => ({
  prisma: {
    securityLog: { create: vi.fn() },
  },
  tx: {
    blacklistVisitor: { findFirst: vi.fn() },
    vehicle: { upsert: vi.fn() },
    auditLog: { create: vi.fn() },
  },
  getOrgPolicy: vi.fn(),
  notify: vi.fn(),
}));

vi.mock("@/lib/db", () => ({ prisma: mocks.prisma }));
vi.mock("@/lib/settings-registry", () => ({ getOrgPolicy: mocks.getOrgPolicy }));
vi.mock("@/services/notifications/dispatcher", () => ({ notify: mocks.notify }));

import { saveVisitorVehicle, VehicleBlacklistedError } from "@/services/parking/vehicle.service";

describe("saveVisitorVehicle", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.tx.blacklistVisitor.findFirst.mockResolvedValue(null);
    mocks.tx.vehicle.upsert.mockResolvedValue({
      id: "veh-1",
      plateDisplay: "GJ03AB1234",
      type: "CAR",
    });
    mocks.tx.auditLog.create.mockResolvedValue({ id: "audit-1" });
    mocks.prisma.securityLog.create.mockResolvedValue({ id: "sec-1" });
    mocks.notify.mockResolvedValue(undefined);
    mocks.getOrgPolicy.mockResolvedValue({ policy: { parkingBlacklistEnforcement: "BLOCK" } });
  });

  it("returns null without querying DB when plateNumber is empty", async () => {
    const result = await saveVisitorVehicle(mocks.tx as unknown as Prisma.TransactionClient, {
      organizationId: "org-1",
      visitorId: "vis-1",
      vehicle: { plateNumber: "   ", foreignPlate: false, type: "CAR" },
    });

    expect(result).toBeNull();
    expect(mocks.tx.blacklistVisitor.findFirst).not.toHaveBeenCalled();
    expect(mocks.tx.vehicle.upsert).not.toHaveBeenCalled();
  });

  it("upserts with normalized plate, organizationId, visitorId, and masked audit log", async () => {
    const result = await saveVisitorVehicle(mocks.tx as unknown as Prisma.TransactionClient, {
      organizationId: "org-1",
      visitorId: "vis-1",
      vehicle: {
        plateNumber: "gj 03-ab 1234",
        foreignPlate: false,
        type: "EV",
        make: "Tata Nexon",
        color: "Blue",
      },
      actor: { userId: "user-1", name: "Front Desk" },
    });

    expect(result).toEqual({ id: "veh-1", plateDisplay: "GJ03AB1234", type: "CAR" });
    expect(mocks.tx.vehicle.upsert).toHaveBeenCalledWith({
      where: {
        organizationId_plateNumber_visitorId: {
          organizationId: "org-1",
          plateNumber: "GJ03AB1234",
          visitorId: "vis-1",
        },
      },
      create: {
        organizationId: "org-1",
        visitorId: "vis-1",
        plateNumber: "GJ03AB1234",
        plateDisplay: "GJ 03-AB 1234",
        type: "EV",
        make: "Tata Nexon",
        color: "Blue",
      },
      update: {
        plateDisplay: "GJ 03-AB 1234",
        type: "EV",
        make: "Tata Nexon",
        color: "Blue",
      },
      select: { id: true, plateDisplay: true, type: true },
    });

    const auditCall = mocks.tx.auditLog.create.mock.calls[0][0];
    expect(auditCall.data.details).toContain("***34");
    expect(auditCall.data.details).not.toContain("GJ03AB1234");
  });

  it("throws VehicleBlacklistedError and logs masked plate when policy is BLOCK", async () => {
    mocks.tx.blacklistVisitor.findFirst.mockResolvedValue({ id: "bl-1" });
    mocks.getOrgPolicy.mockResolvedValue({ policy: { parkingBlacklistEnforcement: "BLOCK" } });

    await expect(
      saveVisitorVehicle(mocks.tx as unknown as Prisma.TransactionClient, {
        organizationId: "org-1",
        visitorId: "vis-1",
        vehicle: { plateNumber: "GJ03AB1234", foreignPlate: false, type: "CAR" },
        actor: { userId: "user-1", name: "Guard" },
      })
    ).rejects.toBeInstanceOf(VehicleBlacklistedError);

    expect(mocks.prisma.securityLog.create).toHaveBeenCalledTimes(1);
    expect(mocks.prisma.securityLog.create.mock.calls[0][0].data.description).toContain("***34");
    expect(mocks.prisma.securityLog.create.mock.calls[0][0].data.description).not.toContain("GJ03AB1234");
    expect(mocks.notify).toHaveBeenCalledTimes(1);
    expect(mocks.tx.vehicle.upsert).not.toHaveBeenCalled();
  });

  it("continues and saves vehicle with security log + alert when policy is WARN", async () => {
    mocks.tx.blacklistVisitor.findFirst.mockResolvedValue({ id: "bl-1" });
    mocks.getOrgPolicy.mockResolvedValue({ policy: { parkingBlacklistEnforcement: "WARN" } });

    const result = await saveVisitorVehicle(mocks.tx as unknown as Prisma.TransactionClient, {
      organizationId: "org-1",
      visitorId: "vis-1",
      vehicle: { plateNumber: "GJ03AB1234", foreignPlate: false, type: "CAR" },
      actor: { userId: "user-1", name: "Guard" },
    });

    expect(result).not.toBeNull();
    expect(mocks.prisma.securityLog.create).toHaveBeenCalledTimes(1);
    expect(mocks.notify).toHaveBeenCalledTimes(1);
    expect(mocks.tx.vehicle.upsert).toHaveBeenCalledTimes(1);
  });
});
