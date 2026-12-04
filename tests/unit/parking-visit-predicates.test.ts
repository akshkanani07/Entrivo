import { describe, expect, it } from "vitest";
import {
  activeVisitWhere,
  defaultParkingWindow,
  getParkingAssignmentDisabledReasonKeys,
  isActiveVisit,
  isUpcomingInvitation,
  roundUpToNextQuarterHour,
  upcomingInvitationWhere,
  validateParkingWindow,
} from "@/lib/visit-predicates";

describe("shared parking visit predicates", () => {
  it("recognizes current checked-in visits, including arrivals before the requested parking window", () => {
    expect(isActiveVisit("CHECKED_IN", null)).toBe(true);
    expect(isActiveVisit("OVERSTAYED", null)).toBe(true);
    expect(isActiveVisit("CHECKED_OUT", null)).toBe(false);
    expect(isActiveVisit("CHECKED_IN", new Date())).toBe(false);

    const query = activeVisitWhere();
    expect(query.status).toEqual({ in: ["CHECKED_IN", "OVERSTAYED"] });
    expect(query.checkOut).toEqual({ is: null });
  });

  it("recognizes a same-day pending invitation as upcoming even when its date is earlier than now", () => {
    const now = new Date(2026, 11, 3, 14, 5);
    const scheduledDate = new Date(2026, 11, 3, 7, 40);

    expect(isUpcomingInvitation("PENDING", scheduledDate, now)).toBe(true);
    expect(isUpcomingInvitation("COMPLETED", scheduledDate, now)).toBe(false);
    expect(upcomingInvitationWhere(now).scheduledDate).toEqual({
      gte: new Date(2026, 11, 3, 0, 0),
    });
  });

  it("validates the requested window against order and visit times", () => {
    const from = new Date(2026, 11, 3, 14, 0);
    const until = new Date(2026, 11, 3, 16, 0);
    const arrivalAt = new Date(2026, 11, 3, 13, 10);
    const expectedDepartureAt = new Date(2026, 11, 3, 17, 0);

    expect(validateParkingWindow(from, until, { arrivalAt, expectedDepartureAt })).toEqual({
      from: null,
      until: null,
    });
    expect(validateParkingWindow(from, new Date(2026, 11, 3, 17, 15), { arrivalAt, expectedDepartureAt }).until)
      .toBe("End time must not be after the expected departure.");
    expect(validateParkingWindow(from, new Date(2026, 11, 3, 14, 15), { arrivalAt: new Date(2026, 11, 3, 14, 30) }).until)
      .toBe("End time must be after the visit arrival.");
    expect(validateParkingWindow(from, until, { arrivalAt: new Date(2026, 11, 3, 14, 30) })).toEqual({
      from: null,
      until: null,
    });
    expect(validateParkingWindow(until, from).until).toBe("End time must be after start time.");
  });

  it("explains disabled assignment prerequisites and unlocks when all are satisfied", () => {
    expect(getParkingAssignmentDisabledReasonKeys({
      loading: false,
      hasWindow: true,
      hasVehicle: false,
      hasVisit: false,
      fromError: null,
      untilError: null,
      hasCapacity: true,
      hasCompatibleSpace: true,
    })).toEqual(["vehicle"]);

    expect(getParkingAssignmentDisabledReasonKeys({
      loading: false,
      hasWindow: true,
      hasVehicle: true,
      hasVisit: false,
      fromError: null,
      untilError: null,
      hasCapacity: true,
      hasCompatibleSpace: true,
    })).toEqual(["visit"]);

    expect(getParkingAssignmentDisabledReasonKeys({
      loading: false,
      hasWindow: true,
      hasVehicle: true,
      hasVisit: true,
      fromError: null,
      untilError: null,
      hasCapacity: true,
      hasCompatibleSpace: true,
    })).toEqual([]);
  });

  it("rounds the default start up to a quarter-hour and keeps a two-hour window", () => {
    const now = new Date(2026, 11, 3, 14, 5, 47);
    const window = defaultParkingWindow(now);

    expect(roundUpToNextQuarterHour(now)).toEqual(new Date(2026, 11, 3, 14, 15));
    expect(roundUpToNextQuarterHour(new Date(2026, 11, 3, 14, 15, 47)))
      .toEqual(new Date(2026, 11, 3, 14, 30));
    expect(window.from).toEqual(new Date(2026, 11, 3, 14, 15));
    expect(window.until).toEqual(new Date(2026, 11, 3, 16, 15));
  });
});
