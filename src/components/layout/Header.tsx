"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import {
  Check,
  Globe2,
  Menu,
  Plus,
  Search,
  UserCircle,
} from "lucide-react";
import { CurrentUser } from "@/types";
import { QRScannerModal } from "@/components/visitor/QRScannerModal";
import { NotificationBell } from "@/components/notifications/NotificationBell";
import { CommandPalette } from "@/components/search/CommandPalette";
import { clearOfflineStorage } from "@/lib/offline-db";
import { Button, IconButton } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { type DropdownItem } from "@/components/ui/Dropdown";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { toast } from "sonner";

interface HeaderProps {
  currentUser?: CurrentUser | null;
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

export function Header({ currentUser, onToggleMobileMenu }: HeaderProps) {
  const t = useTranslations("nav");
  const router = useRouter();
  const pathname = usePathname();
  const locale = useLocale();
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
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
    const openLanguagePicker = () => document.getElementById("language-menu-trigger")?.click();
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
    { id: "language", label: t("language"), onSelect: () => document.getElementById("language-menu-trigger")?.click() },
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
        className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-2 border-b border-divider bg-card px-4 sm:px-6"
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
            size="md"
            className="sm:hidden"
          >
            <Search aria-hidden="true" className="h-5 w-5" />
          </IconButton>
          <div className="hidden lg:block">
            <Badge tone="neutral" className="min-h-8 whitespace-nowrap tabular-nums">
              {orgTime || t("loadingLocalTime")}
            </Badge>
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <IconButton
                id="language-menu-trigger"
                label={t("language")}
                variant="ghost"
                size="md"
                className="h-10 w-10 rounded-lg"
              >
                <Globe2 aria-hidden="true" className="h-5 w-5" />
              </IconButton>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              sideOffset={8}
              className="w-[192px] rounded-xl border border-border bg-popover p-1.5 shadow-lg"
            >
              {languageOptions.map((option) => (
                <DropdownMenuItem
                  key={option.locale}
                  disabled={savingLanguage}
                  onSelect={() => void handleLanguageChange(option.locale)}
                  className="min-h-10 justify-between rounded-lg px-3 text-sm"
                >
                  <span>{option.label}</span>
                  {locale === option.locale && <Check aria-hidden="true" className="h-4 w-4 text-primary" />}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
          <NotificationBell />
          <div className="hidden sm:block">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button type="button" variant="primary" size="md" className="h-10 rounded-lg">
                  <Plus aria-hidden="true" className="h-4 w-4" />
                  {t("new")}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" sideOffset={8} className="w-48 rounded-xl p-1.5">
                {newMenuItems.map((item) => (
                  <DropdownMenuItem
                    key={item.id}
                    disabled={item.disabled}
                    onSelect={item.onSelect}
                    className="min-h-10 rounded-lg"
                  >
                    {item.label}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <IconButton
                label={t("userMenu")}
                variant="ghost"
                size="md"
                className="h-10 w-10 rounded-full p-0 ring-1 ring-border"
              >
                {currentUser?.name ? (
                  <span className="text-sm font-bold text-foreground">{currentUser.name.charAt(0)}</span>
                ) : (
                  <UserCircle aria-hidden="true" className="h-5 w-5" />
                )}
              </IconButton>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" sideOffset={8} className="w-48 rounded-xl p-1.5">
              {userMenuItems.map((item) => (
                <DropdownMenuItem
                  key={item.id}
                  disabled={item.disabled}
                  onSelect={item.onSelect}
                  className={item.danger ? "min-h-10 rounded-lg text-destructive focus:text-destructive" : "min-h-10 rounded-lg"}
                >
                  {item.label}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>

      <QRScannerModal isOpen={isScannerOpen} onClose={() => setIsScannerOpen(false)} onVerified={handleVerifiedQR} />
      <CommandPalette isOpen={isCommandPaletteOpen} onClose={() => setIsCommandPaletteOpen(false)} currentUser={currentUser} />
    </>
  );
}
