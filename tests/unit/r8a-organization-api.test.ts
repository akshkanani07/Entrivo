import { beforeEach, describe, expect, it, vi } from "vitest";
import { CurrentUser } from "@/types";

const mocks = vi.hoisted(() => ({
  prisma: {
    organization: { findUnique: vi.fn(), update: vi.fn() },
    setting: { findMany: vi.fn(), upsert: vi.fn() },
  },
  requireUser: vi.fn(),
  requirePermission: vi.fn(),
  requireOrg: vi.fn(),
  can: vi.fn(),
  checkRateLimit: vi.fn(),
  audit: vi.fn(),
}));

vi.mock("@/lib/db", () => ({ prisma: mocks.prisma }));
vi.mock("@/lib/rbac", () => ({
  requireUser: mocks.requireUser,
  requirePermission: mocks.requirePermission,
  can: mocks.can,
}));
vi.mock("@/lib/tenant", () => ({ requireOrg: mocks.requireOrg }));
vi.mock("@/lib/rate-limit", () => ({ checkRateLimit: mocks.checkRateLimit }));
vi.mock("@/services/audit/audit.service", () => ({ audit: mocks.audit }));
vi.mock("@/lib/settings-registry", () => ({ invalidateOrgPolicyCache: vi.fn() }));

import { GET, PUT } from "@/app/api/organization/route";

function createUser(): CurrentUser {
  return {
    id: "admin-a",
    email: "admin-a@example.com",
    name: "Admin A",
    role: "ORG_ADMIN",
    organizationId: "org-a",
  };
}

describe("R8-A organization API tenant isolation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requirePermission.mockResolvedValue({ user: createUser() });
    mocks.requireUser.mockResolvedValue({ user: createUser() });
    mocks.requireOrg.mockReturnValue({ organizationId: "org-a" });
    mocks.can.mockReturnValue(true);
    mocks.checkRateLimit.mockReturnValue({ allowed: true });
    mocks.prisma.organization.findUnique.mockResolvedValue({ id: "org-a", name: "Org A" });
    mocks.prisma.organization.update.mockResolvedValue({ id: "org-a", name: "Updated Org A" });
    mocks.prisma.setting.findMany.mockResolvedValue([]);
    mocks.audit.mockResolvedValue(undefined);
  });

  it("reads only the organizationId derived from the session", async () => {
    const response = await GET();
    expect(response.status).toBe(200);
    expect(mocks.prisma.organization.findUnique).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: "org-a" },
    }));
  });

  it("updates only the organizationId derived from the session", async () => {
    const response = await PUT(new Request("https://entrivo.example/api/organization", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: "Updated Org A", address: "Ahmedabad", organizationId: "org-b" }),
    }));
    expect(response.status).toBe(200);
    expect(mocks.prisma.organization.update).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: "org-a" },
    }));
  });

  it("blocks missing org-manage permission", async () => {
    mocks.can.mockReturnValue(false);
    const response = await PUT(new Request("https://entrivo.example/api/organization", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: "Cross tenant" }),
    }));
    expect(response.status).toBe(403);
  });
});
