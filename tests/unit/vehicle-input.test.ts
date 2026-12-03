import { describe, expect, it } from "vitest";
import { checkInVehicleSchema, hasVehicle, optionalVehicleSchema } from "@/lib/vehicle-input";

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

  it("normalizes new check-in vehicles and validates foreign plates only when explicitly selected", () => {
    const local = checkInVehicleSchema.safeParse({
      plateNumber: " gj 03-ab 1234 ",
      type: "EV",
    });
    expect(local.success).toBe(true);
    if (local.success) {
      expect(local.data).toMatchObject({
        plateNumber: "GJ03AB1234",
        plateDisplay: "GJ 03-AB 1234",
        type: "EV",
        otherPlate: false,
      });
    }

    expect(checkInVehicleSchema.safeParse({ plateNumber: "CA 7-XYZ" }).success).toBe(false);
    const foreign = checkInVehicleSchema.safeParse({
      plateNumber: "CA 7-XYZ",
      otherPlate: true,
    });
    expect(foreign.success).toBe(true);
    expect(checkInVehicleSchema.safeParse({
      plateNumber: "A",
      otherPlate: true,
    }).success).toBe(false);
    expect(checkInVehicleSchema.safeParse({ vehicleId: "vehicle-1" }).success).toBe(true);
  });
});
