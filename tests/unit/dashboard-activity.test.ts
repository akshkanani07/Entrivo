import { beforeEach, describe, expect, it, vi } from "vitest";
import { PrismaClient } from "@prisma/client";
import { CurrentUser } from "@/types";

const mocks = vi.hoisted(() => ({
  prisma: {
    employee: { findFirst: vi.fn() },
    checkIn: { findMany: vi.fn() },
    checkOut: { findMany: vi.fn() },
    approval: { findMany: vi.fn() },
    badge: { findMany: vi.fn() },
  },
}));

vi.mock("@/lib/db", () => ({ prisma: mocks.prisma }));

import { getDashboardActivity, isValidActivityCursor } from "@/lib/dashboard/activity";

const eventTime = new Date("2026-11-26T10:00:00.000Z");
const eventTimeIso = eventTime.toISOString();

function createUser(role: CurrentUser["role"] = "ORG_ADMIN"): CurrentUser {
  return {
    id: `user-${role.toLowerCase()}`,
    email: `${role.toLowerCase()}@example.com`,
    name: `${role} User`,
    role,
    organizationId: "org-1",
  };
}

describe("dashboard activity feed", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.prisma.employee.findFirst.mockResolvedValue({ id: "employee-1" });
    mocks.prisma.checkIn.findMany.mockResolvedValue([
      {
        id: "ci-a",
        checkInTime: eventTime,
        badgeNumber: "B-1",
        visitor: { name: "Visitor One", company: "Acme" },
        hostEmployee: { user: { name: "Host One" } },
      },
    ]);
    mocks.prisma.checkOut.findMany.mockResolvedValue([
      {
        id: "co-b",
        checkOutTime: eventTime,
        durationMinutes: 45,
        checkIn: {
          id: "ci-b",
          visitor: { name: "Visitor Two" },
          hostEmployee: { user: { name: "Host Two" } },
        },
      },
      {
        id: "co-a",
        checkOutTime: eventTime,
        durationMinutes: 30,
        checkIn: {
          id: "ci-a",
          visitor: { name: "Visitor Three" },
          hostEmployee: { user: { name: "Host Three" } },
        },
      },
    ]);
    mocks.prisma.approval.findMany.mockResolvedValue([]);
    mocks.prisma.badge.findMany.mockResolvedValue([]);
  });

  it("uses a stable event cursor so equal timestamps do not disappear between pages", async () => {
    const firstPage = await getDashboardActivity({
      organizationId: "org-1",
      user: createUser(),
      limit: 1,
      db: mocks.prisma as unknown as PrismaClient,
    });

    expect(firstPage.items[0]?.id).toBe("checkout_co-b");
    expect(firstPage.hasMore).toBe(true);
    expect(firstPage.nextCursor).not.toBeNull();
    expect(isValidActivityCursor(firstPage.nextCursor ?? "")).toBe(true);

    await getDashboardActivity({
      organizationId: "org-1",
      user: createUser(),
      limit: 1,
      cursor: firstPage.nextCursor ?? undefined,
      db: mocks.prisma as unknown as PrismaClient,
    });

    const checkInWhere = mocks.prisma.checkIn.findMany.mock.calls[1]?.[0]?.where;
    const checkOutWhere = mocks.prisma.checkOut.findMany.mock.calls[1]?.[0]?.where;
    expect(checkInWhere?.checkInTime).toEqual({ lte: eventTime });
    expect(checkOutWhere?.OR).toEqual([
      { checkOutTime: { lt: eventTime } },
      { checkOutTime: eventTime, id: { lt: "co-b" } },
    ]);
  });

  it("rejects malformed or non-canonical cursors", () => {
    expect(isValidActivityCursor("not-a-cursor")).toBe(false);
    expect(
      isValidActivityCursor(
        Buffer.from(JSON.stringify({ createdAt: eventTimeIso, id: "checkin_ci-1" })).toString(
          "base64url"
        )
      )
    ).toBe(true);
    expect(
      isValidActivityCursor(
        Buffer.from(JSON.stringify({ createdAt: "not-a-date", id: "checkin_ci-1" })).toString(
          "base64url"
        )
      )
    ).toBe(false);
  });

  it("scopes employee activity to their organization and hosted visits", async () => {
    await getDashboardActivity({
      organizationId: "org-1",
      user: createUser("EMPLOYEE"),
      db: mocks.prisma as unknown as PrismaClient,
    });

    expect(mocks.prisma.employee.findFirst).toHaveBeenCalledWith({
      where: { userId: "user-employee", organizationId: "org-1" },
      select: { id: true },
    });
    expect(mocks.prisma.checkIn.findMany.mock.calls[0]?.[0]?.where).toMatchObject({
      visitor: { organizationId: "org-1", deletedAt: null },
      hostEmployee: { organizationId: "org-1" },
      hostEmployeeId: "employee-1",
    });
    expect(mocks.prisma.approval.findMany.mock.calls[0]?.[0]?.where?.invitation).toMatchObject({
      organizationId: "org-1",
      hostEmployeeId: "employee-1",
    });
  });
});
