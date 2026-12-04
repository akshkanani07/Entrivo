"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { Bell, Check, ExternalLink, CheckCircle2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { z } from "zod";
import { useLocale, useTranslations } from "next-intl";
import { IconButton, Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { EmptyState, Skeleton } from "@/components/ui/Feedback";
import { formatNotificationCount } from "@/lib/dashboard/notification-format";

const notificationItemSchema = z.object({
  id: z.string(),
  channel: z.string(),
  event: z.string(),
  title: z.string(),
  body: z.string(),
  data: z
    .object({ url: z.string().optional(), qrPassUrl: z.string().optional() })
    .nullable()
    .catch(null),
  readAt: z.string().nullable(),
  createdAt: z.string(),
});
const notificationResponseSchema = z.object({
  success: z.literal(true),
  data: z.array(notificationItemSchema),
});

interface NotificationItem {
  id: string;
  channel: string;
  event: string;
  title: string;
  body: string;
  data: { url?: string; qrPassUrl?: string } | null;
  readAt: string | null;
  createdAt: string;
}

export function NotificationBell() {
  const router = useRouter();
  const locale = useLocale();
  const t = useTranslations("notifications");
  const [unreadCount, setUnreadCount] = useState(0);
  const [isOpen, setIsOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const unreadControllerRef = useRef<AbortController | null>(null);
  const recentControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const fetchUnreadCount = async () => {
      if (document.visibilityState !== "visible" || unreadControllerRef.current) return;
      const controller = new AbortController();
      unreadControllerRef.current = controller;
      try {
        const response = await fetch("/api/notifications/unread-count", {
          cache: "no-store",
          signal: controller.signal,
        });
        if (!response.ok) return;
        const payload: unknown = await response.json();
        if (
          !controller.signal.aborted &&
          payload !== null &&
          typeof payload === "object" &&
          "success" in payload &&
          payload.success === true &&
          "count" in payload &&
          typeof payload.count === "number"
        ) {
          setUnreadCount(payload.count);
        }
      } catch {
        if (!controller.signal.aborted) return;
      } finally {
        if (unreadControllerRef.current === controller) unreadControllerRef.current = null;
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        unreadControllerRef.current?.abort();
        unreadControllerRef.current = null;
      } else {
        void fetchUnreadCount();
      }
    };
    void fetchUnreadCount();
    const interval = window.setInterval(() => void fetchUnreadCount(), 15_000);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      unreadControllerRef.current?.abort();
      unreadControllerRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!isOpen) {
      recentControllerRef.current?.abort();
      recentControllerRef.current = null;
      return;
    }

    const controller = new AbortController();
    recentControllerRef.current?.abort();
    recentControllerRef.current = controller;
    setLoading(true);
    const fetchRecent = async () => {
      try {
        const response = await fetch("/api/notifications?limit=8", {
          cache: "no-store",
          signal: controller.signal,
        });
        if (!response.ok) return;
        const payload: unknown = await response.json();
        const parsed = notificationResponseSchema.safeParse(payload);
        if (!controller.signal.aborted && parsed.success) setNotifications(parsed.data.data);
      } catch {
        if (!controller.signal.aborted) return;
      } finally {
        if (recentControllerRef.current === controller) {
          recentControllerRef.current = null;
          setLoading(false);
        }
      }
    };
    void fetchRecent();
    return () => {
      controller.abort();
      if (recentControllerRef.current === controller) recentControllerRef.current = null;
    };
  }, [isOpen]);

  // Click outside to close
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isOpen]);

  const handleMarkAsRead = async (id: string, url?: string) => {
    try {
      await fetch("/api/notifications/read", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, readAt: new Date().toISOString() } : n))
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
      if (url) {
        setIsOpen(false);
        router.push(url);
      }
    } catch {}
  };

  const handleMarkAllRead = async () => {
    try {
      await fetch("/api/notifications/read", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ all: true }),
      });
      setNotifications((prev) =>
        prev.map((n) => ({ ...n, readAt: new Date().toISOString() }))
      );
      setUnreadCount(0);
    } catch {}
  };

  const channelLabels: Record<string, string> = {
    WEB_PUSH: t("channelWebPush"),
    EMAIL: t("channelEmail"),
    SLACK: t("channelSlack"),
    TEAMS: t("channelTeams"),
  };

  return (
    <div className="relative" ref={menuRef}>
      <IconButton
        ref={triggerRef}
        onClick={() => setIsOpen(!isOpen)}
        label={
          unreadCount > 0
            ? t("unreadAccessible", { count: unreadCount })
            : t("title")
        }
        variant="secondary"
        size="md"
        aria-expanded={isOpen}
        aria-haspopup="dialog"
        className="relative"
      >
        <Bell aria-hidden="true" className="h-5 w-5" />
        {unreadCount > 0 && (
          <Badge tone="danger" className="absolute -right-1 -top-1 min-h-5 min-w-5 justify-center px-1 py-0 text-[10px] leading-4 motion-safe:animate-pulse">
            {formatNotificationCount(unreadCount)}
          </Badge>
        )}
      </IconButton>

      {isOpen && (
        <Card
          role="dialog"
          aria-label={t("title")}
          className="absolute right-0 z-50 mt-2 w-[min(24rem,calc(100vw-1.5rem))] overflow-hidden shadow-lg"
        >
          <div className="flex items-center justify-between gap-2 border-b border-border p-3.5">
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold text-text">{t("title")}</span>
              {unreadCount > 0 && (
                <Badge tone="danger">{t("unreadCount", { count: unreadCount })}</Badge>
              )}
            </div>
            {unreadCount > 0 && (
              <Button
                type="button"
                onClick={handleMarkAllRead}
                variant="ghost"
                size="sm"
                className="shrink-0"
              >
                <Check aria-hidden="true" className="h-4 w-4" /> {t("markAllRead")}
              </Button>
            )}
          </div>

          <div className="max-h-[min(24rem,60vh)] divide-y divide-border overflow-y-auto">
            {loading && notifications.length === 0 ? (
              <div role="status" aria-label={t("loading")} className="space-y-3 p-5">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-3/4" />
              </div>
            ) : notifications.length === 0 ? (
              <EmptyState
                title={t("emptyTitle")}
                description={t("emptyDescription")}
                icon={<CheckCircle2 aria-hidden="true" className="h-8 w-8" />}
                className="py-8"
              />
            ) : (
              notifications.map((n) => {
                const isUnread = !n.readAt;
                const targetUrl = n.data?.url || n.data?.qrPassUrl;
                return (
                  <Button
                    key={n.id}
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => handleMarkAsRead(n.id, targetUrl)}
                    className={`block h-auto w-full justify-start rounded-none p-3 text-left whitespace-normal motion-safe:transition-colors hover:bg-surface-hover focus-visible:ring-inset ${
                      isUnread ? "bg-brand/5" : "bg-surface"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <Badge tone={n.channel === "WEB_PUSH" ? "info" : "neutral"}>
                        {channelLabels[n.channel] || t("channelOther")}
                      </Badge>
                      <span className="text-xs text-text-muted">
                        {new Date(n.createdAt).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" })}
                      </span>
                    </div>

                    <span className="mt-1 block text-sm font-semibold text-text">
                      {n.title}
                    </span>
                    <span className="mt-0.5 line-clamp-2 block text-sm leading-6 text-text-muted">
                      {n.body}
                    </span>
                  </Button>
                );
              })
            )}
          </div>

          <div className="border-t border-border bg-surface-secondary p-2.5 text-center">
            <Link
              href="/notifications"
              onClick={() => setIsOpen(false)}
              className="inline-flex min-h-11 items-center gap-1 rounded-control px-3 text-sm font-semibold text-brand-fg motion-safe:transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
            >
              {t("openCenter")} <ExternalLink aria-hidden="true" className="h-4 w-4" />
            </Link>
          </div>
        </Card>
      )}
    </div>
  );
}

