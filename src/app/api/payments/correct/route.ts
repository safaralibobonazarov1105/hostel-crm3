import { NextRequest } from "next/server";
import { requireAuth } from "@/lib/rbac";
import { db } from "@/lib/db";
import { paymentCorrectionSchema } from "@/lib/validate";
import { jsonError, jsonOk, zodErrorResponse } from "@/lib/api-response";
import { writeAudit } from "@/lib/audit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/payments/correct
 * Исправляет ошибочно введённую сумму платежа БЕЗ удаления истории
 * (спецификация, п.32): старая запись помечается isSuperseded=true
 * и остаётся в базе навсегда; создаётся новая запись с правильной
 * суммой, ссылающаяся на старую через correctedFromId.
 */
export async function POST(req: NextRequest) {
  const auth = await requireAuth(req);
  if ("error" in auth) return auth.error;
  const { user } = auth;

  const body = await req.json().catch(() => null);
  if (!body) return jsonError("Некорректное тело запроса");

  const parsed = paymentCorrectionSchema.safeParse(body);
  if (!parsed.success) return zodErrorResponse(parsed.error);
  const { paymentId, newAmount, reason } = parsed.data;

  const original = await db.payment.findUnique({ where: { id: paymentId } });
  if (!original) return jsonError("Платёж не найден", 404);
  if (original.isSuperseded) return jsonError("Этот платёж уже был исправлен ранее", 409);

  const [, corrected] = await db.$transaction([
    db.payment.update({ where: { id: original.id }, data: { isSuperseded: true } }),
    db.payment.create({
      data: {
        stayId: original.stayId,
        amount: newAmount,
        method: original.method,
        comment: original.comment,
        createdById: user.id,
        correctedFromId: original.id,
        correctionReason: reason,
      },
    }),
  ]);

  await writeAudit({
    actorId: user.id,
    action: "payment.correct",
    entityType: "Payment",
    entityId: corrected.id,
    oldValue: { paymentId: original.id, amount: original.amount },
    newValue: { paymentId: corrected.id, amount: corrected.amount, reason },
  });

  return jsonOk({ payment: corrected });
}
