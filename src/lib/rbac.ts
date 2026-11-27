import "server-only";
import { NextResponse } from "next/server";
import { redirect } from "next/navigation";
import { getCurrentUser } from "./auth";
import { CurrentUser, UserRole } from "@/types";
import { prisma } from "./db";
import {
  Permission,
  ALL_PERMISSIONS,
  ROLE_PERMISSIONS,
  can,
  canAssignRole,
} from "./rbac-base";
import { debugTiming } from "./debug-timing";

export * from "./rbac-base";

export type AuthResult =
  | { user: CurrentUser; response?: never }
  | { user?: never; response: NextResponse };

export async function requireUser(req?: Request): Promise<AuthResult> {
  const startedAt = performance.now();
  const user = await getCurrentUser();
  debugTiming("auth.requireUser", performance.now() - startedAt);
  if (!user) {
    return {
      response: NextResponse.json(
        { success: false, error: "Authentication required" },
        { status: 401 }
      ),
    };
  }

  if (user.mustChangePassword) {
    const url = req?.url || "";
    const EXEMPT = ["/api/auth/change-password", "/api/auth/logout", "/api/auth/me"];
    const isExempt = EXEMPT.some((path) => url.includes(path));
    if (!isExempt) {
      return {
        response: NextResponse.json(
          {
            success: false,
            error: "Password change required before accessing the system.",
            code: "PASSWORD_CHANGE_REQUIRED",
          },
          { status: 403 }
        ),
      };
    }
  }

  return { user };
}

export async function requirePermission(perm: Permission): Promise<AuthResult> {
  const authStartedAt = performance.now();
  const auth = await requireUser();
  debugTiming("rbac.requirePermission.auth", performance.now() - authStartedAt);
  if (auth.response) return auth;

  const permissionStartedAt = performance.now();
  const allowed = can(auth.user, perm);
  debugTiming("rbac.requirePermission.check", performance.now() - permissionStartedAt);
  if (!allowed) {
    return {
      response: NextResponse.json(
        { success: false, error: `Forbidden: missing permission '${perm}'` },
        { status: 403 }
      ),
    };
  }
  return { user: auth.user };
}

export async function requireAnyPermission(perms: Permission[]): Promise<AuthResult> {
  const authStartedAt = performance.now();
  const auth = await requireUser();
  debugTiming("rbac.requireAnyPermission.auth", performance.now() - authStartedAt);
  if (auth.response) return auth;

  const permissionStartedAt = performance.now();
  const hasAny = perms.some((p) => can(auth.user, p));
  debugTiming("rbac.requireAnyPermission.check", performance.now() - permissionStartedAt);
  if (!hasAny) {
    return {
      response: NextResponse.json(
        { success: false, error: `Forbidden: requires one of [${perms.join(", ")}]` },
        { status: 403 }
      ),
    };
  }
  return { user: auth.user };
}

export async function requirePagePermission(perm: Permission): Promise<CurrentUser> {
  const authStartedAt = performance.now();
  const user = await getCurrentUser();
  debugTiming("auth.requirePagePermission", performance.now() - authStartedAt);
  if (!user) {
    redirect("/login");
  }
  const permissionStartedAt = performance.now();
  const allowed = can(user, perm);
  debugTiming("rbac.requirePagePermission.check", performance.now() - permissionStartedAt);
  if (!allowed) {
    redirect("/forbidden");
  }
  return user;
}

export async function requireAnyPagePermission(perms: Permission[]): Promise<CurrentUser> {
  const authStartedAt = performance.now();
  const user = await getCurrentUser();
  debugTiming("auth.requireAnyPagePermission", performance.now() - authStartedAt);
  if (!user) {
    redirect("/login");
  }
  const permissionStartedAt = performance.now();
  const hasAny = perms.some((p) => can(user, p));
  debugTiming("rbac.requireAnyPagePermission.check", performance.now() - permissionStartedAt);
  if (!hasAny) {
    redirect("/forbidden");
  }
  return user;
}

export async function validateRoleChange(
  caller: CurrentUser,
  targetUserId: string,
  newRole: UserRole,
  orgId: string
): Promise<{ ok: boolean; allowed: boolean; error?: string }> {
  if (caller.id === targetUserId) {
    return { ok: false, allowed: false, error: "Users cannot change their own administrative role." };
  }

  if (!canAssignRole(caller.role, newRole)) {
    return {
      ok: false,
      allowed: false,
      error: `Role '${caller.role}' is not authorized to assign role '${newRole}'. Only SUPER_ADMIN can assign SUPER_ADMIN.`,
    };
  }

  const target = await prisma.user.findFirst({
    where: { id: targetUserId, organizationId: orgId },
  });

  if (!target) {
    return { ok: false, allowed: false, error: "Target user not found in this organization." };
  }

  if (target.role === "ORG_ADMIN" && newRole !== "ORG_ADMIN") {
    const adminCount = await prisma.user.count({
      where: { organizationId: orgId, role: "ORG_ADMIN", isActive: true },
    });
    if (adminCount <= 1) {
      return {
        ok: false,
        allowed: false,
        error: "Cannot demote the last remaining ORG_ADMIN of an organization. Promote another user first.",
      };
    }
  }

  return { ok: true, allowed: true };
}
