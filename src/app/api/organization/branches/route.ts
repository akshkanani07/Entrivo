import "server-only";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requirePermission } from "@/lib/rbac";
import { requireOrg } from "@/lib/tenant";
import { requiredString, optionalString } from "@/lib/zod-helpers";
import { checkRateLimit } from "@/lib/rate-limit";
import { audit } from "@/services/audit/audit.service";

const branchSchema = z.object({
  name: requiredString("Branch name is required"),
  code: requiredString("Branch code is required").pipe(z.string().max(10)),
  address: optionalString(),
  workingHours: z.any().optional().nullable(),
});

export async function GET() {
  try {
    const auth = await requirePermission("org.manage");
    if (auth.response) return auth.response;
    const orgCheck = requireOrg(auth.user);
    if (orgCheck.response) return orgCheck.response;

    const orgId = orgCheck.organizationId;

    const branches = await prisma.branch.findMany({
      where: {
        organizationId: orgId,
        deletedAt: null,
      },
      include: {
        _count: {
          select: { offices: true, holidays: true },
        },
      },
      orderBy: { createdAt: "asc" },
    });

    return NextResponse.json({ success: true, data: branches });
  } catch (error) {
    console.error("[Branches GET] Error:", error);
    return NextResponse.json({ success: false, error: "Failed to list branches" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requirePermission("org.manage");
    if (auth.response) return auth.response;
    const orgCheck = requireOrg(auth.user);
    if (orgCheck.response) return orgCheck.response;

    const orgId = orgCheck.organizationId;
    const limit = checkRateLimit(`org-branch-create:${auth.user.id}`, { maxRequests: 30, windowMs: 60_000 });
    if (!limit.allowed) return NextResponse.json({ success: false, error: "Too many branch updates." }, { status: 429 });
    const body = await request.json().catch(() => null);
    const parsed = branchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.errors[0]?.message || "Invalid payload" },
        { status: 400 }
      );
    }

    const { name, code, address, workingHours } = parsed.data;

    const branch = await prisma.$transaction(async (tx) => {
      const activeCount = await tx.branch.count({ where: { organizationId: orgId, deletedAt: null } });
      const isMain = activeCount === 0;
      const created = await tx.branch.create({
        data: {
          organizationId: orgId,
          name: name.trim(),
          code: code.trim().toUpperCase(),
          address: address?.trim() || null,
          workingHours: workingHours || undefined,
          isMain,
        },
      });
      return created;
    });

    await audit({ organizationId: orgId, userId: auth.user.id, action: "BRANCH_CREATED", entity: "Branch", entityId: branch.id, before: null, after: { name: branch.name, code: branch.code, isMain: branch.isMain } });

    return NextResponse.json({ success: true, data: branch }, { status: 201 });
  } catch (error) {
    console.error("[Branches POST] Error:", error);
    return NextResponse.json({ success: false, error: "Failed to create branch" }, { status: 500 });
  }
}

