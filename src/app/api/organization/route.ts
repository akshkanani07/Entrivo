import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireUser, requirePermission, can } from "@/lib/rbac";
import { requireOrg } from "@/lib/tenant";
import { audit } from "@/services/audit/audit.service";
import { invalidateOrgPolicyCache } from "@/lib/settings-registry";
import { checkRateLimit } from "@/lib/rate-limit";
import { organizationProfileFieldsSchema } from "@/lib/organization-schemas";

export async function GET() {
  try {
    const auth = await requirePermission("org.manage");
    if (auth.response) return auth.response;

    const org = requireOrg(auth.user);
    if (org.response) return org.response;
    const organizationId = org.organizationId;

    const organization = await prisma.organization.findUnique({
      where: { id: organizationId },
      include: {
        branches: {
          include: {
            offices: {
              include: {
                meetingRooms: true,
              },
            },
          },
        },
        departments: true,
        visitorTypes: true,
        settings: true,
      },
    });

    return NextResponse.json({ success: true, data: organization });
  } catch (error) {
    console.error("Organization GET error:", error);
    return NextResponse.json({ success: false, error: "Failed to fetch organization details" }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const auth = await requireUser();
    if (auth.response) return auth.response;

    if (!can(auth.user, "org.manage")) {
      return NextResponse.json(
        { success: false, error: "Forbidden: missing permission 'org.manage'" },
        { status: 403 }
      );
    }

    const org = requireOrg(auth.user);
    if (org.response) return org.response;
    const organizationId = org.organizationId;
    const limit = checkRateLimit(`organization-settings:${auth.user.id}`, {
      maxRequests: 30,
      windowMs: 60_000,
    });
    if (!limit.allowed) {
      return NextResponse.json({ success: false, error: "Too many settings updates." }, { status: 429 });
    }

    const body = await request.json();
    const parsed = organizationProfileFieldsSchema.partial().superRefine((value, ctx) => {
      if (!value.workingHours) return;
      const match = /^([01]\d|2[0-3]):[0-5]\d\s*-\s*([01]\d|2[0-3]):[0-5]\d$/.exec(value.workingHours);
      if (!match) {
        ctx.addIssue({ code: "custom", path: ["workingHours"], message: "Use HH:mm - HH:mm format." });
        return;
      }
      const start = value.workingHours.slice(0, 5);
      const end = value.workingHours.slice(-5);
      const toMinutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
      if (toMinutes(start) >= toMinutes(end)) ctx.addIssue({ code: "custom", path: ["workingHours"], message: "Start time must be before end time." });
    }).safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ success: false, error: parsed.error.issues[0]?.message || "Invalid input" }, { status: 400 });
    }

    const {
      name,
      domain,
      logo,
      brandColor,
      timezone,
      locale,
      workingHours,
      address,
      city,
      country,
      contactEmail,
      contactPhone,
      checkInPolicy,
      policies,
    } = parsed.data;

    const [existingOrg, existingSettings] = await Promise.all([
      prisma.organization.findUnique({
        where: { id: organizationId },
      }),
      prisma.setting.findMany({
        where: { organizationId },
      }),
    ]);

    const existingSettingsMap: Record<string, string> = {};
    for (const s of existingSettings) {
      existingSettingsMap[s.key] = s.value;
    }

    // 1. Update Organization core details
    const updatedOrg = await prisma.organization.update({
      where: { id: organizationId },
      data: {
        ...(name ? { name } : {}),
        ...(domain !== undefined ? { domain: domain || null } : {}),
        ...(logo !== undefined ? { logo: logo || null } : {}),
        ...(brandColor !== undefined ? { brandColor: brandColor || null } : {}),
        ...(timezone !== undefined ? { timezone: timezone || "Asia/Kolkata" } : {}),
        ...(locale !== undefined ? { locale: locale || "en-IN" } : {}),
        ...(workingHours !== undefined ? { workingHours: workingHours || null } : {}),
        ...(address !== undefined ? { address: address || null } : {}),
        ...(city !== undefined ? { city: city || null } : {}),
        ...(country !== undefined ? { country: country || null } : {}),
        ...(contactEmail !== undefined ? { contactEmail: contactEmail || null } : {}),
        ...(contactPhone !== undefined ? { contactPhone: contactPhone || null } : {}),
        ...(checkInPolicy !== undefined ? { checkInPolicy: checkInPolicy || null } : {}),
      },
    });

    // 2. If security policies provided, update Settings table
    if (policies && typeof policies === "object") {
      for (const [key, val] of Object.entries(policies)) {
        const valStr = typeof val === "object" && val !== null ? JSON.stringify(val) : String(val);
        const settingKey = key.startsWith("policy_") ? key : `policy_${key}`;
        await prisma.setting.upsert({
          where: {
            organizationId_key: {
              organizationId,
              key: settingKey,
            },
          },
          update: {
            value: valStr,
          },
          create: {
            organizationId,
            category: "SECURITY_POLICY",
            key: settingKey,
            value: valStr,
          },
        });
      }
      invalidateOrgPolicyCache(organizationId);
    }
    const changedPolicies = policies
      ? Object.fromEntries(
          Object.entries(policies).map(([key, value]) => [
            key,
            {
              before: existingSettingsMap[`policy_${key}`],
              after: value,
            },
          ])
        )
      : {};

    // 3. Log Audit with before/after state diff
    audit({
      organizationId,
      userId: auth.user.id,
      action: "SETTINGS_CHANGE",
      entity: "ORGANIZATION",
      entityId: organizationId,
      before: {
        name: existingOrg?.name,
        domain: existingOrg?.domain,
        address: existingOrg?.address,
        city: existingOrg?.city,
        country: existingOrg?.country,
        contactEmail: existingOrg?.contactEmail,
        contactPhone: existingOrg?.contactPhone,
        brandColor: existingOrg?.brandColor,
        timezone: existingOrg?.timezone,
        locale: existingOrg?.locale,
        workingHours: existingOrg?.workingHours,
        checkInPolicy: existingOrg?.checkInPolicy,
      },
      after: {
        name: updatedOrg.name,
        domain: updatedOrg.domain,
        address: updatedOrg.address,
        city: updatedOrg.city,
        country: updatedOrg.country,
        contactEmail: updatedOrg.contactEmail,
        contactPhone: updatedOrg.contactPhone,
        brandColor: updatedOrg.brandColor,
        timezone: updatedOrg.timezone,
        locale: updatedOrg.locale,
        workingHours: updatedOrg.workingHours,
        checkInPolicy: updatedOrg.checkInPolicy,
        policies: changedPolicies,
      },
      details: { summary: "Organization profile and policy settings updated." },
    }).catch(() => console.error("Organization settings audit write failed."));

    return NextResponse.json({ success: true, data: updatedOrg });
  } catch (error) {
    console.error("Organization PUT failed");
    return NextResponse.json({ success: false, error: "Failed to update organization" }, { status: 500 });
  }
}
