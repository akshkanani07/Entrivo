import { createElement } from "react";
import type * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { AuthLayout } from "@/components/auth/AuthLayout";
import { Header } from "@/components/layout/Header";
import { Sidebar } from "@/components/layout/Sidebar";
import { QuickActions } from "@/components/dashboard/DashboardSections";
import { QrCode } from "lucide-react";

vi.mock("next-intl", () => ({
  useLocale: () => "en",
  useTranslations: () => (key: string) => key,
}));

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

vi.mock("@/components/layout/navigation", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/components/layout/navigation")>();
  return {
    ...actual,
    getAllowedNavGroups: () => [
      {
        labelKey: "groupOverview",
        storageKey: "Overview",
        items: [
          {
            labelKey: "itemDashboard",
            href: "/",
            icon: () => null,
          },
        ],
      },
    ],
  };
});

function renderWithoutTooltipProvider(element: React.ReactElement) {
  return renderToStaticMarkup(element);
}

describe("shared components without an external TooltipProvider", () => {
  it("renders a collapsed sidebar", () => {
    expect(() =>
      renderWithoutTooltipProvider(
        createElement(Sidebar, { defaultCollapsed: true })
      )
    ).not.toThrow();
  });

  it("renders the topbar", () => {
    expect(() =>
      renderWithoutTooltipProvider(createElement(Header, {}))
    ).not.toThrow();
  });

  it("renders the auth layout", () => {
    const authLayoutProps: React.ComponentProps<typeof AuthLayout> = {
      title: "Sign in",
      children: createElement("form"),
    };
    expect(() =>
      renderWithoutTooltipProvider(createElement(AuthLayout, authLayoutProps))
    ).not.toThrow();
  });

  it("keeps intentional quick actions with the same route uniquely keyed", () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);
    try {
      const markup = renderWithoutTooltipProvider(
        createElement(QuickActions, {
          groupId: "admin-dashboard-quick-actions",
          actions: [
            { id: "checkin-desk", label: "Check-in desk", href: "/checkin", icon: QrCode },
            { id: "scan-qr", label: "Scan QR", href: "/checkin", icon: QrCode },
          ],
        })
      );

      expect(markup.match(/href="\/checkin"/g)).toHaveLength(2);
      expect(consoleError).not.toHaveBeenCalled();
    } finally {
      consoleError.mockRestore();
    }
  });
});
