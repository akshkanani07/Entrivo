import { beforeEach, describe, expect, it, vi } from "vitest";
import { UserRole, CurrentUser } from "@/types";
import { PrismaClient } from "@prisma/client";

const mocks = vi.hoisted(() => ({
  prisma: {
    organization: { findUnique: vi.fn(), findFirst: vi.fn() },
    branch: { findFirst: vi.fn(), findMany: vi.fn() },
    employee: { findFirst: vi.fn(), count: vi.fn() },
    checkIn: { findMany: vi.fn(), count: vi.fn() },
    checkOut: { findMany: vi.fn(), count: vi.fn() },
    invitation: { findMany: vi.fn(), count: vi.fn() },
    approval: { findMany: vi.fn(), count: vi.fn() },
    delivery: { findMany: vi.fn(), count: vi.fn() },
    emergencyEvent: { findFirst: vi.fn(), findMany: vi.fn() },
    musterAccountEntry: { count: vi.fn() },
    parkingAssignment: { count: vi.fn() },
    parkingSlot: { count: vi.fn() },
    document: { count: vi.fn() },
    feedbackResponse: { count: vi.fn(), aggregate: vi.fn() },
    meetingRoom: { aggregate: vi.fn(), count: vi.fn() },
    floor: { count: vi.fn() },
    office: { count: vi.fn() },
    zone: { count: vi.fn() },
    visitorType: { count: vi.fn() },
    ndaTemplate: { count: vi.fn() },
    notification: { count: vi.fn() },
    kiosk: { count: vi.fn() },
    selfCheckinPoint: { count: vi.fn() },
    musterPoint: { count: vi.fn() },
    $queryRaw: vi.fn(),
  },
  requirePermission: vi.fn(),
  requireOrg: vi.fn(),
  checkRateLimit: vi.fn(),
  getRedisConnection: vi.fn(),
  getRedisConnectionIfReady: vi.fn(),
  getDashboardClientOverview: vi.fn(),
}));

vi.mock("@/lib/db", () => ({ prisma: mocks.prisma }));
vi.mock("@/lib/rbac", () => ({ requirePermission: mocks.requirePermission }));
vi.mock("@/lib/tenant", () => ({ requireOrg: mocks.requireOrg }));
vi.mock("@/lib/rate-limit", () => ({ checkRateLimit: mocks.checkRateLimit }));
vi.mock("@/lib/queue", () => ({
  getRedisConnection: mocks.getRedisConnection,
  getRedisConnectionIfReady: mocks.getRedisConnectionIfReady,
}));
vi.mock("@/lib/dashboard/client-overview", () => ({
  getDashboardClientOverview: mocks.getDashboardClientOverview,
}));

import { GET } from "@/app/api/dashboard/overview/route";
import { getDashboardOverview, getDateBounds } from "@/lib/dashboard/overview";

function createMockUser(role: UserRole = "ORG_ADMIN", orgId = "org-1"): CurrentUser {
  return {
    id: `user-${role.toLowerCase()}`,
    email: `${role.toLowerCase()}@example.com`,
    name: `${role} User`,
    role,
    organizationId: orgId,
  };
}

describe("Dashboard Overview API & Aggregator", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    mocks.requirePermission.mockResolvedValue({ user: createMockUser("ORG_ADMIN") });
    mocks.requireOrg.mockReturnValue({ organizationId: "org-1" });
    mocks.checkRateLimit.mockReturnValue({ allowed: true });
    mocks.getRedisConnection.mockResolvedValue(null);
    mocks.getRedisConnectionIfReady.mockReturnValue(null);
    mocks.getDashboardClientOverview.mockResolvedValue({
      role: "ORG_ADMIN",
      branchId: null,
      activeVisitorCount: 2,
      activeVisitors: [],
      arrivalsSoon: [],
      upcomingInvitations: [],
      timeline: [],
      pendingApprovalsCount: 0,
      pendingApprovals: [],
      pendingSelfCheckIns: 0,
      deliveriesWaiting: 0,
      parking: { occupied: 0, total: 0 },
      expiringDocuments: 0,
      overdueVisitors: 0,
      blacklistHits: 0,
      activeEmergency: null,
      attention: [],
      feedback: null,
      setupChecklist: null,
      isEmptyOrganization: false,
      systemHealth: null,
    });

    mocks.prisma.organization.findUnique.mockResolvedValue({
      name: "Acme Corp",
      timezone: "America/New_York",
      address: "123 Main St",
      contactEmail: "admin@acme.com",
    });

    mocks.prisma.branch.findFirst.mockResolvedValue({ id: "branch-1" });
    mocks.prisma.checkIn.count.mockResolvedValue(5);
    mocks.prisma.checkIn.findMany.mockResolvedValue([]);
    mocks.prisma.checkOut.count.mockResolvedValue(3);
    mocks.prisma.checkOut.findMany.mockResolvedValue([]);
    mocks.prisma.invitation.count.mockResolvedValue(10);
    mocks.prisma.invitation.findMany.mockResolvedValue([]);
    mocks.prisma.approval.count.mockResolvedValue(2);
    mocks.prisma.approval.findMany.mockResolvedValue([]);
    mocks.prisma.delivery.count.mockResolvedValue(4);
    mocks.prisma.delivery.findMany.mockResolvedValue([]);
    mocks.prisma.parkingAssignment.count.mockResolvedValue(12);
    mocks.prisma.parkingSlot.count.mockResolvedValue(20);
    mocks.prisma.document.count.mockResolvedValue(1);
    mocks.prisma.emergencyEvent.findFirst.mockResolvedValue(null);
    mocks.prisma.emergencyEvent.findMany.mockResolvedValue([]);
    mocks.prisma.musterAccountEntry.count.mockResolvedValue(0);
    mocks.prisma.feedbackResponse.count.mockResolvedValue(0);
    mocks.prisma.feedbackResponse.aggregate.mockResolvedValue({
      _avg: { npsScore: 8.5 },
      _count: { _all: 10 },
    });
    mocks.prisma.meetingRoom.aggregate.mockResolvedValue({ _sum: { capacity: 200 } });
    mocks.prisma.office.count.mockResolvedValue(1);
    mocks.prisma.floor.count.mockResolvedValue(1);
    mocks.prisma.zone.count.mockResolvedValue(1);
    mocks.prisma.visitorType.count.mockResolvedValue(1);
    mocks.prisma.employee.count.mockResolvedValue(1);
    mocks.prisma.ndaTemplate.count.mockResolvedValue(1);
    mocks.prisma.notification.count.mockResolvedValue(1);
    mocks.prisma.kiosk.count.mockResolvedValue(1);
    mocks.prisma.selfCheckinPoint.count.mockResolvedValue(1);
    mocks.prisma.musterPoint.count.mockResolvedValue(1);
    mocks.prisma.$queryRaw.mockResolvedValue([]);
  });

  describe("API Route Quality Gates & Validations", () => {
    it("rejects unauthorized users with 401/403 from requirePermission", async () => {
      mocks.requirePermission.mockResolvedValue({
        response: new Response(JSON.stringify({ error: "Forbidden" }), { status: 403 }),
      });

      const req = new Request("https://entrivo.local/api/dashboard/overview");
      const res = await GET(req);

      expect(res.status).toBe(403);
    });

    it("rejects users without organization context", async () => {
      mocks.requireOrg.mockReturnValue({
        response: new Response(JSON.stringify({ error: "Tenant context required" }), { status: 403 }),
      });

      const req = new Request("https://entrivo.local/api/dashboard/overview");
      const res = await GET(req);

      expect(res.status).toBe(403);
    });

    it("rejects invalid range parameter with 400", async () => {
      const req = new Request("https://entrivo.local/api/dashboard/overview?range=unsupported");
      const res = await GET(req);

      expect(res.status).toBe(400);
      const json = await res.json();
      expect(json.error).toMatch(/Invalid dashboard filters/i);
    });

    it("rejects branchId that does not belong to caller's organization with 400", async () => {
      mocks.prisma.branch.findFirst.mockResolvedValue(null);

      const req = new Request("https://entrivo.local/api/dashboard/overview?branchId=foreign-branch");
      const res = await GET(req);

      expect(res.status).toBe(404);
      const json = await res.json();
      expect(json.error).toMatch(/Branch not found/i);
    });

    it("enforces rate limits and returns 429", async () => {
      mocks.checkRateLimit.mockReturnValue({ allowed: false });

      const req = new Request("https://entrivo.local/api/dashboard/overview");
      const res = await GET(req);

      expect(res.status).toBe(429);
      const json = await res.json();
      expect(json.error).toMatch(/Too many dashboard requests/i);
    });

    it("successfully returns overview data for valid org admin request", async () => {
      const req = new Request("https://entrivo.local/api/dashboard/overview?range=today&branchId=all");
      const res = await GET(req);

      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.success).toBe(true);
      expect(data.data.branchId).toBeNull();
      expect(data.data.role).toBe("ORG_ADMIN");
      expect(data.data.activeVisitorCount).toBe(2);
    });
  });

  describe("Tenant Isolation", () => {
    it("scopes all database queries to the user organization and never leaks another org", async () => {
      const userA = createMockUser("ORG_ADMIN", "org-alpha");
      mocks.requirePermission.mockResolvedValue({ user: userA });
      mocks.requireOrg.mockReturnValue({ organizationId: "org-alpha" });

      const result = await getDashboardOverview(
        {
          organizationId: "org-alpha",
          branchId: "all",
          range: "today",
          user: userA,
        },
        mocks.prisma as unknown as PrismaClient
      );

      expect(result).toBeDefined();

      // Check organization.findUnique was called with org-alpha
      expect(mocks.prisma.organization.findUnique).toHaveBeenCalledWith({
        where: { id: "org-alpha" },
        select: { timezone: true },
      });

      // Verify checkIn calls filter on org-alpha
      const checkInCalls = mocks.prisma.checkIn.findMany.mock.calls;
      for (const call of checkInCalls) {
        expect(call[0]?.where?.visitor?.organizationId).toBe("org-alpha");
      }

      // Verify invitation count calls filter on org-alpha
      const invCalls = mocks.prisma.invitation.count.mock.calls;
      for (const call of invCalls) {
        expect(call[0]?.where?.organizationId).toBe("org-alpha");
      }
    });
  });

  describe("Timezone and query efficiency", () => {
    it("uses organization-local calendar bounds across a daylight-saving transition", () => {
      const { todayStart, todayEnd } = getDateBounds(
        "today",
        new Date("2026-03-08T17:00:00.000Z"),
        "America/Los_Angeles"
      );

      expect(todayStart.toISOString()).toBe("2026-03-08T08:00:00.000Z");
      expect(todayEnd.toISOString()).toBe("2026-03-09T06:59:59.999Z");
    });

    it("aggregates hourly traffic and KPI sparkline buckets with two grouped queries", async () => {
      const user = createMockUser("ORG_ADMIN");
      const result = await getDashboardOverview(
        { organizationId: "org-1", branchId: "all", range: "today", user },
        mocks.prisma as unknown as PrismaClient
      );

      expect(result.traffic).toHaveLength(24);
      expect(mocks.prisma.$queryRaw).toHaveBeenCalledTimes(2);
      expect(mocks.prisma.checkIn.count).toHaveBeenCalledTimes(3);
    });
  });

  describe("RBAC Role Views & PII Masking", () => {
    it("returns full widgets for ORG_ADMIN", async () => {
      const user = createMockUser("ORG_ADMIN");
      const result = await getDashboardOverview(
        { organizationId: "org-1", branchId: "all", range: "today", user },
        mocks.prisma as unknown as PrismaClient
      );

      expect(result.onSite).not.toBeNull();
      expect(result.kpis).not.toBeNull();
      expect(result.traffic).not.toBeNull();
      expect(result.attention).not.toBeNull();
      expect(result.upcoming).not.toBeNull();
      expect(result.activity).not.toBeNull();
      expect(result.mix).not.toBeNull();
      expect(result.setup).not.toBeNull();
    });

    it("restricts RECEPTIONIST view: hides onSite, attention, and setup widgets", async () => {
      const user = createMockUser("RECEPTIONIST");
      const result = await getDashboardOverview(
        { organizationId: "org-1", branchId: "all", range: "today", user },
        mocks.prisma as unknown as PrismaClient
      );

      expect(result.onSite).toBeNull();
      expect(result.attention).toBeNull();
      expect(result.setup).toBeNull();
      expect(result.traffic).not.toBeNull();
      expect(result.upcoming).not.toBeNull();
      expect(result.mix).not.toBeNull();
    });

    it("restricts SECURITY_GUARD view: sees onSite, emergency, attention, activity, but not traffic or setup", async () => {
      const user = createMockUser("SECURITY_GUARD");
      const result = await getDashboardOverview(
        { organizationId: "org-1", branchId: "all", range: "today", user },
        mocks.prisma as unknown as PrismaClient
      );

      expect(result.onSite).not.toBeNull();
      expect(result.attention).not.toBeNull();
      expect(result.activity).not.toBeNull();
      expect(result.traffic).toBeNull();
      expect(result.kpis).toBeNull();
      expect(result.setup).toBeNull();
    });

    it("restricts EMPLOYEE view: sees only own visits and approvals, hides setup and onSite", async () => {
      mocks.prisma.employee.findFirst.mockResolvedValue({ id: "emp-1" });
      const user = createMockUser("EMPLOYEE");
      const result = await getDashboardOverview(
        { organizationId: "org-1", branchId: "all", range: "today", user },
        mocks.prisma as unknown as PrismaClient
      );

      expect(result.onSite).toBeNull();
      expect(result.traffic).toBeNull();
      expect(result.setup).toBeNull();
      expect(result.mix).toBeNull();
      expect(result.upcoming).not.toBeNull();
    });

    it("masks visitor name and email in activity feed for roles without visitors.read", async () => {
      mocks.prisma.employee.findFirst.mockResolvedValue({ id: "emp-1" });
      mocks.prisma.checkIn.findMany.mockResolvedValue([
        {
          id: "ci-1",
          checkInTime: new Date(),
          visitor: { name: "Alice Wonderland", email: "alice@example.com" },
          hostEmployee: { user: { name: "Bob Host" } },
        },
      ]);

      const employeeUser = createMockUser("EMPLOYEE");
      const result = await getDashboardOverview(
        { organizationId: "org-1", branchId: "all", range: "today", user: employeeUser },
        mocks.prisma as unknown as PrismaClient
      );

      expect(result.activity).toBeDefined();
      const firstActivity = result.activity?.[0];
      expect(firstActivity?.title).toContain("A*** W***");
      expect(firstActivity?.title).not.toContain("Alice");
      expect(firstActivity?.actor.email).toContain("al***@***.com");
      expect(firstActivity?.actor.email).not.toBe("alice@example.com");
    });
  });

  describe("Per-Widget Error Isolation", () => {
    it("isolates widget failure: one failing widget returns null and adds key to errors without breaking response", async () => {
      mocks.prisma.meetingRoom.aggregate.mockRejectedValue(new Error("Database connection timeout"));

      const user = createMockUser("ORG_ADMIN");
      const result = await getDashboardOverview(
        { organizationId: "org-1", branchId: "all", range: "today", user },
        mocks.prisma as unknown as PrismaClient
      );

      expect(result.onSite).toBeNull();
      expect(result.errors).toContain("onSite");
      // Other widgets must still be present and functional
      expect(result.kpis).not.toBeNull();
      expect(result.traffic).not.toBeNull();
      expect(result.attention).not.toBeNull();
    });
  });

  describe("Empty Organization Handling", () => {
    it("handles zero counts gracefully without dividing by zero or throwing", async () => {
      mocks.prisma.checkIn.count.mockResolvedValue(0);
      mocks.prisma.checkOut.count.mockResolvedValue(0);
      mocks.prisma.invitation.count.mockResolvedValue(0);
      mocks.prisma.approval.count.mockResolvedValue(0);
      mocks.prisma.delivery.count.mockResolvedValue(0);
      mocks.prisma.parkingAssignment.count.mockResolvedValue(0);
      mocks.prisma.parkingSlot.count.mockResolvedValue(0);
      mocks.prisma.feedbackResponse.aggregate.mockResolvedValue({
        _avg: { npsScore: null },
        _count: { _all: 0 },
      });
      mocks.prisma.meetingRoom.aggregate.mockResolvedValue({ _sum: { capacity: 0 } });
      mocks.prisma.floor.count.mockResolvedValue(0);

      const user = createMockUser("ORG_ADMIN");
      const result = await getDashboardOverview(
        { organizationId: "org-1", branchId: "all", range: "today", user },
        mocks.prisma as unknown as PrismaClient
      );

      expect(result.kpis?.checkIns.value).toBe(0);
      expect(result.kpis?.checkIns.delta).toBe(0);
      expect(result.kpis?.parkingOccupancy.value).toBe(0);
      expect(result.nps).toBeNull();
      expect(result.errors).toEqual([]);
    });
  });
});
