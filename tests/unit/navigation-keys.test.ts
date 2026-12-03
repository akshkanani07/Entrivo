import { describe, expect, it } from "vitest";
import {
  getAllowedNavGroups,
  getNavigationItemKey,
  type NavGroup,
} from "@/components/layout/navigation";
import type { CurrentUser, UserRole } from "@/types";

const roles: UserRole[] = [
  "SUPER_ADMIN",
  "ORG_ADMIN",
  "RECEPTIONIST",
  "SECURITY_GUARD",
  "EMPLOYEE",
];

function unique(values: string[]) {
  return new Set(values).size === values.length;
}

function makeUser(role: UserRole): CurrentUser {
  return {
    id: "test-user",
    email: "",
    name: "",
    role,
  };
}

function getRenderedListKeys(group: NavGroup) {
  return group.items.map((item) =>
    getNavigationItemKey(group.storageKey, item.labelKey, item.href)
  );
}

describe("role navigation keys", () => {
  it.each(roles)("uses unique keys for all rendered navigation lists for %s", (role) => {
    const groups = getAllowedNavGroups(makeUser(role));
    const groupKeys = groups.map((group) => group.storageKey);

    expect(unique(groupKeys)).toBe(true);

    for (const group of groups) {
      const itemKeys = getRenderedListKeys(group);
      expect(unique(itemKeys)).toBe(true);

      for (const item of group.items) {
        const subItemKeys = (item.subItems ?? []).map((subItem) =>
          getNavigationItemKey(group.storageKey, subItem.labelKey, subItem.href)
        );
        expect(unique(subItemKeys)).toBe(true);
      }
    }
  });

  it("distinguishes intentional dashboard actions that share a route", () => {
    const sharedRouteKeys = [
      getNavigationItemKey("admin-dashboard-quick-actions", "checkin-desk", "/checkin"),
      getNavigationItemKey("admin-dashboard-quick-actions", "scan-qr", "/checkin"),
    ];

    expect(unique(sharedRouteKeys)).toBe(true);
  });
});
