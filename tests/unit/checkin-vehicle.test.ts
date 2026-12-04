import { describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  findActiveVisitByPlate: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({ prisma: {} }));
vi.mock("@/services/notifications/dispatcher", () => ({ notify: vi.fn() }));
vi.mock("@/services/parking/active-vehicle-visit.service", () => ({
  findActiveVisitByPlate: mocks.findActiveVisitByPlate,
}));

import { resolveCheckinVehicleForTransaction } from "@/services/visitors/checkin.service";

function makeTransaction() {
  return {
    $queryRaw: vi.fn().mockResolvedValue([]),
    vehicle: {
      findFirst: vi.fn(),
      findMany: vi.fn().mockResolvedValue([]),
      create: vi.fn().mockResolvedValue({ id: "vehicle-1", type: "CAR" }),
    },
    auditLog: { create: vi.fn().mockResolvedValue({}) },
  };
}

describe("check-in vehicle resolution", () => {
  it("creates and links a normalized vehicle without writing the raw plate to audit details", async () => {
    mocks.findActiveVisitByPlate.mockResolvedValue(null);
    const tx = makeTransaction();

    const vehicle = await resolveCheckinVehicleForTransaction(
      tx as never,
      "org-a",
      "visitor-a",
      { plateNumber: " gj 03-ab 1234 ", type: "EV", otherPlate: false }
    );

    expect(vehicle).toEqual({ id: "vehicle-1", type: "CAR" });
    expect(tx.$queryRaw.mock.calls[0][0].join("")).toContain("IS NULL AS locked");
    expect(tx.vehicle.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        organizationId: "org-a",
        visitorId: "visitor-a",
        plateNumber: "GJ03AB1234",
        plateDisplay: "GJ 03-AB 1234",
        type: "EV",
      }),
    }));
    const auditDetails = JSON.parse(tx.auditLog.create.mock.calls[0][0].data.details);
    expect(auditDetails.maskedPlate).toBe("***34");
    expect(JSON.stringify(auditDetails)).not.toContain("GJ03AB1234");
  });

  it("rejects a plate already attached to an active visit and allows one when no active visit matches", async () => {
    const tx = makeTransaction();
    tx.vehicle.findFirst.mockResolvedValue({
      id: "vehicle-1",
      type: "CAR",
      plateNumber: "GJ03AB1234",
    });
    mocks.findActiveVisitByPlate.mockResolvedValue({
      id: "checkin-existing",
      visitorId: "visitor-existing",
      badgeNumber: "B-10",
      visitor: { name: "Existing visitor" },
    });

    await expect(resolveCheckinVehicleForTransaction(
      tx as never,
      "org-a",
      "visitor-new",
      { vehicleId: "vehicle-1" }
    )).rejects.toMatchObject({ message: "ACTIVE_VEHICLE_CONFLICT" });
    expect(tx.vehicle.create).not.toHaveBeenCalled();

    mocks.findActiveVisitByPlate.mockResolvedValue(null);
    tx.vehicle.findFirst.mockResolvedValue(null);
    await expect(resolveCheckinVehicleForTransaction(
      tx as never,
      "org-a",
      "visitor-new",
      { plateNumber: "GJ03AB1234", type: "CAR", otherPlate: false }
    )).resolves.toEqual({ id: "vehicle-1", type: "CAR" });
  });
});
