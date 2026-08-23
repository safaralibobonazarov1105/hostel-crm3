import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, SessionUser } from "./auth";
import { db } from "./db";
import type { Role } from "@prisma/client";

const ROLE_LEVEL: Record<Role, number> = {
  ADMIN: 1,
  OWNER: 2,
};

type Ok = { user: SessionUser };
type Err = { error: NextResponse };

/**
 * Требует любого авторизованного, активного пользователя.
 * Используется в начале КАЖДОГО защищённого API route.
 */
export async function requireAuth(req: NextRequest): Promise<Ok | Err> {
  const user = await getCurrentUser(req);

  if (!user) {
    return { error: NextResponse.json({ error: "unauthorized" }, { status: 401 }) };
  }

  if (user.status === "BLOCKED") {
    return {
      error: NextResponse.json(
        { error: "blocked", message: "Доступ к CRM заблокирован владельцем." },
        { status: 403 }
      ),
    };
  }

  return { user };
}

/**
 * Требует роль не ниже указанной (OWNER > ADMIN).
 * Для OWNER-only эндпоинтов (users, settings, audit, кассы всех
 * админов и т.д.) — вызывать requireRole(req, "OWNER").
 * Каждая неудачная попытка ADMIN достучаться до OWNER API пишется
 * в audit_logs — это явное требование спецификации (п.6, п.31).
 */
export async function requireRole(req: NextRequest, minRole: Role): Promise<Ok | Err> {
  const auth = await requireAuth(req);
  if ("error" in auth) return auth;

  const { user } = auth;
  if (ROLE_LEVEL[user.role] < ROLE_LEVEL[minRole]) {
    // Фиксируем попытку несанкционированного доступа.
    await db.auditLog
      .create({
        data: {
          actorId: user.id,
          action: "owner.access_denied",
          entityType: "Route",
          entityId: req.nextUrl.pathname,
          newValue: { attemptedRole: minRole, actualRole: user.role },
        },
      })
      .catch(() => {
        // Аудит не должен ронять запрос, если сам лог не записался —
        // но такой случай крайне маловероятен.
      });

    return {
      error: NextResponse.json(
        { error: "forbidden", message: "Недостаточно прав для этого действия." },
        { status: 403 }
      ),
    };
  }

  return { user };
}
