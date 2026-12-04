import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requirePermission: vi.fn(),
  requireOrg: vi.fn(),
  performCheckin: vi.fn(),
  checkRateLimit: vi.fn(),
  getIdempotencyResult: vi.fn(),
  saveIdempotencyResult: vi.fn(),
  can: vi.fn(),
}));

vi.mock("@/lib/rbac", () => ({ requirePermission: mocks.requirePermission }));
vi.mock("@/lib/tenant", () => ({ requireOrg: mocks.requireOrg }));
vi.mock("@/services/visitors/checkin.service", () => ({ performCheckin: mocks.performCheckin }));
vi.mock("@/lib/rate-limit", () => ({ checkRateLimit: mocks.checkRateLimit }));
vi.mock("@/lib/idempotency", () => ({
  getIdempotencyResult: mocks.getIdempotencyResult,
  saveIdempotencyResult: mocks.saveIdempotencyResult,
}));
vi.mock("@/lib/rbac-base", () => ({ can: mocks.can }));

import { POST } from "@/app/api/visitors/checkin/route";

function makeRequest(body: Record<string, unknown>) {
  return new Request("https://entrivo.local/api/visitors/checkin", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requirePermission.mockResolvedValue({
    user: { id: "staff-a", name: "Reception" },
  });
  mocks.requireOrg.mockReturnValue({ organizationId: "org-a" });
  mocks.checkRateLimit.mockReturnValue({ allowed: true });
  mocks.can.mockReturnValue(false);
  mocks.performCheckin.mockResolvedValue({
    success: true,
    checkIn: {
      id: "checkin-a",
      badgeNumber: "B-10",
      visitor: { name: "Visitor" },
    },
  });
});

describe("POST /api/visitors/checkin vehicle input", () => {
  it("preserves check-in without a vehicle and accepts a normalized vehicle input", async () => {
    const body = { invitationId: "invitation-a" };
    expect((await POST(makeRequest(body))).status).toBe(200);
    expect(mocks.performCheckin).toHaveBeenLastCalledWith(expect.objectContaining({
      organizationId: "org-a",
      invitationId: "invitation-a",
      vehicle: undefined,
    }));

    const response = await POST(makeRequest({
      invitationId: "invitation-b",
      vehicle: { plateNumber: " gj 03-ab 1234 ", type: "EV" },
    }));
    expect(response.status).toBe(200);
    expect(mocks.performCheckin).toHaveBeenLastCalledWith(expect.objectContaining({
      vehicle: {
        plateNumber: "GJ03AB1234",
        plateDisplay: "GJ 03-AB 1234",
        type: "EV",
        otherPlate: false,
        make: undefined,
        color: undefined,
      },
    }));
  });

  it("returns an active-vehicle conflict link as a 409 and never logs an error plate", async () => {
    mocks.performCheckin.mockResolvedValueOnce({
      success: false,
      status: 409,
      error: "This vehicle is already linked to an active visitor check-in.",
      conflict: {
        checkInId: "checkin-existing",
        visitorId: "visitor-existing",
        href: "/visitors/visitor-existing",
      },
    });
    const conflictResponse = await POST(makeRequest({
      invitationId: "invitation-a",
      vehicle: { plateNumber: "GJ03AB1234", type: "CAR" },
    }));
    expect(conflictResponse.status).toBe(409);
    expect(await conflictResponse.json()).toMatchObject({
      conflict: { href: "/visitors/visitor-existing" },
    });

    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    mocks.performCheckin.mockRejectedValueOnce(new Error("failure including GJ03AB1234"));
    await POST(makeRequest({
      invitationId: "invitation-a",
      vehicle: { plateNumber: "GJ03AB1234", type: "CAR" },
    }));
    expect(log).toHaveBeenCalledWith("Check-in request failed.");
    expect(JSON.stringify(log.mock.calls)).not.toContain("GJ03AB1234");
    log.mockRestore();
  });
});
