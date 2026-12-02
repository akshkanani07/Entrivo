import { VehicleType } from "@prisma/client";
import { z } from "zod";
import { isValidForeignPlateNumber, isValidIndianPlateNumber } from "@/lib/parking";

const noAngleBrackets = (fieldName: string) =>
  z
    .string()
    .trim()
    .refine((val) => !/[<>]/.test(val), `${fieldName} cannot contain < or > characters.`);

export const optionalVehicleSchema = z
  .object({
    plateNumber: noAngleBrackets("Plate number")
      .pipe(z.string().max(24, "Plate number cannot exceed 24 characters."))
      .default(""),
    foreignPlate: z.boolean().default(false),
    type: z.nativeEnum(VehicleType).default("CAR"),
    make: noAngleBrackets("Vehicle make")
      .pipe(z.string().max(80, "Vehicle make cannot exceed 80 characters."))
      .optional(),
    color: noAngleBrackets("Vehicle color")
      .pipe(z.string().max(40, "Vehicle color cannot exceed 40 characters."))
      .optional(),
  })
  .superRefine((value, ctx) => {
    const trimmed = value.plateNumber.trim();
    if (!trimmed) return;

    const valid = value.foreignPlate
      ? isValidForeignPlateNumber(trimmed)
      : isValidIndianPlateNumber(trimmed);

    if (!valid) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["plateNumber"],
        message: value.foreignPlate
          ? "Enter a valid foreign plate (2-24 alphanumeric characters)."
          : "Enter a valid Indian plate (e.g. GJ03AB1234 or 22BH1234AA).",
      });
    }
  });

export type OptionalVehicleInput = z.infer<typeof optionalVehicleSchema>;

export function hasVehicle(input?: { plateNumber?: string | null } | null): boolean {
  return Boolean(input?.plateNumber && input.plateNumber.trim().length > 0);
}
