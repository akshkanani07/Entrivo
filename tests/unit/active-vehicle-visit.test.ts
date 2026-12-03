import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));

import { findActiveVisitByPlate } from "@/services/parking/active-vehicle-visit.service";

describe("active visit lookup by plate", () => {
  it("normalizes the lookup to the tenant and requires a currently active check-in", async () => {
    const client = {
      $queryRaw: vi.fn().mockResolvedValue([{ id: "vehicle-a", visitorId: "visitor-a" }]),
      checkIn: { findFirst: vi.fn().mockResolvedValue(null) },
    };

    const result = await findActiveVisitByPlate(client as never, "org-a", "GJ03AB1234");

    expect(result).toBeNull();
    expect(client.$queryRaw).toHaveBeenCalledWith(
      expect.anything(),
      "org-a",
      "GJ03AB1234"
    );
    expect(client.checkIn.findFirst).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({
        visitor: { organizationId: "org-a" },
        status: { in: ["CHECKED_IN", "OVERSTAYED"] },
        checkOut: { is: null },
        OR: expect.arrayContaining([
          { vehicleId: { in: ["vehicle-a"] } },
          { visitorId: { in: ["visitor-a"] } },
        ]),
      }),
    }));
  });
});
