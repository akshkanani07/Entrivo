import { beforeEach, describe, expect, it, vi } from "vitest";
import { CurrentUser } from "@/types";

const mocks = vi.hoisted(() => ({
  prisma: {
    branch: { findFirst: vi.fn() },
    auditLog: { create: vi.fn() },
  },
  requirePermission: vi.fn(),
  requireOrg: vi.fn(),
  checkRateLimit: vi.fn(),
  getDashboardStats: vi.fn(),
  getDashboardActivity: vi.fn(),
}));

vi.mock("@/lib/db", () => ({ prisma: mocks.prisma }));
vi.mock("@/lib/rbac", () => ({ requirePermission: mocks.requirePermission }));
vi.mock("@/lib/tenant", () => ({ requireOrg: mocks.requireOrg }));
vi.mock("@/lib/rate-limit", () => ({ checkRateLimit: mocks.checkRateLimit }));
vi.mock("@/lib/dashboard/stats", () => ({ getDashboardStats: mocks.getDashboardStats }));
vi.mock("@/lib/dashboard/activity", () => ({
  getDashboardActivity: mocks.getDashboardActivity,
  isValidActivityCursor: (cursor: string) => cursor === "valid-cursor",
}));

import { GET as getStats } from "@/app/api/dashboard/stats/route";
import { GET as getActivity } from "@/app/api/dashboard/activity/route";

function createUser(): CurrentUser {
  return {
    id: "user-1",
    email: "admin@example.com",
    name: "Admin",
    role: "ORG_ADMIN",
    organizationId: "org-1",
  };
}

describe("dashboard API routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requirePermission.mockResolvedValue({ user: createUser() });
    mocks.requireOrg.mockReturnValue({ organizationId: "org-1" });
    mocks.checkRateLimit.mockReturnValue({ allowed: true });
    mocks.prisma.branch.findFirst.mockResolvedValue({ id: "branch-1" });
    mocks.prisma.auditLog.create.mockResolvedValue({});
    mocks.getDashboardStats.mockResolvedValue({ cards: {}, charts: {}, insights: {}, meta: {} });
    mocks.getDashboardActivity.mockResolvedValue({ items: [], nextCursor: null, hasMore: false });
  });

  it("applies permission checks before serving activity", async () => {
    mocks.requirePermission.mockResolvedValue({
      response: new Response(JSON.stringify({ success: false }), { status: 403 }),
    });

    const response = await getActivity(new Request("https://entrivo.example/api/dashboard/activity"));

    expect(response.status).toBe(403);
    expect(mocks.getDashboardActivity).not.toHaveBeenCalled();
  });

  it("rejects invalid stats ranges and dates before querying the data layer", async () => {
    const invalidRange = await getStats(
      new Request("https://entrivo.example/api/dashboard/stats?range=unknown")
    );
    const invalidDateUsage = await getStats(
      new Request("https://entrivo.example/api/dashboard/stats?range=7d&startDate=2026-11-01")
    );

    expect(invalidRange.status).toBe(400);
    expect(invalidDateUsage.status).toBe(400);
    expect(mocks.getDashboardStats).not.toHaveBeenCalled();
  });

  it("validates branch ownership using the authenticated tenant", async () => {
    mocks.prisma.branch.findFirst.mockResolvedValue(null);

    const response = await getStats(
      new Request("https://entrivo.example/api/dashboard/stats?branchId=foreign-branch")
    );

    expect(response.status).toBe(404);
    expect(mocks.prisma.branch.findFirst).toHaveBeenCalledWith({
      where: { id: "foreign-branch", organizationId: "org-1", deletedAt: null },
      select: { id: true },
    });
    expect(mocks.getDashboardStats).not.toHaveBeenCalled();
  });

  it("requires a valid activity cursor and audits a successful activity request", async () => {
    const invalidResponse = await getActivity(
      new Request("https://entrivo.example/api/dashboard/activity?cursor=invalid")
    );
    expect(invalidResponse.status).toBe(400);
    expect(mocks.getDashboardActivity).not.toHaveBeenCalled();

    const response = await getActivity(
      new Request("https://entrivo.example/api/dashboard/activity?cursor=valid-cursor&limit=10")
    );

    expect(response.status).toBe(200);
    expect(mocks.getDashboardActivity).toHaveBeenCalledWith({
      organizationId: "org-1",
      user: createUser(),
      branchId: undefined,
      cursor: "valid-cursor",
      limit: 10,
    });
    expect(mocks.prisma.auditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        organizationId: "org-1",
        userId: "user-1",
        action: "DASHBOARD_ACTIVITY_VIEWED",
        entity: "DASHBOARD",
      }),
    });
  });
});
