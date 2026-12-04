import { describe, expect, it } from "vitest";
import { formatNotificationCount } from "@/lib/dashboard/notification-format";
import { isNavItemActive } from "@/components/layout/navigation";

describe("dashboard shell formatting", () => {
  it("caps notification counts at 99+", () => {
    expect(formatNotificationCount(27)).toBe("27");
    expect(formatNotificationCount(99)).toBe("99");
    expect(formatNotificationCount(100)).toBe("99+");
  });

  it("matches only the current sidebar route and descendants", () => {
    expect(isNavItemActive("/visitors", "/visitors")).toBe(true);
    expect(isNavItemActive("/visitors/abc", "/visitors")).toBe(true);
    expect(isNavItemActive("/visitors-new", "/visitors")).toBe(false);
    expect(isNavItemActive("/", "/")).toBe(true);
    expect(isNavItemActive("/checkin", "/")).toBe(false);
  });
});
