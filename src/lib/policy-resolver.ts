import { prisma } from "@/lib/db";
import { OrgPolicy, OrgPolicySchema } from "@/lib/settings-schema";

export interface ConsolidatedPolicyResult {
  policy: OrgPolicy;
  sources: Record<string, "setting" | "organization" | "schema-default">;
  legacy: {
    checkInPolicy: string | null;
  };
}

export async function getConsolidatedOrgPolicy(organizationId: string): Promise<ConsolidatedPolicyResult> {
  const [organization, settings] = await Promise.all([
    prisma.organization.findUnique({
      where: { id: organizationId },
      select: { checkInPolicy: true, timezone: true, workingHours: true },
    }),
    prisma.setting.findMany({ where: { organizationId } }),
  ]);

  const values: Record<string, unknown> = {};
  const sources: Record<string, "setting" | "organization" | "schema-default"> = {};

  for (const setting of settings) {
    let value: unknown = setting.value;
    try {
      value = JSON.parse(setting.value);
    } catch {
      // Keep the stored text value.
    }
    const key = setting.key.startsWith("policy_") ? setting.key.slice("policy_".length) : setting.key;
    values[key] = value;
    sources[key] = "setting";
  }

  if (
    organization?.workingHours &&
    typeof organization.workingHours === "object" &&
    !values.workingHours
  ) {
    values.workingHours = organization.workingHours;
    sources.workingHours = "organization";
  }

  const policy = OrgPolicySchema.parse(values);

  for (const key of Object.keys(OrgPolicySchema.shape)) {
    if (!sources[key]) sources[key] = "schema-default";
  }

  return {
    policy,
    sources,
    legacy: { checkInPolicy: organization?.checkInPolicy ?? null },
  };
}
