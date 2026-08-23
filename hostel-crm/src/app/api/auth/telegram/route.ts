import { NextRequest, NextResponse } from "next/server";
import { verifyTelegramInitData } from "@/lib/telegram";
import { db } from "@/lib/db";
import { createSessionToken, SESSION_COOKIE_NAME, SESSION_MAX_AGE } from "@/lib/auth";
import { writeAudit } from "@/lib/audit";
import { jsonError, withErrorHandling } from "@/lib/api-response";

export const runtime = "nodejs";

/**
 * POST /api/auth/telegram
 * body: { initData: string }
 *
 * Единственная точка входа в систему. Проверяет подпись Telegram
 * на сервере (никогда не доверяем initDataUnsafe с клиента),
 * находит или создаёт пользователя, устанавливает httpOnly cookie
 * с сессией.
 *
 * Правила:
 *  - Если telegramId === OWNER_TELEGRAM_ID и пользователя ещё нет —
 *    создаём его как OWNER автоматически (единственный способ
 *    получить роль OWNER в системе).
 *  - Если пользователя нет и это не OWNER_TELEGRAM_ID — отказ:
 *    ADMIN должен быть заранее добавлен OWNER-ом через раздел
 *    "Пользователи".
 *  - Если пользователь заблокирован (status=BLOCKED) — отказ.
 */
async function handlePOST(req: NextRequest) {
  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  if (!botToken) {
    return jsonError("Сервер не настроен: отсутствует TELEGRAM_BOT_TOKEN", 500);
  }

  let body: { initData?: string };
  try {
    body = await req.json();
  } catch {
    return jsonError("Некорректное тело запроса", 400);
  }

  if (!body.initData) {
    return jsonError("initData отсутствует", 400);
  }

  const result = verifyTelegramInitData(body.initData, botToken);
  if (!result.ok || !result.user) {
    return jsonError("Не удалось подтвердить подлинность Telegram-сессии", 401);
  }

  const tgUser = result.user;
  const telegramId = String(tgUser.id);
  const ownerTelegramId = process.env.OWNER_TELEGRAM_ID;

  let user = await db.user.findUnique({ where: { telegramId } });

  if (!user) {
    if (ownerTelegramId && telegramId === ownerTelegramId) {
      user = await db.user.create({
        data: {
          telegramId,
          firstName: tgUser.first_name || null,
          lastName: tgUser.last_name || null,
          username: tgUser.username || null,
          role: "OWNER",
          status: "ACTIVE",
        },
      });
      await writeAudit({
        actorId: user.id,
        action: "user.owner_bootstrap",
        entityType: "User",
        entityId: user.id,
      });
    } else {
      return jsonError(
        "Вы не зарегистрированы в системе. Обратитесь к владельцу хостела, чтобы он добавил вас как администратора.",
        403
      );
    }
  } else {
    if (user.status === "BLOCKED") {
      return jsonError("Доступ к CRM заблокирован владельцем.", 403);
    }
    // Обновляем данные профиля из Telegram при каждом входе
    // (имя/username могли измениться) — но НИКОГДА не роль/статус.
    const needsUpdate =
      user.firstName !== (tgUser.first_name || null) ||
      user.lastName !== (tgUser.last_name || null) ||
      user.username !== (tgUser.username || null);
    if (needsUpdate) {
      user = await db.user.update({
        where: { id: user.id },
        data: {
          firstName: tgUser.first_name || null,
          lastName: tgUser.last_name || null,
          username: tgUser.username || null,
        },
      });
    }
  }

  await writeAudit({ actorId: user.id, action: "auth.login" });

  const token = await createSessionToken(user.id);
  const res = NextResponse.json({
    ok: true,
    user: {
      id: user.id,
      role: user.role,
      firstName: user.firstName,
      lastName: user.lastName,
    },
  });
  res.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: true,
    sameSite: "none", // Telegram открывает приложение в iframe
    path: "/",
    maxAge: SESSION_MAX_AGE,
  });
  return res;
}

export const POST = withErrorHandling(handlePOST);
