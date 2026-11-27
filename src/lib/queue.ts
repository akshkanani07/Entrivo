import "server-only";
import { Queue } from "bullmq";
import Redis from "ioredis";
import { prisma } from "./db";
import { logger } from "./logger";
import { debugTiming } from "./debug-timing";
import type { EmailJobData } from "@/services/jobs/email.job";
import type { CalendarJobData } from "@/services/jobs/calendar.job";
import type { ReportJobData } from "@/services/jobs/report.job";
import type { WebhookJobData } from "@/services/jobs/webhook.job";
import type { NotificationJobData } from "@/services/notifications/types";

const REDIS_URL = process.env.REDIS_URL || "redis://localhost:6379";

interface RedisConnectionState {
  client: Redis | null;
  connecting: Promise<Redis | null> | null;
  retryAfter: number;
}

interface EntrivoRedisState {
  request: RedisConnectionState;
  queue: RedisConnectionState;
  warningLogged: boolean;
}

const globalForRedis = globalThis as typeof globalThis & {
  __entrivoRedisState?: EntrivoRedisState;
};

const redisState =
  globalForRedis.__entrivoRedisState ??
  (globalForRedis.__entrivoRedisState = {
    request: { client: null, connecting: null, retryAfter: 0 },
    queue: { client: null, connecting: null, retryAfter: 0 },
    warningLogged: false,
  });

const RETRY_COOLDOWN_MS = 15_000;

function warnRedisUnavailable(): void {
  if (redisState.warningLogged) return;
  redisState.warningLogged = true;
  logger.warn("Redis unavailable; using in-memory/no-cache fallback.");
}

async function connectRedis(
  state: RedisConnectionState,
  maxRetriesPerRequest: number | null
): Promise<Redis | null> {
  if (process.env.REDIS_AVAILABLE === "false") {
    warnRedisUnavailable();
    return null;
  }
  if (state.client?.status === "ready") return state.client;
  if (state.connecting) return state.connecting;
  if (Date.now() < state.retryAfter) return null;

  const startedAt = performance.now();
  const connectionAttempt = (async () => {
    const client = new Redis(REDIS_URL, {
      maxRetriesPerRequest,
      enableReadyCheck: false,
      enableOfflineQueue: false,
      retryStrategy: () => null,
      lazyConnect: true,
      connectTimeout: 500,
      commandTimeout: 500,
    });

    client.on("error", () => {
      if (state.client === client) state.client = null;
      state.retryAfter = Date.now() + RETRY_COOLDOWN_MS;
      warnRedisUnavailable();
    });

    try {
      await client.connect();
      state.client = client;
      state.retryAfter = 0;
      return client;
    } catch {
      state.client = null;
      state.retryAfter = Date.now() + RETRY_COOLDOWN_MS;
      client.disconnect();
      warnRedisUnavailable();
      return null;
    }
  })();

  state.connecting = connectionAttempt;
  try {
    return await connectionAttempt;
  } finally {
    debugTiming("redis.connect", performance.now() - startedAt);
    if (state.connecting === connectionAttempt) state.connecting = null;
  }
}

export async function getRedisConnection(): Promise<Redis | null> {
  return connectRedis(redisState.request, 1);
}

export function getRedisConnectionIfReady(): Redis | null {
  if (process.env.REDIS_AVAILABLE === "false") {
    warnRedisUnavailable();
    return null;
  }
  if (redisState.request.client?.status === "ready") return redisState.request.client;
  if (!redisState.request.connecting && Date.now() >= redisState.request.retryAfter) {
    void connectRedis(redisState.request, 1).catch(() => null);
  }
  return null;
}

async function getQueueRedisConnection(): Promise<Redis | null> {
  return connectRedis(redisState.queue, null);
}

export interface QueueJob<T = unknown> {
  name: string;
  data: T;
  retryCount?: number;
}

const RETRY_DELAYS = [5000, 30000, 120000]; // 5s, 30s, 2m

export class ResilientQueue<T = unknown> {
  public readonly queueName: string;
  private bullQueue: Queue | null = null;
  private processor?: (data: T) => Promise<void>;

  constructor(name: string, defaultProcessor?: (data: T) => Promise<void>) {
    this.queueName = name;
    if (defaultProcessor) {
      this.processor = defaultProcessor;
    }
  }

  process(fn: (data: T) => Promise<void>) {
    this.processor = fn;
  }

  getProcessor() {
    return this.processor;
  }

  async add(jobName: string, data: T, opts?: { attempts?: number; delay?: number }) {
    const connection = await getQueueRedisConnection();
    if (connection) {
      try {
        if (!this.bullQueue) {
          this.bullQueue = new Queue(this.queueName, { connection });
        }
        return await this.bullQueue.add(jobName, data, {
          attempts: opts?.attempts ?? 5,
          backoff: { type: "exponential", delay: 3000 },
          removeOnComplete: true,
          removeOnFail: false, // Keep in failed state for dead-letter inspection
          delay: opts?.delay,
        });
      } catch {
        warnRedisUnavailable();
      }
    }

    // In-process resilient fallback runner with retries
    this.runInProcess(jobName, data, 0);
    return { id: `inproc-${Date.now()}-${Math.random().toString(36).slice(2, 7)}` };
  }

  private runInProcess(jobName: string, data: T, attempt: number) {
    setTimeout(async () => {
      if (!this.processor) return;
      try {
        await this.processor(data);
      } catch (err) {
        logger.error({ queue: this.queueName, attempt: attempt + 1, err }, "[InProcess] Error executing job");
        if (attempt < RETRY_DELAYS.length) {
          const delay = RETRY_DELAYS[attempt];
          logger.info({ queue: this.queueName, attempt: attempt + 1, delayMs: delay }, "[InProcess] Scheduling retry");
          setTimeout(() => this.runInProcess(jobName, data, attempt + 1), delay);
        }
      }
    }, attempt === 0 ? 10 : 0);
  }
}

export const emailQueue = new ResilientQueue<EmailJobData>("email-jobs");
export const notificationQueue = new ResilientQueue<NotificationJobData>("notification-jobs");
export const reportQueue = new ResilientQueue<ReportJobData>("report-jobs");
export const webhookQueue = new ResilientQueue<WebhookJobData>("webhook-jobs");
export const calendarQueue = new ResilientQueue<CalendarJobData>("calendar-sync");
export const feedbackQueue = new ResilientQueue<{
  organizationId: string;
  checkInId: string;
  token: string;
}>("feedback-jobs");
feedbackQueue.process(async (data) => {
  const { processFeedbackJob } = await import("@/services/feedback/feedback.service");
  await processFeedbackJob(data);
});
export const invitationSeriesQueue = new ResilientQueue<{ seriesId: string; organizationId: string }>(
  "invitation-series"
);
export const bulkImportQueue = new ResilientQueue<{ jobId: string; organizationId: string }>(
  "bulk-import"
);

// Auto Checkout Background Worker
export async function runAutoCheckoutWorker(): Promise<{ overstayedCount: number }> {
  try {
    const now = new Date();
    const overdueCheckins = await prisma.checkIn.findMany({
      where: {
        status: "CHECKED_IN",
        expectedCheckout: { lt: now },
        visitor: {
          organization: {
            emergencyEvents: { none: { status: "ACTIVE" } },
          },
        },
      },
      include: {
        visitor: true,
        hostEmployee: { include: { user: true } },
      },
    });

    for (const c of overdueCheckins) {
      await prisma.checkIn.update({
        where: { id: c.id },
        data: { status: "OVERSTAYED" },
      });

      await prisma.securityLog.create({
        data: {
          organizationId: c.visitor?.organizationId || "",
          logType: "VISITOR_OVERSTAYED",
          description: `Visitor ${c.visitor?.name || "Guest"} (Badge: ${c.badgeNumber || ""}) exceeded expected checkout time. Status updated to OVERSTAYED.`,
          severity: "HIGH",
          guardName: "System Worker",
        },
      });

      // Notify host and security staff of visitor overstay
      if (c.visitor?.organizationId) {
        try {
          const { notify } = await import("@/services/notifications/dispatcher");
          const { NotificationEvent } = await import("@/services/notifications/events");
          await notify(NotificationEvent.VISITOR_OVERSTAYED, {
            organizationId: c.visitor.organizationId,
            visitorName: c.visitor.name || "Guest",
            visitorCompany: c.visitor.company || undefined,
            hostName: c.hostEmployee?.user?.name || "Host",
            hostEmail: c.hostEmployee?.user?.email,
            hostUserId: c.hostEmployee?.userId,
            badgeNumber: c.badgeNumber || undefined,
            overstayDuration: "Exceeded scheduled visit duration",
            entityId: `overstay-${c.id}`,
          });
        } catch (notifyErr) {
          logger.error({ err: notifyErr }, "Overstay notification error");
        }
      }
    }

    return { overstayedCount: overdueCheckins.length };
  } catch (error) {
    logger.error({ err: error }, "Auto checkout worker error");
    return { overstayedCount: 0 };
  }
}
