import { NextRequest } from "next/server";
import { requireRole } from "@/lib/rbac";
import { db } from "@/lib/db";
import { userCreateSchema } from "@/lib/validate";
import { jsonError, jsonOk, zodErrorResponse } from "@/lib/api-response";
import { writeAudit } from "@/lib/audit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/users — список всех пользователей. Только OWNER. */
export async function GET(req: NextRequest) {
  const auth = await requireRole(req, "OWNER");
  if ("error" in auth) return auth.error;

  const users = await db.user.findMany({ orderBy: { createdAt: "asc" } });
  return jsonOk({ users });
}

/**
 * POST /api/users — добавить нового ADMIN по Telegram ID.
 * Только OWNER. Роль OWNER через этот endpoint выдать нельзя —
 * единственный способ получить OWNER — быть указанным в
 * OWNER_TELEGRAM_ID при первом входе (см. /api/auth/telegram).
 */
export async function POST(req: NextRequest) {
  const auth = await requireRole(req, "OWNER");
  if ("error" in auth) return auth.error;
  const { user } = auth;

  const body = await req.json().catch(() => null);
  if (!body) return jsonError("Некорректное тело запроса");

  const parsed = userCreateSchema.safeParse(body);
  if (!parsed.success) return zodErrorResponse(parsed.error);
  const data = parsed.data;

  const existing = await db.user.findUnique({ where: { telegramId: data.telegramId } });
  if (existing) return jsonError("Пользователь с таким Telegram ID уже существует", 409);

  const newAdmin = await db.user.create({
    data: {
      telegramId: data.telegramId,
      firstName: data.firstName || null,
      lastName: data.lastName || null,
      username: data.username || null,
      role: "ADMIN",
      status: "ACTIVE",
    },
  });

  await writeAudit({
    actorId: user.id,
    action: "user.create",
    entityType: "User",
    entityId: newAdmin.id,
    newValue: { telegramId: newAdmin.telegramId, role: "ADMIN" },
  });

  return jsonOk({ user: newAdmin }, 201);
}
