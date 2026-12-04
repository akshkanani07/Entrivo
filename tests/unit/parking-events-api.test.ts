import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  prisma: {
    $transaction: vi.fn(),
  },
  requirePermission: vi.fn(),
  requireOrg: vi.fn(),
  checkRateLimit: vi.fn(),
  audit: vi.fn(),
  getParkingAssignmentTransition: vi.fn(),
  findBlacklistedVehicle: vi.fn(),
  getOrgPolicy: vi.fn(),
  notify: vi.fn(),
  findActiveVisitByPlate: vi.fn(),
}));

vi.mock("@/lib/db", () => ({ prisma: mocks.prisma }));
vi.mock("@/lib/rbac", () => ({ requirePermission: mocks.requirePermission }));
vi.mock("@/lib/tenant", () => ({ requireOrg: mocks.requireOrg }));
vi.mock("@/lib/rate-limit", () => ({ checkRateLimit: mocks.checkRateLimit }));
vi.mock("@/services/audit/audit.service", () => ({ audit: mocks.audit }));
vi.mock("@/lib/parking", () => ({ getParkingAssignmentTransition: mocks.getParkingAssignmentTransition }));
vi.mock("@/services/parking/parking.service", () => ({ findBlacklistedVehicle: mocks.findBlacklistedVehicle }));
vi.mock("@/lib/settings-registry", () => ({ getOrgPolicy: mocks.getOrgPolicy }));
vi.mock("@/services/notifications/dispatcher", () => ({ notify: mocks.notify }));
vi.mock("@/services/notifications/events", () => ({ NotificationEvent: { SECURITY_ALERT: "SECURITY_ALERT" } }));
vi.mock("@/services/parking/active-vehicle-visit.service", () => ({
  findActiveVisitByPlate: mocks.findActiveVisitByPlate,
}));

import { POST } from "@/app/api/parking/events/route";

function makeRequest() {
  return new Request("https://entrivo.local/api/parking/events", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ type: "ENTRY", plateNumber: "GJ03AB1234" }),
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requirePermission.mockResolvedValue({
    user: { id: "staff-a", name: "Guard" },
  });
  mocks.requireOrg.mockReturnValue({ organizationId: "org-a" });
  mocks.checkRateLimit.mockReturnValue({ allowed: true });
  mocks.findActiveVisitByPlate.mockResolvedValue({
    id: "checkin-a",
    visitorId: "visitor-a",
    visitor: { name: "Inside visitor" },
    badgeNumber: "B-10",
  });
  mocks.findBlacklistedVehicle.mockResolvedValue(null);
  mocks.getParkingAssignmentTransition.mockReturnValue("OCCUPIED");
  mocks.prisma.$transaction.mockImplementation(async (callback: (tx: object) => Promise<unknown>) =>
    callback({
      parkingAssignment: {
        findFirst: vi.fn().mockResolvedValue(null),
      },
    })
  );
});

describe("POST /api/parking/events active visit link", () => {
  it("returns a tenant-scoped Inside visit link for the gate plate", async () => {
    const response = await POST(makeRequest());
    const payload = await response.json();

    expect(response.status).toBe(404);
    expect(payload.insideVisit).toEqual({
      checkInId: "checkin-a",
      visitorId: "visitor-a",
      visitorName: "Inside visitor",
      badgeNumber: "B-10",
      href: "/visitors/visitor-a",
    });
    expect(mocks.findActiveVisitByPlate).toHaveBeenCalledWith(
      expect.anything(),
      "org-a",
      "GJ03AB1234"
    );
  });
});
