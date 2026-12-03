import "server-only";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requirePermission } from "@/lib/rbac";
import { requireOrg } from "@/lib/tenant";
import { checkRateLimit } from "@/lib/rate-limit";
import { audit } from "@/services/audit/audit.service";
import { departmentMutationSchema } from "@/lib/organization-schemas";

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
    const limit = checkRateLimit(`org-department-update:${auth.user.id}`, { maxRequests: 30, windowMs: 60_000 });
    if (!limit.allowed) return NextResponse.json({ success: false, error: "Too many department updates." }, { status: 429 });
    const { id } = await params;

    const department = await prisma.department.findFirst({
      where: { id, organizationId: orgId, deletedAt: null },
    });
    if (!department) {
      return NextResponse.json({ success: false, error: "Department not found" }, { status: 404 });
    }

    const body = await request.json().catch(() => null);
    const parsed = departmentMutationSchema.partial().safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.errors[0]?.message || "Invalid payload" },
        { status: 400 }
      );
    }

    const { name, code } = parsed.data;
    const normalizedName = name?.trim();
    const normalizedCode = code?.trim().toUpperCase();
    const duplicate = await prisma.department.findFirst({
      where: {
        id: { not: department.id },
        organizationId: orgId,
        deletedAt: null,
        OR: [
          ...(normalizedName ? [{ name: { equals: normalizedName, mode: "insensitive" as const } }] : []),
          ...(normalizedCode ? [{ code: { equals: normalizedCode, mode: "insensitive" as const } }] : []),
        ],
      },
    });
    if (duplicate) {
      if (normalizedCode && duplicate.code.toUpperCase() === normalizedCode) {
        return NextResponse.json({ success: false, error: "Department code already exists.", fieldErrors: { code: "Department code already exists." } }, { status: 409 });
      }
      return NextResponse.json({ success: false, error: "Department name already exists.", fieldErrors: { name: "Department name already exists." } }, { status: 409 });
    }

    const updated = await prisma.department.update({
      where: { id: department.id },
      data: {
        ...(normalizedName ? { name: normalizedName } : {}),
        ...(normalizedCode ? { code: normalizedCode } : {}),
      },
    });

    await audit({ organizationId: orgId, userId: auth.user.id, action: "DEPARTMENT_UPDATED", entity: "Department", entityId: department.id, before: { name: department.name, code: department.code }, after: { name: updated.name, code: updated.code } });

    return NextResponse.json({ success: true, data: updated });
  } catch (error) {
    console.error("[Department PUT] Error:", error);
    return NextResponse.json({ success: false, error: "Failed to update department" }, { status: 500 });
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
    const limit = checkRateLimit(`org-department-delete:${auth.user.id}`, { maxRequests: 30, windowMs: 60_000 });
    if (!limit.allowed) return NextResponse.json({ success: false, error: "Too many department updates." }, { status: 429 });
    const { id } = await params;

    const department = await prisma.department.findFirst({
      where: { id, organizationId: orgId, deletedAt: null },
    });
    if (!department) {
      return NextResponse.json({ success: false, error: "Department not found" }, { status: 404 });
    }

    // Check references: active employees
    const activeEmployees = await prisma.employee.count({
      where: { departmentId: department.id, deletedAt: null },
    });

    if (activeEmployees > 0) {
      return NextResponse.json(
        {
          success: false,
          error: `Cannot delete department '${department.name}'. It is currently referenced by ${activeEmployees} active employee(s).`,
          counts: { employees: activeEmployees },
        },
        { status: 409 }
      );
    }

    await prisma.department.update({
      where: { id: department.id },
      data: { deletedAt: new Date() },
    });

    await audit({ organizationId: orgId, userId: auth.user.id, action: "DEPARTMENT_DELETED", entity: "Department", entityId: department.id, before: { name: department.name, code: department.code }, after: { deletedAt: true } });

    return NextResponse.json({ success: true, message: "Department deleted successfully" });
  } catch (error) {
    console.error("[Department DELETE] Error:", error);
    return NextResponse.json({ success: false, error: "Failed to delete department" }, { status: 500 });
  }
}

