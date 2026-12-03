ALTER TABLE "CheckIn"
ADD COLUMN "vehicleId" TEXT;

CREATE INDEX "CheckIn_vehicleId_idx"
ON "CheckIn"("vehicleId");

ALTER TABLE "CheckIn"
ADD CONSTRAINT "CheckIn_vehicleId_fkey"
FOREIGN KEY ("vehicleId") REFERENCES "Vehicle"("id")
ON DELETE SET NULL ON UPDATE CASCADE;
