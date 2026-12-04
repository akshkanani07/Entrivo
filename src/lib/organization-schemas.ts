import { z } from "zod";
import { optionalEmail, optionalString, requiredString } from "@/lib/zod-helpers";

export const organizationProfileFieldsSchema = z.object({
  name: requiredString("Organization name is required").pipe(z.string().max(160)),
  domain: optionalString().pipe(z.string().max(255).optional()),
  timezone: requiredString("Timezone is required").pipe(z.string().max(100)),
  locale: optionalString().pipe(z.string().max(20).optional()),
  workingHours: optionalString(),
  address: optionalString().pipe(z.string().max(500).optional()),
  city: optionalString().pipe(z.string().max(120).optional()),
  country: optionalString().pipe(z.string().max(120).optional()),
  contactEmail: optionalEmail(),
  contactPhone: optionalString().pipe(z.string().max(40).optional()),
  logo: optionalString(),
  brandColor: optionalString(),
  checkInPolicy: optionalString(),
  policies: z.record(z.unknown()).optional().nullable(),
});

export const organizationProfileSchema = organizationProfileFieldsSchema.superRefine((value, ctx) => {
  if (!value.workingHours) return;
  const match = /^([01]\d|2[0-3]):[0-5]\d\s*-\s*([01]\d|2[0-3]):[0-5]\d$/.exec(value.workingHours);
  if (!match) {
    ctx.addIssue({ code: "custom", path: ["workingHours"], message: "Use HH:mm - HH:mm format." });
    return;
  }
  const start = value.workingHours.slice(0, 5);
  const end = value.workingHours.slice(-5);
  const toMinutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
  if (toMinutes(start) >= toMinutes(end)) {
    ctx.addIssue({ code: "custom", path: ["workingHours"], message: "Start time must be before end time." });
  }
});

export type OrganizationProfileInput = z.infer<typeof organizationProfileSchema>;

export const departmentMutationSchema = z.object({
  name: requiredString("Department name is required").pipe(z.string().max(120)),
  code: requiredString("Department code is required").pipe(z.string().max(20)),
});
