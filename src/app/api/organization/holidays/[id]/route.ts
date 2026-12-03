import "server-only";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requirePermission } from "@/lib/rbac";
import { requireOrg } from "@/lib/tenant";
import { optionalString } from "@/lib/zod-helpers";
import { checkRateLimit } from "@/lib/rate-limit";
import { audit } from "@/services/audit/audit.service";

const updateHolidaySchema = z.object({
  name: optionalString(),
  date: optionalString(),
  endDate: optionalString(),
  isRecurring: z.boolean().optional().nullable(),
  branchId: optionalString(),
  description: optionalString(),
});

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requirePermission("org.manage");
    if (auth.response) return auth.response;
    const orgCheck = requireOrg(auth.user);
    if (orgCheck.response) return orgCheck.response;

    const orgId = orgCheck.organizationId;
    const limit = checkRateLimit(`org-holiday-update:${auth.user.id}`, { maxRequests: 30, windowMs: 60_000 });
    if (!limit.allowed) return NextResponse.json({ success: false, error: "Too many holiday updates." }, { status: 429 });
    const { id } = await params;

    const holiday = await prisma.holiday.findFirst({
      where: { id, organizationId: orgId },
    });
    if (!holiday) {
      return NextResponse.json({ success: false, error: "Holiday not found" }, { status: 404 });
    }

    const body = await request.json().catch(() => null);
    const parsed = updateHolidaySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.errors[0]?.message || "Invalid payload" },
        { status: 400 }
      );
    }

    const { name, date, endDate, isRecurring, branchId, description } = parsed.data;

    const updated = await prisma.holiday.update({
      where: { id: holiday.id },
      data: {
        ...(name ? { name: name.trim() } : {}),
        ...(date ? { date: new Date(date) } : {}),
        ...(endDate !== undefined ? { endDate: endDate ? new Date(endDate) : null } : {}),
        ...(isRecurring !== undefined && isRecurring !== null ? { isRecurring } : {}),
        ...(branchId !== undefined
          ? branchId
            ? { branch: { connect: { id: branchId } } }
            : { branch: { disconnect: true } }
          : {}),
        ...(description !== undefined ? { description: description?.trim() || null } : {}),
      },
    });

    await audit({ organizationId: orgId, userId: auth.user.id, action: "HOLIDAY_UPDATED", entity: "Holiday", entityId: holiday.id, before: { name: holiday.name, date: holiday.date, endDate: holiday.endDate, isRecurring: holiday.isRecurring, branchId: holiday.branchId }, after: { name: updated.name, date: updated.date, endDate: updated.endDate, isRecurring: updated.isRecurring, branchId: updated.branchId } });

    return NextResponse.json({ success: true, data: updated });
  } catch (error) {
    console.error("[Holiday PUT] Error:", error);
    return NextResponse.json({ success: false, error: "Failed to update holiday" }, { status: 500 });
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requirePermission("org.manage");
    if (auth.response) return auth.response;
    const orgCheck = requireOrg(auth.user);
    if (orgCheck.response) return orgCheck.response;

    const orgId = orgCheck.organizationId;
    const limit = checkRateLimit(`org-holiday-delete:${auth.user.id}`, { maxRequests: 30, windowMs: 60_000 });
    if (!limit.allowed) return NextResponse.json({ success: false, error: "Too many holiday updates." }, { status: 429 });
    const { id } = await params;

    const holiday = await prisma.holiday.findFirst({
      where: { id, organizationId: orgId },
    });
    if (!holiday) {
      return NextResponse.json({ success: false, error: "Holiday not found" }, { status: 404 });
    }

    await prisma.holiday.delete({
      where: { id: holiday.id },
    });

    await audit({ organizationId: orgId, userId: auth.user.id, action: "HOLIDAY_DELETED", entity: "Holiday", entityId: holiday.id, before: { name: holiday.name, date: holiday.date, isRecurring: holiday.isRecurring }, after: { deleted: true } });

    return NextResponse.json({ success: true, message: "Holiday deleted successfully" });
  } catch (error) {
    console.error("[Holiday DELETE] Error:", error);
    return NextResponse.json({ success: false, error: "Failed to delete holiday" }, { status: 500 });
  }
}

