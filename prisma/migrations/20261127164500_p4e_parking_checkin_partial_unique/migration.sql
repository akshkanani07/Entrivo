-- Drop the strict 1:1 unique index on ParkingAssignment.checkInId so check-ins
-- can receive a new assignment after NO_SHOW or RELEASED.
DROP INDEX IF EXISTS "ParkingAssignment_checkInId_key";

-- Non-unique index for checkInId lookups (matches @@index([checkInId]) in schema.prisma).
CREATE INDEX IF NOT EXISTS "ParkingAssignment_checkInId_idx" ON "ParkingAssignment"("checkInId");

-- Partial unique index: only one active assignment (RESERVED, OCCUPIED, OVERSTAY) per checkInId.
CREATE UNIQUE INDEX "ParkingAssignment_checkInId_active_key"
  ON "ParkingAssignment"("checkInId")
  WHERE "checkInId" IS NOT NULL AND "status" IN ('RESERVED', 'OCCUPIED', 'OVERSTAY');
