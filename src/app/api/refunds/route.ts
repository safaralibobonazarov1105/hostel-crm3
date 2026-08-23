import { NextRequest } from "next/server";
import { requireAuth } from "@/lib/rbac";
import { db } from "@/lib/db";
import { computeRefundPreview } from "@/lib/money";
import { refundCreateSchema } from "@/lib/validate";
import { jsonError, jsonOk, zodErrorResponse } from "@/lib/api-response";
import { writeAudit } from "@/lib/audit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/refunds — создать возврат.
 * Сумма пересчитывается на сервере ЗАНОВО (не доверяем сумме с
 * клиента) и жёстко ограничена maxRefundable — превысить её нельзя
 * ни при каких обстоятельствах (спецификация, п.20).
 */
export async function POST(req: NextRequest) {
  const auth = await requireAuth(req);
  if ("error" in auth) return auth.error;
  const { user } = auth;

  const body = await req.json().catch(() => null);
  if (!body) return jsonError("Некорректное тело запроса");

  const parsed = refundCreateSchema.safeParse(body);
  if (!parsed.success) return zodErrorResponse(parsed.error);
  const data = parsed.data;

  try {
    const refund = await db.$transaction(async (tx) => {
      const stay = await tx.stay.findUnique({
        where: { id: data.stayId },
        include: { payments: { where: { isSuperseded: false } }, refunds: true },
      });
      if (!stay) throw new Error("NOT_FOUND");

      const preview = computeRefundPreview(stay, stay.payments, stay.refunds);
      if (data.amount > preview.maxRefundable) {
        throw new Error("EXCEEDS_LIMIT");
      }

      return tx.refund.create({
        data: {
          stayId: data.stayId,
          amount: data.amount,
          method: data.method,
          reason: data.reason || null,
          createdById: user.id,
        },
      });
    });

    await writeAudit({
      actorId: user.id,
      action: "refund.create",
      entityType: "Refund",
      entityId: refund.id,
      newValue: { amount: refund.amount, method: refund.method, stayId: data.stayId },
    });

    return jsonOk({ refund }, 201);
  } catch (e: any) {
    if (e.message === "NOT_FOUND") return jsonError("Проживание не найдено", 404);
    if (e.message === "EXCEEDS_LIMIT") {
      return jsonError("Сумма возврата превышает доступную к возврату сумму.", 422);
    }
    console.error(e);
    return jsonError("Не удалось создать возврат. Попробуйте ещё раз.", 500);
  }
}
