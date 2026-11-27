import "server-only";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requirePermission } from "@/lib/rbac";
import { requireOrg } from "@/lib/tenant";
import { checkRateLimit } from "@/lib/rate-limit";
import { getDashboardStats } from "@/lib/dashboard/stats";

const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must use YYYY-MM-DD format.")
  .refine((value) => {
    const date = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
  }, "Invalid calendar date.");

const dashboardStatsQuerySchema = z
  .object({
    branchId: z.string().trim().min(1).max(64).optional(),
    range: z.enum(["today", "7d", "30d", "custom"]).default("7d"),
    startDate: dateSchema.optional(),
    endDate: dateSchema.optional(),
  })
  .superRefine((value, context) => {
    if (value.range === "custom" && (!value.startDate || !value.endDate)) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Custom ranges require a start and end date.",
      });
    }
    if (value.range !== "custom" && (value.startDate || value.endDate)) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Start and end dates are only valid for custom ranges.",
      });
    }
    if (value.startDate && value.endDate && value.startDate > value.endDate) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Start date must be before end date.",
      });
    }
    if (value.range === "custom" && value.startDate && value.endDate) {
      const days =
        (Date.parse(value.endDate) - Date.parse(value.startDate)) / (24 * 60 * 60 * 1000);
      if (days > 59) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Custom ranges cannot exceed 60 days.",
        });
      }
    }
  });

export async function GET(request: Request) {
  try {
    const auth = await requirePermission("dashboard.view");
    if (auth.response) return auth.response;

    const org = requireOrg(auth.user);
    if (org.response) return org.response;
    const organizationId = org.organizationId;
    const user = auth.user;

    const limit = checkRateLimit(`dashboard-stats:${user.id}`, {
      maxRequests: 60,
      windowMs: 60 * 1000,
    });
    if (!limit.allowed) {
      return NextResponse.json(
        { success: false, error: "Too many dashboard requests." },
        { status: 429 }
      );
    }

    const requestUrl = new URL(request.url);
    const parsedFilters = dashboardStatsQuerySchema.safeParse({
      branchId: requestUrl.searchParams.get("branchId") || undefined,
      range: requestUrl.searchParams.get("range") || undefined,
      startDate: requestUrl.searchParams.get("startDate") || undefined,
      endDate: requestUrl.searchParams.get("endDate") || undefined,
    });
    if (!parsedFilters.success) {
      return NextResponse.json(
        {
          success: false,
          error: "Invalid dashboard filters.",
          issues: parsedFilters.error.issues,
        },
        { status: 400 }
      );
    }

    const { branchId, range, startDate, endDate } = parsedFilters.data;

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

    const data = await getDashboardStats({
      organizationId,
      user,
      branchId,
      range,
      startDate,
      endDate,
    });

    return NextResponse.json({
      success: true,
      data,
    });
  } catch (error: unknown) {
    console.error(
      "Dashboard Stats error:",
      error instanceof Error ? error.name : "UnknownError"
    );
    return NextResponse.json(
      { success: false, error: "Failed to load dashboard statistics" },
      { status: 500 }
    );
  }
}
