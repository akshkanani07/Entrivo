import "server-only";
import { prisma } from "@/lib/db";
import { debugTiming } from "@/lib/debug-timing";

export type AuditAction =
  | "LOGIN_SUCCESS"
  | "LOGIN_FAILURE"
  | "LOGOUT"
  | "VISITOR_CREATE"
  | "VISITOR_UPDATE"
  | "VISITOR_DELETE"
  | "INVITATION_CREATE"
  | "INVITATION_CANCEL"
  | "INVITATION_RESCHEDULE"
  | "APPROVAL_APPROVED"
  | "APPROVAL_REJECTED"
  | "APPROVAL_ESCALATED"
  | "CHECKIN_SUCCESS"
  | "CHECKOUT_SUCCESS"
  | "DOCUMENT_UPLOAD"
  | "DOCUMENT_VIEW"
  | "DOCUMENT_DOWNLOAD"
  | "DOCUMENT_DELETE"
  | "SETTINGS_CHANGE"
  | "ROLE_CHANGE"
  | "REPORT_EXPORT"
  | "KIOSK_PAIR"
  | "KIOSK_REVOKE"
  | "INTEGRATION_UPDATE"
  | "INTEGRATION_DELETE"
  | "API_KEY_CHANGE"
  | "TERMS_ACCEPTED"
  | "MUSTER_EVENT_STARTED"
  | "MUSTER_BROADCAST_SENT"
  | "MUSTER_ACCOUNTED"
  | "MUSTER_ALL_CLEAR"
  | "MUSTER_REPORT_EXPORT"
  | "MUSTER_VIEW_LIVE"
  | "MUSTER_EVENTS_LISTED"
  | "MUSTER_EVENT_VIEWED"
  | "MUSTER_POINT_CREATED"
  | "MUSTER_POINT_UPDATED"
  | "MUSTER_POINT_DEACTIVATED"
  | "MUSTER_POINTS_LISTED";

export interface AuditParams {
  organizationId?: string | null;
  userId?: string | null;
  action: AuditAction | string;
  entity: string;
  entityId?: string | null;
  details?: Record<string, unknown> | string | null;
  before?: Record<string, unknown> | null;
  after?: Record<string, unknown> | null;
  ipAddress?: string | null;
  userAgent?: string | null;
}

/**
 * Computes a sanitized shallow key-by-key difference between two objects.
 * Omits sensitive keys (passwords, secrets, tokens).
 */
export function computeDiff(
  before: Record<string, unknown> | null | undefined,
  after: Record<string, unknown> | null | undefined
): { before: Record<string, unknown>; after: Record<string, unknown>; changedKeys: string[] } {
  const sensitiveKeys = new Set([
    "password",
    "passwordHash",
    "secret",
    "token",
    "jwt",
    "privateKey",
    "twoFactorSecret",
  ]);

  const b = before || {};
  const a = after || {};
  const allKeys = Array.from(new Set([...Object.keys(b), ...Object.keys(a)]));
  const changedKeys: string[] = [];
  const diffBefore: Record<string, unknown> = {};
  const diffAfter: Record<string, unknown> = {};

  for (const key of allKeys) {
    if (sensitiveKeys.has(key.toLowerCase()) || key.toLowerCase().includes("password")) {
      continue;
    }

    const valB = b[key];
    const valA = a[key];

    // Deep equality comparison via JSON
    const strB =
      typeof valB === "object"
        ? JSON.stringify(valB) ?? String(valB ?? "")
        : String(valB ?? "");
    const strA =
      typeof valA === "object"
        ? JSON.stringify(valA) ?? String(valA ?? "")
        : String(valA ?? "");

    if (strB !== strA) {
      changedKeys.push(key);
      diffBefore[key] = valB ?? null;
      diffAfter[key] = valA ?? null;
    }
  }

  return { before: diffBefore, after: diffAfter, changedKeys };
}

/**
 * Universal Audit Logging Helper.
 * Append-only immutable log entry into the PostgreSQL database.
 * Never throws exceptions that could disrupt main user transactions.
 */
export async function audit(params: AuditParams): Promise<void> {
  const startedAt = performance.now();
  try {
    let finalDetails = params.details;

    // If before and after states are supplied, compute a structured diff
    if (params.before || params.after) {
      const diff = computeDiff(params.before, params.after);
      finalDetails = {
        ...(typeof params.details === "object" && params.details !== null
          ? params.details
          : {}),
        diff: {
          changedKeys: diff.changedKeys,
          before: diff.before,
          after: diff.after,
        },
      };
    }

    let serializedDetails: string | null = null;
    if (finalDetails) {
      serializedDetails =
        typeof finalDetails === "string" ? finalDetails : JSON.stringify(finalDetails);
    }

    await prisma.auditLog.create({
      data: {
        ...(params.organizationId
          ? { organization: { connect: { id: params.organizationId } } }
          : {}),
        ...(params.userId ? { user: { connect: { id: params.userId } } } : {}),
        action: params.action,
        entity: params.entity,
        entityId: params.entityId || null,
        details: serializedDetails,
        ipAddress: params.ipAddress || "127.0.0.1",
        userAgent: params.userAgent ? params.userAgent.slice(0, 500) : null,
      },
    });
  } catch (err: unknown) {
    console.error(
      "[AuditService] Failed to record audit log entry:",
      err instanceof Error ? err.name : "UnknownError"
    );
  } finally {
    debugTiming("audit.write", performance.now() - startedAt);
  }
}

