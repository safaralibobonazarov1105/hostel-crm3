import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { createSessionToken, SESSION_COOKIE_NAME, SESSION_MAX_AGE } from "@/lib/auth";
import { writeAudit } from "@/lib/audit";
import { jsonError } from "@/lib/api-response";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/auth/dev-login — ТОЛЬКО для локальной разработки и
 * тестов (пункт 40–41 спецификации: нужно уметь войти как OWNER и
 * как ADMIN без реального Telegram-клиента).
 *
 * Жёстко отключён в production: при NODE_ENV=production всегда
 * возвращает 404, как будто эндпоинта не существует. Не проверяет
 * подпись Telegram — именно поэтому не должен быть доступен вне
 * локальной разработки.
 */
export async function POST(req: NextRequest) {
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }

  const body = await req.json().catch(() => null);
  const telegramId = body?.telegramId ? String(body.telegramId) : null;
  if (!telegramId) return jsonError("Укажите telegramId", 400);

  const ownerTelegramId = process.env.OWNER_TELEGRAM_ID;
  let user = await db.user.findUnique({ where: { telegramId } });

  if (!user) {
    if (ownerTelegramId && telegramId === ownerTelegramId) {
      user = await db.user.create({
        data: { telegramId, firstName: "Dev Owner", role: "OWNER", status: "ACTIVE" },
      });
    } else {
      return jsonError(
        "Пользователь не найден. Для теста ADMIN сначала создайте его через /api/users, будучи OWNER.",
        403
      );
    }
  }
  if (user.status === "BLOCKED") return jsonError("Доступ заблокирован владельцем.", 403);

  await writeAudit({ actorId: user.id, action: "auth.dev_login" });

  const token = await createSessionToken(user.id);
  const res = NextResponse.json({ ok: true, user: { id: user.id, role: user.role } });
  res.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: false,
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE,
  });
  return res;
}
