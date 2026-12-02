import { describe, expect, it } from "vitest";
import { hasVehicle, optionalVehicleSchema } from "@/lib/vehicle-input";

describe("optionalVehicleSchema and hasVehicle", () => {
  it("treats empty or whitespace plateNumber as no vehicle", () => {
    expect(hasVehicle(undefined)).toBe(false);
    expect(hasVehicle(null)).toBe(false);
    expect(hasVehicle({ plateNumber: "" })).toBe(false);
    expect(hasVehicle({ plateNumber: "   " })).toBe(false);

    const parsed = optionalVehicleSchema.safeParse({ plateNumber: "   " });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(hasVehicle(parsed.data)).toBe(false);
      expect(parsed.data.type).toBe("CAR");
      expect(parsed.data.foreignPlate).toBe(false);
    }
  });

  it("validates Indian state and BH-series plates when non-empty", () => {
    const statePlate = optionalVehicleSchema.safeParse({ plateNumber: "gj 03 ab 1234" });
    expect(statePlate.success).toBe(true);

    const bhPlate = optionalVehicleSchema.safeParse({ plateNumber: "22BH1234AA", type: "EV" });
    expect(bhPlate.success).toBe(true);

    const invalid = optionalVehicleSchema.safeParse({ plateNumber: "GJ03" });
    expect(invalid.success).toBe(false);
  });

  it("accepts foreign plates only when foreignPlate is true", () => {
    const withoutToggle = optionalVehicleSchema.safeParse({ plateNumber: "CA 7-XYZ", foreignPlate: false });
    expect(withoutToggle.success).toBe(false);

    const withToggle = optionalVehicleSchema.safeParse({ plateNumber: "CA 7-XYZ", foreignPlate: true });
    expect(withToggle.success).toBe(true);
  });

  it("rejects angle brackets in plateNumber, make, and color", () => {
    expect(optionalVehicleSchema.safeParse({ plateNumber: "<script>" }).success).toBe(false);
    expect(optionalVehicleSchema.safeParse({ plateNumber: "GJ03AB1234", make: "Toyota<1>" }).success).toBe(false);
    expect(optionalVehicleSchema.safeParse({ plateNumber: "GJ03AB1234", color: "Red>" }).success).toBe(false);
  });
});
