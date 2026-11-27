import "server-only";

import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requirePermission } from "@/lib/rbac";
import { requireOrg } from "@/lib/tenant";
import { checkRateLimit } from "@/lib/rate-limit";
import { getDashboardClientOverview } from "@/lib/dashboard/client-overview";
import { debugTiming, timeDebug } from "@/lib/debug-timing";

const dashboardQuerySchema = z.object({
  branchId: z.string().trim().min(1).max(64).optional(),
  range: z.enum(["today", "7d", "30d"]).optional(),
});

export async function GET(request: Request) {
  const requestStartedAt = performance.now();
  try {
    const auth = await timeDebug("dashboard.overview.requirePermission", () =>
      requirePermission("dashboard.view")
    );
    if (auth.response) return auth.response;

    const tenant = await timeDebug("dashboard.overview.requireOrg", async () =>
      requireOrg(auth.user)
    );
    if (tenant.response) return tenant.response;
    const organizationId = tenant.organizationId;

    const limit = checkRateLimit(`dashboard-overview:${auth.user.id}`, {
      maxRequests: 60,
      windowMs: 60 * 1000,
    });
    if (!limit.allowed) {
      return NextResponse.json(
        { success: false, error: "Too many dashboard requests." },
        { status: 429 }
      );
    }

    const parsed = dashboardQuerySchema.safeParse({
      branchId: new URL(request.url).searchParams.get("branchId") ?? undefined,
      range: new URL(request.url).searchParams.get("range") ?? undefined,
    });
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: "Invalid dashboard filters." },
        { status: 400 }
      );
    }

    const { branchId } = parsed.data;
    if (branchId) {
      const branch = await timeDebug("dashboard.overview.branchQuery", () =>
        prisma.branch.findFirst({
          where: { id: branchId, organizationId, deletedAt: null },
          select: { id: true },
        })
      );
      if (!branch) {
        return NextResponse.json(
          { success: false, error: "Branch not found." },
          { status: 404 }
        );
      }
    }

    const data = await timeDebug("dashboard.overview.aggregate", () =>
      getDashboardClientOverview({
        db: prisma,
        organizationId,
        branchId,
        user: auth.user,
      })
    );

    return NextResponse.json({ success: true, data });
  } catch (error) {
    console.error(
      "[Dashboard Overview] Failed to load overview:",
      error instanceof Error ? error.name : "UnknownError"
    );
    return NextResponse.json(
      { success: false, error: "Failed to load dashboard overview." },
      { status: 500 }
    );
  } finally {
    debugTiming("dashboard.overview.total", performance.now() - requestStartedAt);
  }
}
