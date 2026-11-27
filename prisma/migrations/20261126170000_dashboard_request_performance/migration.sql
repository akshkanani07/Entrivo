CREATE INDEX "Employee_officeId_idx" ON "Employee"("officeId");

CREATE INDEX "Invitation_organizationId_scheduledDate_status_idx"
ON "Invitation"("organizationId", "scheduledDate", "status");

CREATE INDEX "Invitation_hostEmployeeId_scheduledDate_idx"
ON "Invitation"("hostEmployeeId", "scheduledDate");

CREATE INDEX "CheckIn_visitorId_checkInTime_status_idx"
ON "CheckIn"("visitorId", "checkInTime", "status");
