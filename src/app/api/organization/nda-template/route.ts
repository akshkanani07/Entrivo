import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/rbac";
import { requireOrg } from "@/lib/tenant";
import { getOrSeedNdaTemplate } from "@/services/documents/nda.service";
import { prisma } from "@/lib/db";
import { requiredString, optionalString } from "@/lib/zod-helpers";
import { z } from "zod";
import { checkRateLimit } from "@/lib/rate-limit";
import { audit } from "@/services/audit/audit.service";

const updateNdaTemplateSchema = z.object({
  title: requiredString("Template title is required"),
  content: requiredString("Template content is required"),
  version: optionalString(),
  validityDays: z.preprocess(
    (v) => (v === null || v === undefined || v === "" ? 365 : Number(v)),
    z.number().min(1).max(730)
  ),
});

export async function GET() {
  try {
    const auth = await requirePermission("org.manage");
    if (auth.response) return auth.response;

    const org = requireOrg(auth.user);
    if (org.response) return org.response;
    const organizationId = org.organizationId;
    const limit = checkRateLimit(`org-nda-update:${auth.user.id}`, { maxRequests: 30, windowMs: 60_000 });
    if (!limit.allowed) return NextResponse.json({ success: false, error: "Too many NDA template updates." }, { status: 429 });

    const template = await getOrSeedNdaTemplate(organizationId);

    return NextResponse.json({ success: true, data: template });
  } catch (error: unknown) {
    console.error("NDA template GET failed:", error instanceof Error ? error.name : "UnknownError");
    return NextResponse.json(
      { success: false, error: "Failed to load NDA template" },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  try {
    const auth = await requirePermission("org.manage");
    if (auth.response) return auth.response;

    const org = requireOrg(auth.user);
    if (org.response) return org.response;
    const organizationId = org.organizationId;

    const body = await request.json().catch(() => null);
    const parsed = updateNdaTemplateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.issues[0]?.message || "Invalid input" },
        { status: 400 }
      );
    }

    const current = await getOrSeedNdaTemplate(organizationId);

    // Increment minor version if not explicitly supplied
    let newVersion = parsed.data.version;
    if (!newVersion) {
      const parts = (current.version || "1.0").split(".");
      const major = parseInt(parts[0] || "1", 10);
      const minor = parseInt(parts[1] || "0", 10) + 1;
      newVersion = `${major}.${minor}`;
    }

    const updated = await prisma.ndaTemplate.update({
      where: { id: current.id },
      data: {
        title: parsed.data.title,
        content: parsed.data.content,
        version: newVersion,
        validityDays: parsed.data.validityDays,
        createdById: auth.user.id,
      },
    });

    // Audit Log
    await audit({
      organizationId,
      userId: auth.user.id,
      action: "NDA_TEMPLATE_UPDATE",
      entity: "NDA_TEMPLATE",
      entityId: updated.id,
      before: { title: current.title, content: current.content, version: current.version, validityDays: current.validityDays },
      after: { title: updated.title, content: updated.content, version: updated.version, validityDays: updated.validityDays },
    });

    return NextResponse.json({
      success: true,
      data: updated,
      message: `NDA Template updated to v${updated.version} successfully.`,
    });
  } catch (error: unknown) {
    console.error("NDA template PUT failed:", error instanceof Error ? error.name : "UnknownError");
    return NextResponse.json(
      { success: false, error: "Failed to update NDA template" },
      { status: 500 }
    );
  }
}
