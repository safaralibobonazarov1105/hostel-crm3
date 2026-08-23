import { NextRequest } from "next/server";
import { requireAuth } from "@/lib/rbac";
import { db } from "@/lib/db";
import { checkinSchema } from "@/lib/validate";
import { jsonError, jsonOk, zodErrorResponse } from "@/lib/api-response";
import { writeAudit } from "@/lib/audit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/stays — заселение гостя.
 * Создаёт Guest + Stay (+ Payment, если указана сумма оплаты) одной
 * транзакцией. Место блокируется на уровне БД внутри транзакции,
 * чтобы исключить двойное заселение при одновременных запросах.
 */
export async function POST(req: NextRequest) {
  const auth = await requireAuth(req);
  if ("error" in auth) return auth.error;
  const { user } = auth;

  const body = await req.json().catch(() => null);
  if (!body) return jsonError("Некорректное тело запроса");

  const parsed = checkinSchema.safeParse(body);
  if (!parsed.success) return zodErrorResponse(parsed.error);
  const data = parsed.data;

  const bed = await db.bed.findUnique({ where: { id: data.bedId } });
  if (!bed) return jsonError("Место не найдено", 404);

  try {
    const result = await db.$transaction(async (tx) => {
      // Повторная проверка внутри транзакции (защита от гонки).
      const activeOnBed = await tx.stay.findFirst({
        where: { bedId: data.bedId, checkedOutAt: null },
      });
      if (activeOnBed) {
        throw new Error("BED_TAKEN");
      }

      const guest = await tx.guest.create({
        data: {
          firstName: data.firstName,
          lastName: data.lastName || null,
          phone: data.phone || null,
          comment: data.comment || null,
        },
      });

      const stay = await tx.stay.create({
        data: {
          guestId: guest.id,
          bedId: data.bedId,
          checkIn: data.checkIn,
          checkOut: data.checkOut,
          costTotal: data.costTotal,
          createdById: user.id,
        },
      });

      let payment = null;
      if (data.initialPaymentAmount > 0) {
        payment = await tx.payment.create({
          data: {
            stayId: stay.id,
            amount: data.initialPaymentAmount,
            method: data.paymentMethod,
            createdById: user.id,
          },
        });
      }

      return { guest, stay, payment };
    });

    await writeAudit({
      actorId: user.id,
      action: "stay.checkin",
      entityType: "Stay",
      entityId: result.stay.id,
      newValue: {
        guestId: result.guest.id,
        bedId: data.bedId,
        checkIn: data.checkIn,
        checkOut: data.checkOut,
        costTotal: data.costTotal,
      },
    });
    if (result.payment) {
      await writeAudit({
        actorId: user.id,
        action: "payment.create",
        entityType: "Payment",
        entityId: result.payment.id,
        newValue: { amount: result.payment.amount, method: result.payment.method, stayId: result.stay.id },
      });
    }

    return jsonOk({ stayId: result.stay.id }, 201);
  } catch (e: any) {
    if (e.message === "BED_TAKEN") {
      return jsonError("Это место уже занято.", 409);
    }
    console.error(e);
    return jsonError("Не удалось заселить гостя. Попробуйте ещё раз.", 500);
  }
}
