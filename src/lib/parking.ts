import { ParkingAssignmentStatus, ParkingEventType, ParkingSlotType, VehicleType } from "@prisma/client";

export {
  displayPlateNumber,
  isValidForeignPlateNumber,
  isValidIndianPlateNumber,
  isValidOtherPlateNumber,
  maskPlateNumber,
  normalizePlateNumber,
} from "@/lib/plate";

export function preferredParkingSlotType(type: VehicleType): ParkingSlotType {
  if (type === "BIKE") return "BIKE";
  if (type === "EV") return "EV";
  return "CAR";
}

export function getParkingAssignmentTransition(
  type: ParkingEventType,
  status: ParkingAssignmentStatus
): ParkingAssignmentStatus | null {
  if (type === "ENTRY" && status === "RESERVED") return "OCCUPIED";
  if (type === "EXIT" && (status === "OCCUPIED" || status === "OVERSTAY")) return "RELEASED";
  return null;
}
