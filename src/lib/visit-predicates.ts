import type { Prisma } from "@prisma/client";

export const ACTIVE_VISIT_STATUSES = ["CHECKED_IN", "OVERSTAYED"] as const;
export const UPCOMING_INVITATION_STATUSES = ["PENDING", "APPROVED"] as const;

export function isActiveVisit(
  status: string | null | undefined,
  checkedOutAt: Date | string | null | undefined
): boolean {
  return ACTIVE_VISIT_STATUSES.some((activeStatus) => activeStatus === status) && checkedOutAt == null;
}

export function activeVisitWhere(): Prisma.CheckInWhereInput {
  return {
    status: { in: [...ACTIVE_VISIT_STATUSES] },
    deletedAt: null,
    checkOut: { is: null },
  };
}

export function isUpcomingInvitation(
  status: string | null | undefined,
  scheduledDate: Date,
  now: Date
): boolean {
  return UPCOMING_INVITATION_STATUSES.some((upcomingStatus) => upcomingStatus === status) &&
    scheduledDate >= new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

export function upcomingInvitationWhere(now: Date): Prisma.InvitationWhereInput {
  return {
    status: { in: [...UPCOMING_INVITATION_STATUSES] },
    deletedAt: null,
    scheduledDate: { gte: new Date(now.getFullYear(), now.getMonth(), now.getDate()) },
  };
}

export interface ParkingWindowErrors {
  from: string | null;
  until: string | null;
}

export type ParkingAssignmentDisabledReason =
  | "loading"
  | "window-loading"
  | "vehicle"
  | "visit"
  | "from"
  | "until"
  | "capacity"
  | "space";

export function getParkingAssignmentDisabledReasonKeys(input: {
  loading: boolean;
  hasWindow: boolean;
  hasVehicle: boolean;
  hasVisit: boolean;
  fromError: string | null;
  untilError: string | null;
  hasCapacity: boolean;
  hasCompatibleSpace: boolean;
}): ParkingAssignmentDisabledReason[] {
  const reasons: ParkingAssignmentDisabledReason[] = [];
  if (input.loading) reasons.push("loading");
  if (!input.hasWindow) reasons.push("window-loading");
  if (!input.hasVehicle) reasons.push("vehicle");
  if (input.hasVehicle && !input.hasVisit) reasons.push("visit");
  if (input.fromError) reasons.push("from");
  if (input.untilError) reasons.push("until");
  if (!input.hasCapacity) reasons.push("capacity");
  else if (!input.hasCompatibleSpace) reasons.push("space");
  return reasons;
}

export function validateParkingWindow(
  from: Date,
  until: Date,
  visit?: { arrivalAt?: Date | null; expectedDepartureAt?: Date | null },
  messages: {
    invalidDate: string;
    untilAfterFrom: string;
    windowBeforeArrival: string;
    windowAfterDeparture: string;
  } = {
    invalidDate: "Choose a valid date and time.",
    untilAfterFrom: "End time must be after start time.",
    windowBeforeArrival: "End time must be after the visit arrival.",
    windowAfterDeparture: "End time must not be after the expected departure.",
  }
): ParkingWindowErrors {
  if (!Number.isFinite(from.getTime()) || !Number.isFinite(until.getTime())) {
    return { from: Number.isFinite(from.getTime()) ? null : messages.invalidDate, until: Number.isFinite(until.getTime()) ? null : messages.invalidDate };
  }

  const errors: ParkingWindowErrors = { from: null, until: null };
  if (until <= from) errors.until = messages.untilAfterFrom;
  else if (visit?.arrivalAt && until <= visit.arrivalAt) errors.until = messages.windowBeforeArrival;
  else if (visit?.expectedDepartureAt && until > visit.expectedDepartureAt) errors.until = messages.windowAfterDeparture;
  return errors;
}

export function roundUpToNextQuarterHour(value: Date): Date {
  const interval = 15 * 60 * 1000;
  return new Date(Math.ceil(value.getTime() / interval) * interval);
}

export function defaultParkingWindow(now: Date): { from: Date; until: Date } {
  const from = roundUpToNextQuarterHour(now);
  return { from, until: new Date(from.getTime() + 2 * 60 * 60 * 1000) };
}
