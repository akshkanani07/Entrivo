import { describe, expect, it } from "vitest";
import { paginateTableRows, sortTableRows } from "@/lib/data-table-logic";
import { maskIdNumber } from "@/lib/preregistration";
import { parseVisitorListFilters, serializeVisitorListFilters } from "@/lib/visitor-list-state";
import { getVisitorActionAvailability, getVisitorStatusTone } from "@/lib/visitor-status";

describe("visitor UI state and table logic", () => {
  it("round trips visitor filter state through URL parameters", () => {
    const encoded = serializeVisitorListFilters({ q: "Asha", status: "INSIDE", type: "Contractor", host: "Mina Shah", from: "2026-12-01", to: "2026-12-03" }, "page=4&pageSize=25");
    expect(parseVisitorListFilters(encoded)).toEqual({ q: "Asha", status: "INSIDE", type: "Contractor", host: "Mina Shah", from: "2026-12-01", to: "2026-12-03" });
    expect(new URLSearchParams(encoded).get("page")).toBe("1");
  });

  it("sorts and paginates client-side rows deterministically", () => {
    const rows = [{ name: "Zed" }, { name: "Asha" }, { name: "Mina" }];
    const sorted = sortTableRows(rows, (row) => row.name, "asc");
    expect(sorted.map((row) => row.name)).toEqual(["Asha", "Mina", "Zed"]);
    expect(paginateTableRows(sorted, 2, 2)).toEqual([{ name: "Zed" }]);
  });

  it("maps visitor status semantics consistently", () => {
    expect(getVisitorStatusTone("CHECKED_IN")).toBe("success");
    expect(getVisitorStatusTone("CHECKED_OUT")).toBe("neutral");
    expect(getVisitorStatusTone("EXPECTED")).toBe("info");
    expect(getVisitorStatusTone("PENDING")).toBe("warning");
    expect(getVisitorStatusTone("WATCHLISTED")).toBe("danger");
    expect(getVisitorStatusTone("OVERSTAY")).toBe("danger");
  });

  it("gates actions by permission and current visitor state", () => {
    const readOnly = getVisitorActionAvailability({ canManage: false, canInvite: false, canDelete: false, canManageBlacklist: false, isInside: false, hasActiveCheckIn: false });
    expect(readOnly).toMatchObject({ checkIn: false, checkOut: false, invite: false, printBadge: false, toggleWatchlist: false, toggleVendor: false, delete: false, profile: true, quickView: true });
    const managerInside = getVisitorActionAvailability({ canManage: true, canInvite: true, canDelete: true, canManageBlacklist: true, isInside: true, hasActiveCheckIn: true });
    expect(managerInside).toMatchObject({ checkIn: false, checkOut: true, invite: true, printBadge: true, toggleWatchlist: true, toggleVendor: true, delete: true });
    const managerOutside = getVisitorActionAvailability({ canManage: true, canInvite: false, canDelete: false, canManageBlacklist: false, isInside: false, hasActiveCheckIn: false });
    expect(managerOutside.checkIn).toBe(true);
    expect(managerOutside.checkOut).toBe(false);
  });

  it("keeps ID values masked before display", () => {
    expect(maskIdNumber("1234 5678 9012")).toBe("XXXX-XXXX-9012");
  });
});
