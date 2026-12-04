import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  prisma: {
    checkIn: { findMany: vi.fn() },
    invitation: { findMany: vi.fn() },
    visitor: { findFirst: vi.fn(), update: vi.fn() },
    vehicle: { findMany: vi.fn(), findFirst: vi.fn(), create: vi.fn() },
    auditLog: { create: vi.fn() },
    $queryRaw: vi.fn(),
    $transaction: vi.fn(),
  },
  requirePermission: vi.fn(),
  requireOrg: vi.fn(),
  checkRateLimit: vi.fn(),
  audit: vi.fn(),
  findActiveVisitByPlate: vi.fn(),
}));

vi.mock("@/lib/db", () => ({ prisma: mocks.prisma }));
vi.mock("@/lib/rbac", () => ({ requirePermission: mocks.requirePermission }));
vi.mock("@/lib/tenant", () => ({ requireOrg: mocks.requireOrg }));
vi.mock("@/lib/rate-limit", () => ({ checkRateLimit: mocks.checkRateLimit }));
vi.mock("@/services/audit/audit.service", () => ({ audit: mocks.audit }));
vi.mock("@/services/parking/active-vehicle-visit.service", () => ({
  findActiveVisitByPlate: mocks.findActiveVisitByPlate,
}));

import { GET, POST } from "@/app/api/parking/vehicles/route";

describe("GET /api/parking/vehicles visit options", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requirePermission.mockResolvedValue({ user: { id: "user-a" } });
    mocks.requireOrg.mockReturnValue({ organizationId: "org-a" });
    mocks.prisma.vehicle.findMany.mockResolvedValue([]);
    mocks.prisma.checkIn.findMany.mockResolvedValue([]);
    mocks.prisma.invitation.findMany.mockResolvedValue([]);
    mocks.checkRateLimit.mockReturnValue({ allowed: true });
    mocks.audit.mockResolvedValue(undefined);
  });

  it("returns tenant-scoped vehicles with active, unassigned visits independent of reservation start time", async () => {
    const visit = {
      id: "checkin-aksh",
      invitationId: null,
      status: "CHECKED_IN",
      checkInTime: "2026-12-03T07:40:00.000Z",
      expectedCheckout: null,
      badgeNumber: "KAN-7829",
      hostEmployee: { user: { name: "Host" } },
    };
    mocks.prisma.vehicle.findMany.mockResolvedValue([{
      id: "vehicle-a",
      visitor: { id: "visitor-a", name: "Aksh-like visitor", checkIns: [visit] },
    }]);
    const response = await GET(new Request("https://entrivo.local/api/parking/vehicles?from=2026-12-03T14:00:00.000Z"));
    const query = mocks.prisma.vehicle.findMany.mock.calls[0][0];
    const visitor = query.select.visitor;
    const activeVisitFilter = visitor.select.checkIns.where;
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(new Date(visit.checkInTime).getTime()).toBeLessThan(new Date("2026-12-03T14:00:00.000Z").getTime());
    expect(payload.data[0].visitor.checkIns[0].id).toBe("checkin-aksh");
    expect(query.where.organizationId).toBe("org-a");
    expect(query.where.AND[0].OR).toContainEqual({ visitor: { is: { organizationId: "org-a" } } });
    expect(activeVisitFilter.status).toEqual({ in: ["CHECKED_IN", "OVERSTAYED"] });
    expect(activeVisitFilter.checkOut).toEqual({ is: null });
    expect(activeVisitFilter.parkingAssignments.none).toEqual({
      organizationId: "org-a",
      status: { in: ["RESERVED", "OCCUPIED", "OVERSTAY"] },
    });
    expect(activeVisitFilter).not.toHaveProperty("checkInTime");
  });

  it("keeps invitation eligibility tenant-scoped and uses a day boundary for upcoming visits", async () => {
    await GET(new Request("https://entrivo.local/api/parking/vehicles"));
    const query = mocks.prisma.vehicle.findMany.mock.calls[0][0];
    const visitor = query.select.visitor;
    const invitationWhere = visitor.select.invitations.where;
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    expect(invitationWhere.organizationId).toBe("org-a");
    expect(invitationWhere.scheduledDate.gte).toEqual(today);
    expect(invitationWhere.status).toEqual({ in: ["PENDING", "APPROVED"] });
    expect(invitationWhere.parkingAssignments.none.organizationId).toBe("org-a");
  });

  it("returns an Inside visit and its saved vehicle even when From is later than arrival", async () => {
    mocks.prisma.checkIn.findMany.mockResolvedValue([{
      id: "checkin-aksh",
      invitationId: "invitation-a",
      status: "CHECKED_IN",
      checkInTime: new Date("2026-12-03T07:40:00.000Z"),
      badgeNumber: "KAN-7829",
      visitor: {
        id: "visitor-a",
        name: "Aksh-like visitor",
        company: "Example Co",
        vehicles: [{ id: "vehicle-a", plateDisplay: "GJ 03-AB 1234", type: "CAR" }],
      },
      vehicle: null,
      hostEmployee: { user: { name: "Host" } },
      parkingAssignments: [],
    }]);

    const response = await GET(new Request(
      "https://entrivo.local/api/parking/vehicles?view=visits&from=2026-12-03T14:00:00.000Z"
    ));
    const payload = await response.json();
    const query = mocks.prisma.checkIn.findMany.mock.calls[0][0];
    const visit = payload.data.inside[0];

    expect(response.status).toBe(200);
    expect(visit).toMatchObject({
      checkInId: "checkin-aksh",
      visitorId: "visitor-a",
      badgeNumber: "KAN-7829",
      status: "CHECKED_IN",
      vehicle: { id: "vehicle-a", type: "CAR" },
    });
    expect(new Date(visit.arrivalTime).getTime()).toBeLessThan(new Date("2026-12-03T14:00:00.000Z").getTime());
    expect(query.where.visitor).toEqual({ organizationId: "org-a" });
    expect(query.where.status).toEqual({ in: ["CHECKED_IN", "OVERSTAYED"] });
    expect(query.where).not.toHaveProperty("checkInTime");
    expect(mocks.prisma.invitation.findMany.mock.calls[0][0].where.organizationId).toBe("org-a");
  });

  it("rejects unauthorized and missing-tenant requests before querying vehicles", async () => {
    mocks.requirePermission.mockResolvedValue({ response: new Response(null, { status: 403 }) });
    expect((await GET(new Request("https://entrivo.local/api/parking/vehicles"))).status).toBe(403);
    expect(mocks.prisma.vehicle.findMany).not.toHaveBeenCalled();

    mocks.requirePermission.mockResolvedValue({ user: { id: "user-a" } });
    mocks.requireOrg.mockReturnValue({ response: new Response(null, { status: 403 }) });
    expect((await GET(new Request("https://entrivo.local/api/parking/vehicles"))).status).toBe(403);
    expect(mocks.prisma.vehicle.findMany).not.toHaveBeenCalled();
  });
});
