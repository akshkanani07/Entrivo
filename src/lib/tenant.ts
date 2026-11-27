import "server-only";
import { NextResponse } from "next/server";
import { CurrentUser } from "@/types";
import { debugTiming } from "./debug-timing";

export type TenantResult =
  | { organizationId: string; response?: never }
  | { organizationId?: never; response: NextResponse };

/**
 * Ensures that the current user has a valid organization context.
 * Super admins without an organization return a 403 or explicit error when accessing tenant-scoped routes.
 * Tenant routes must NEVER fall back to querying all organizations.
 */
export function requireOrg(user: CurrentUser | null | undefined): TenantResult {
  const startedAt = performance.now();
  if (!user) {
    debugTiming("tenant.requireOrg", performance.now() - startedAt);
    return {
      response: NextResponse.json(
        { success: false, error: "Authentication required" },
        { status: 401 }
      ),
    };
  }

  if (!user.organizationId) {
    debugTiming("tenant.requireOrg", performance.now() - startedAt);
    return {
      response: NextResponse.json(
        {
          success: false,
          error: "Tenant context required: User is not associated with an organization.",
        },
        { status: 403 }
      ),
    };
  }

  debugTiming("tenant.requireOrg", performance.now() - startedAt);
  return { organizationId: user.organizationId };
}

