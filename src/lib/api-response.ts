import { NextRequest, NextResponse } from "next/server";
import { ZodError } from "zod";

export function jsonError(message: string, status = 400) {
  return NextResponse.json({ error: true, message }, { status });
}

/**
 * Оборачивает обработчик API-роута так, чтобы ЛЮБОЕ необработанное
 * исключение (упавший Prisma-запрос, отсутствующая переменная
 * окружения типа AUTH_SECRET/DATABASE_URL и т.п.) всегда превращалось
 * в корректный JSON-ответ, а не в "сырую" HTML/текстовую страницу
 * ошибки Next.js/Vercel.
 *
 * Без этого фронтенд (apiFetch в lib/api-client.ts) не может
 * распарсить тело ответа как JSON и показывает общую заглушку
 * "Ошибка сети", которая маскирует настоящую причину.
 */
export function withErrorHandling(
  handler: (req: NextRequest, ctx?: any) => Promise<NextResponse>
) {
  return async (req: NextRequest, ctx?: any) => {
    try {
      return await handler(req, ctx);
    } catch (e) {
      console.error("[api] необработанная ошибка:", e);
      const message =
        e instanceof Error ? e.message : "Внутренняя ошибка сервера";
      return jsonError(message, 500);
    }
  };
}

export function zodErrorResponse(err: ZodError) {
  const first = err.errors[0];
  return jsonError(first?.message || "Некорректные данные", 422);
}

export function jsonOk<T>(data: T, status = 200) {
  return NextResponse.json(data, { status });
}
