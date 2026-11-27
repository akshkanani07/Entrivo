"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import {
  Check,
  Menu,
  Plus,
  Search,
  UserCircle,
} from "lucide-react";
import { CurrentUser } from "@/types";
import { QRScannerModal } from "@/components/visitor/QRScannerModal";
import { NotificationBell } from "@/components/notifications/NotificationBell";
import { CommandPalette } from "@/components/search/CommandPalette";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import type { ThemePreference } from "@/lib/theme";
import { clearOfflineStorage } from "@/lib/offline-db";
import { Button, IconButton } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Dialog } from "@/components/ui/Dialog";
import { Dropdown, type DropdownItem } from "@/components/ui/Dropdown";
import { toast } from "sonner";

interface HeaderProps {
  currentUser?: CurrentUser | null;
  themePreference: ThemePreference;
  onToggleMobileMenu?: () => void;
}

const TITLE_BY_PREFIX: Array<[string, string]> = [
  ["/invitations/series", "titleInvitationSeries"],
  ["/invitations/group", "titleGroupInvitations"],
  ["/invitations/bulk", "titleBulkInvitations"],
  ["/invitations/new", "titleNewInvitation"],
  ["/invitations", "titleInvitations"],
  ["/desk/self-checkins", "titleSelfCheckinQueue"],
  ["/visitors/new", "titleNewWalkin"],
  ["/visitors", "titleVisitors"],
  ["/notifications", "titleNotifications"],
  ["/security", "titleSecurityGate"],
  ["/muster", "titleEmergencyMuster"],
  ["/preregistrations", "titlePreregistrationReview"],
  ["/deliveries", "titleDeliveries"],
  ["/parking", "titleParking"],
  ["/meeting-rooms", "titleMeetingRooms"],
  ["/contractors", "titleContractors"],
  ["/documents", "titleDocuments"],
  ["/analytics", "titleAnalytics"],
  ["/reports", "titleReports"],
  ["/feedback", "titleFeedbackInbox"],
  ["/employees", "titleHostEmployees"],
  ["/organization", "titleOrganization"],
  ["/self-checkin/points", "titleSelfCheckinPoints"],
  ["/integrations", "titleIntegrations"],
  ["/audit-logs", "titleAuditTrail"],
  ["/settings", "titleSettings"],
  ["/approvals", "titleApprovals"],
  ["/checkin", "titleCheckinDesk"],
];

function getPageTitle(pathname: string) {
  if (pathname === "/") return "titleDashboard";
  return TITLE_BY_PREFIX.find(([prefix]) => pathname === prefix || pathname.startsWith(`${prefix}/`))?.[1] || "titleEntrivo";
}

export function Header({ currentUser, themePreference, onToggleMobileMenu }: HeaderProps) {
  const t = useTranslations("nav");
  const router = useRouter();
  const pathname = usePathname();
  const locale = useLocale();
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [languageDialogOpen, setLanguageDialogOpen] = useState(false);
  const [savingLanguage, setSavingLanguage] = useState(false);
  const [orgTime, setOrgTime] = useState("");

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setIsCommandPaletteOpen((open) => !open);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  useEffect(() => {
    const openLanguagePicker = () => setLanguageDialogOpen(true);
    window.addEventListener("entrivo:open-language-picker", openLanguagePicker);
    return () =>
      window.removeEventListener(
        "entrivo:open-language-picker",
        openLanguagePicker
      );
  }, []);

  useEffect(() => {
    const timeZone = currentUser?.timeZone || "UTC";
    const update = () => {
      const now = new Date();
      setOrgTime(
        new Intl.DateTimeFormat(locale, {
          timeZone,
          weekday: "short",
          month: "short",
          day: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        }).format(now)
      );
    };
    update();
    const interval = window.setInterval(update, 60_000);
    return () => window.clearInterval(interval);
  }, [currentUser?.timeZone, locale]);

  const handleVerifiedQR = (data: { invitationId: string }) => router.push(`/checkin?token=${data.invitationId}`);

  const handleLogout = async () => {
    await clearOfflineStorage();
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  };

  const handleLanguageChange = async (nextLocale: "en" | "gu" | "hi") => {
    if (nextLocale === locale) {
      setLanguageDialogOpen(false);
      return;
    }

    setSavingLanguage(true);
    try {
      const response = await fetch("/api/locale", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ locale: nextLocale }),
      });
      const payload: unknown = await response.json().catch(() => null);
      if (
        !response.ok ||
        payload === null ||
        typeof payload !== "object" ||
        !("success" in payload) ||
        payload.success !== true
      ) {
        throw new Error("Unable to save locale preference.");
      }

      setLanguageDialogOpen(false);
      router.refresh();
    } catch {
      toast.error(t("languageSaveFailed"));
    } finally {
      setSavingLanguage(false);
    }
  };

  const newMenuItems: DropdownItem[] = [
    { id: "walkin", label: t("newWalkin"), onSelect: () => router.push("/visitors/new") },
    { id: "scan", label: t("scanQr"), onSelect: () => setIsScannerOpen(true) },
    { id: "invitation", label: t("newInvitation"), onSelect: () => router.push("/invitations/new") },
  ];
  const userMenuItems: DropdownItem[] = [
    { id: "profile", label: t("profile"), onSelect: () => router.push("/settings") },
    { id: "language", label: t("language"), onSelect: () => setLanguageDialogOpen(true) },
    { id: "logout", label: t("logOut"), onSelect: () => void handleLogout(), danger: true },
  ];
  const languageOptions = [
    { locale: "en" as const, label: t("languageEnglish") },
    { locale: "gu" as const, label: t("languageGujarati") },
    { locale: "hi" as const, label: t("languageHindi") },
  ];

  const pageTitles: Record<string, string> = {
    titleDashboard: t("titleDashboard"),
    titleInvitationSeries: t("titleInvitationSeries"),
    titleGroupInvitations: t("titleGroupInvitations"),
    titleBulkInvitations: t("titleBulkInvitations"),
    titleNewInvitation: t("titleNewInvitation"),
    titleInvitations: t("titleInvitations"),
    titleSelfCheckinQueue: t("titleSelfCheckinQueue"),
    titleNewWalkin: t("titleNewWalkin"),
    titleVisitors: t("titleVisitors"),
    titleNotifications: t("titleNotifications"),
    titleSecurityGate: t("titleSecurityGate"),
    titleEmergencyMuster: t("titleEmergencyMuster"),
    titlePreregistrationReview: t("titlePreregistrationReview"),
    titleDeliveries: t("titleDeliveries"),
    titleParking: t("titleParking"),
    titleMeetingRooms: t("titleMeetingRooms"),
    titleContractors: t("titleContractors"),
    titleDocuments: t("titleDocuments"),
    titleAnalytics: t("titleAnalytics"),
    titleReports: t("titleReports"),
    titleFeedbackInbox: t("titleFeedbackInbox"),
    titleHostEmployees: t("titleHostEmployees"),
    titleOrganization: t("titleOrganization"),
    titleSelfCheckinPoints: t("titleSelfCheckinPoints"),
    titleIntegrations: t("titleIntegrations"),
    titleAuditTrail: t("titleAuditTrail"),
    titleSettings: t("titleSettings"),
    titleApprovals: t("titleApprovals"),
    titleCheckinDesk: t("titleCheckinDesk"),
    titleEntrivo: t("titleEntrivo"),
  };
  const title = pageTitles[getPageTitle(pathname)] || t("titleEntrivo");

  return (
    <>
      <header
        role="banner"
        className="glass-toolbar sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-2 border-b px-3 sm:gap-3 sm:px-6"
      >
        <div className="flex min-w-0 items-center gap-2">
          <IconButton
            onClick={onToggleMobileMenu}
            label={t("openMobileNavigation")}
            variant="secondary"
            size="touch"
            className="md:hidden"
          >
            <Menu aria-hidden="true" className="h-5 w-5" />
          </IconButton>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-text sm:text-base">{title}</p>
            {pathname !== "/" && (
              <p className="hidden truncate text-xs text-text-muted sm:block">
                {currentUser?.organizationName || t("titleEntrivo")}
              </p>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          <Button
            type="button"
            variant="secondary"
            size="md"
            onClick={() => setIsCommandPaletteOpen(true)}
            className="hidden min-w-0 justify-start text-text-muted sm:inline-flex lg:w-64"
          >
            <Search aria-hidden="true" className="h-4 w-4 shrink-0" />
            <span className="truncate">{t("search")}</span>
            <kbd className="ml-auto rounded-sm bg-surface/50 px-1.5 py-0.5 text-xs text-text-muted">
              Ctrl+K
            </kbd>
          </Button>
          <IconButton
            onClick={() => setIsCommandPaletteOpen(true)}
            label={t("search")}
            variant="secondary"
            size="touch"
            className="sm:hidden"
          >
            <Search aria-hidden="true" className="h-5 w-5" />
          </IconButton>
          <div className="hidden lg:block">
            <Badge tone="neutral" className="whitespace-nowrap">
              {orgTime || t("loadingLocalTime")}
            </Badge>
          </div>
          <NotificationBell />
          <ThemeToggle initialTheme={themePreference} />
          <div className="hidden sm:block">
            <Dropdown
              label={t("new")}
              trigger={
                <>
                  <Plus aria-hidden="true" className="h-4 w-4" />
                  {t("new")}
                </>
              }
              items={newMenuItems}
              variant="primary"
            />
          </div>
          <Dropdown
            label={t("userMenu")}
            trigger={
              currentUser?.name ? (
                <span className="flex h-8 w-8 items-center justify-center rounded-pill bg-brand/10 text-sm font-bold text-brand-fg">
                  {currentUser.name.charAt(0)}
                </span>
              ) : (
                <UserCircle aria-hidden="true" className="h-5 w-5" />
              )
            }
            items={userMenuItems}
            variant="ghost"
            triggerClassName="h-10 w-10 !gap-0 !px-0 rounded-pill ring-1 ring-brand-fg/20"
            showChevron={false}
          />
        </div>
      </header>

      <Dialog
        open={languageDialogOpen}
        onClose={() => setLanguageDialogOpen(false)}
        title={t("language")}
        description={t("languagePickerDescription")}
        closeLabel={t("closeMenu")}
        closeDisabled={savingLanguage}
      >
        <div className="grid gap-2">
          {languageOptions.map((option) => (
            <Button
              key={option.locale}
              type="button"
              variant={locale === option.locale ? "primary" : "secondary"}
              size="touch"
              aria-pressed={locale === option.locale}
              disabled={savingLanguage}
              onClick={() => void handleLanguageChange(option.locale)}
              className="w-full justify-between"
            >
              <span>{option.label}</span>
              {locale === option.locale && <Check aria-hidden="true" className="h-5 w-5" />}
            </Button>
          ))}
        </div>
      </Dialog>
      <QRScannerModal isOpen={isScannerOpen} onClose={() => setIsScannerOpen(false)} onVerified={handleVerifiedQR} />
      <CommandPalette isOpen={isCommandPaletteOpen} onClose={() => setIsCommandPaletteOpen(false)} currentUser={currentUser} />
    </>
  );
}
