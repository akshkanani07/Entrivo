import { describe, expect, it } from "vitest";
import { departmentMutationSchema, organizationProfileSchema } from "@/lib/organization-schemas";
import { checkRateLimit } from "@/lib/rate-limit";
import { can } from "@/lib/rbac-base";

describe("R8-A organization schemas", () => {
  it("validates profile working-hours start before end", () => {
    expect(organizationProfileSchema.safeParse({
      name: "Entrivo",
      timezone: "Asia/Kolkata",
      address: "Ahmedabad",
      contactEmail: "admin@entrivo.example",
      workingHours: "08:30 - 19:30",
    }).success).toBe(true);

    expect(organizationProfileSchema.safeParse({
      name: "Entrivo",
      timezone: "Asia/Kolkata",
      workingHours: "19:30 - 08:30",
    }).success).toBe(false);
  });

  it("requires department name and code", () => {
    expect(departmentMutationSchema.safeParse({ name: "Finance", code: "FIN" }).success).toBe(true);
    expect(departmentMutationSchema.safeParse({ name: "  ", code: "" }).success).toBe(false);
  });

  it("keeps org-manage permission role boundaries", () => {
    expect(can({ role: "ORG_ADMIN" }, "org.manage")).toBe(true);
    expect(can({ role: "SUPER_ADMIN" }, "org.manage")).toBe(true);
    expect(can({ role: "RECEPTIONIST" }, "org.manage")).toBe(false);
    expect(can({ role: "SECURITY_GUARD" }, "org.manage")).toBe(false);
    expect(can({ role: "EMPLOYEE" }, "org.manage")).toBe(false);
  });

  it("enforces an organization mutation rate limit", () => {
    const key = `r8a-test-${Date.now()}`;
    for (let index = 0; index < 30; index += 1) {
      expect(checkRateLimit(key, { maxRequests: 30, windowMs: 60_000 }).allowed).toBe(true);
    }
    expect(checkRateLimit(key, { maxRequests: 30, windowMs: 60_000 }).allowed).toBe(false);
  });
});
