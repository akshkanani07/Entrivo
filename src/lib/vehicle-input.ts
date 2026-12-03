import { VehicleType } from "@prisma/client";
import { z } from "zod";
import {
  isValidForeignPlateNumber,
  isValidIndianPlateNumber,
  isValidOtherPlateNumber,
  displayPlateNumber,
  normalizePlateNumber,
} from "@/lib/plate";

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

const checkInVehicleRegistrationSchema = z.object({
  plate: noAngleBrackets("Plate number").pipe(z.string().max(24)).optional(),
  plateNumber: noAngleBrackets("Plate number").pipe(z.string().max(24)).optional(),
  plateDisplay: noAngleBrackets("Plate number").pipe(z.string().max(24)).optional(),
  type: z.nativeEnum(VehicleType).default("CAR"),
  otherPlate: z.boolean().optional(),
  foreignPlate: z.boolean().optional(),
  make: noAngleBrackets("Vehicle make").pipe(z.string().max(80)).optional(),
  color: noAngleBrackets("Vehicle color").pipe(z.string().max(40)).optional(),
}).superRefine((value, context) => {
  const submittedPlates = [value.plate, value.plateNumber, value.plateDisplay]
    .filter((plate): plate is string => Boolean(plate?.trim()));
  const normalizedPlates = new Set(submittedPlates.map(normalizePlateNumber));
  const plate = submittedPlates[0];
  if (normalizedPlates.size > 1) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ["plate"], message: "Provide only one plate value." });
  }
  if (!plate) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ["plate"], message: "Plate number is required." });
    return;
  }
  const isOtherPlate = value.otherPlate ?? value.foreignPlate ?? false;
  const isValid = isOtherPlate
    ? isValidOtherPlateNumber(plate)
    : isValidIndianPlateNumber(plate);
  if (!isValid) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["plate"],
      message: isOtherPlate
        ? "Enter a valid other plate (2-24 alphanumeric characters)."
        : "Enter a valid Indian plate (e.g. GJ03AB1234 or 22BH1234AA).",
    });
  }
}).transform((value) => ({
  type: value.type,
  plateNumber: normalizePlateNumber(value.plate ?? value.plateNumber ?? value.plateDisplay ?? ""),
  plateDisplay: displayPlateNumber(value.plate ?? value.plateDisplay ?? value.plateNumber ?? ""),
  otherPlate: value.otherPlate ?? value.foreignPlate ?? false,
  make: value.make,
  color: value.color,
}));

export const checkInVehicleSchema = z.union([
  z.object({ vehicleId: z.string().trim().min(1).max(100) }),
  checkInVehicleRegistrationSchema,
]);

export type CheckInVehicleInput = z.input<typeof checkInVehicleSchema>;

export function hasVehicle(input?: { plateNumber?: string | null } | null): boolean {
  return Boolean(input?.plateNumber && input.plateNumber.trim().length > 0);
}
