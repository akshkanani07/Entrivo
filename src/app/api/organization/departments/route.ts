import "server-only";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requirePermission } from "@/lib/rbac";
import { requireOrg } from "@/lib/tenant";
import { checkRateLimit } from "@/lib/rate-limit";
import { audit } from "@/services/audit/audit.service";
import { departmentMutationSchema } from "@/lib/organization-schemas";

export async function GET() {
  try {
    const auth = await requirePermission("org.manage");
    if (auth.response) return auth.response;
    const orgCheck = requireOrg(auth.user);
    if (orgCheck.response) return orgCheck.response;

    const orgId = orgCheck.organizationId;

    const departments = await prisma.department.findMany({
      where: {
        organizationId: orgId,
        deletedAt: null,
      },
      include: {
        _count: {
          select: { employees: true },
        },
      },
      orderBy: { name: "asc" },
    });

    return NextResponse.json({ success: true, data: departments });
  } catch (error) {
    console.error("[Departments GET] Error:", error);
    return NextResponse.json({ success: false, error: "Failed to list departments" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requirePermission("org.manage");
    if (auth.response) return auth.response;
    const orgCheck = requireOrg(auth.user);
    if (orgCheck.response) return orgCheck.response;

    const orgId = orgCheck.organizationId;
    const limit = checkRateLimit(`org-department-create:${auth.user.id}`, { maxRequests: 30, windowMs: 60_000 });
    if (!limit.allowed) return NextResponse.json({ success: false, error: "Too many department updates." }, { status: 429 });
    const body = await request.json().catch(() => null);
    const parsed = departmentMutationSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.errors[0]?.message || "Invalid payload" },
        { status: 400 }
      );
    }

    const { name, code } = parsed.data;
    const normalizedName = name.trim();
    const normalizedCode = code.trim().toUpperCase();
    const duplicate = await prisma.department.findFirst({
      where: {
        organizationId: orgId,
        deletedAt: null,
        OR: [
          { name: { equals: normalizedName, mode: "insensitive" } },
          { code: { equals: normalizedCode, mode: "insensitive" } },
        ],
      },
    });
    if (duplicate) {
      if (duplicate.code.toLowerCase() === normalizedCode.toLowerCase()) {
        return NextResponse.json({ success: false, error: "Department code already exists.", fieldErrors: { code: "Department code already exists." } }, { status: 409 });
      }
      return NextResponse.json({ success: false, error: "Department name already exists.", fieldErrors: { name: "Department name already exists." } }, { status: 409 });
    }

    const department = await prisma.department.create({
      data: {
        organizationId: orgId,
        name: normalizedName,
        code: normalizedCode,
      },
    });

    await audit({ organizationId: orgId, userId: auth.user.id, action: "DEPARTMENT_CREATED", entity: "Department", entityId: department.id, before: null, after: { name: department.name, code: department.code } });

    return NextResponse.json({ success: true, data: department }, { status: 201 });
  } catch (error) {
    console.error("[Departments POST] Error:", error);
    return NextResponse.json({ success: false, error: "Failed to create department" }, { status: 500 });
  }
}

