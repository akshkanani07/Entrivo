import "server-only";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requirePermission } from "@/lib/rbac";
import { requireOrg } from "@/lib/tenant";
import { checkRateLimit } from "@/lib/rate-limit";
import { getDashboardActivity, isValidActivityCursor } from "@/lib/dashboard/activity";

const activityQuerySchema = z.object({
  cursor: z
    .string()
    .max(512)
    .refine(isValidActivityCursor, "Invalid activity cursor.")
    .optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  branchId: z.string().trim().min(1).max(64).optional(),
});

export async function GET(request: Request) {
  try {
    const auth = await requirePermission("dashboard.view");
    if (auth.response) return auth.response;

    const org = requireOrg(auth.user);
    if (org.response) return org.response;
    const organizationId = org.organizationId;
    const user = auth.user;

    const rateLimit = checkRateLimit(`dashboard-activity:${user.id}`, {
      maxRequests: 60,
      windowMs: 60 * 1000,
    });
    if (!rateLimit.allowed) {
      return NextResponse.json(
        { success: false, error: "Too many activity feed requests." },
        { status: 429 }
      );
    }

    const requestUrl = new URL(request.url);
    const parsed = activityQuerySchema.safeParse({
      cursor: requestUrl.searchParams.get("cursor") || undefined,
      limit: requestUrl.searchParams.get("limit") || undefined,
      branchId: requestUrl.searchParams.get("branchId") || undefined,
    });
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: "Invalid activity query parameters.",
          issues: parsed.error.issues,
        },
        { status: 400 }
      );
    }

    const { cursor, limit, branchId } = parsed.data;

    if (branchId) {
      const branch = await prisma.branch.findFirst({
        where: { id: branchId, organizationId, deletedAt: null },
        select: { id: true },
      });
      if (!branch) {
        return NextResponse.json(
          { success: false, error: "Branch not found." },
          { status: 404 }
        );
      }
    }

    const data = await getDashboardActivity({
      organizationId,
      user,
      branchId,
      cursor,
      limit,
    });

    await prisma.auditLog.create({
      data: {
        organizationId,
        userId: user.id,
        action: "DASHBOARD_ACTIVITY_VIEWED",
        entity: "DASHBOARD",
        details: `Activity feed queried (limit=${limit}, branchId=${branchId ?? "all"})`,
      },
    });

    return NextResponse.json({
      success: true,
      data,
    });
  } catch (error: unknown) {
    console.error(
      "Dashboard Activity error:",
      error instanceof Error ? error.name : "UnknownError"
    );
    return NextResponse.json(
      { success: false, error: "Failed to load dashboard activity." },
      { status: 500 }
    );
  }
}
