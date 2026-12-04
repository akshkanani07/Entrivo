CREATE INDEX "Employee_officeId_idx" ON "Employee"("officeId");

CREATE INDEX "CheckIn_visitorId_checkInTime_status_idx"
ON "CheckIn"("visitorId", "checkInTime", "status");
