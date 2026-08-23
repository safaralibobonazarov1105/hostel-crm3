import { NextRequest } from "next/server";
import { requireAuth } from "@/lib/rbac";
import { db } from "@/lib/db";
import { computeStayFinancials, nightsBetween } from "@/lib/money";
import { guestUpdateSchema, stayUpdateSchema } from "@/lib/validate";
import { jsonError, jsonOk, zodErrorResponse } from "@/lib/api-response";
import { writeAudit } from "@/lib/audit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// [id] здесь — это id проживания (Stay), т.к. карточка гостя в UI
// показывает конкретное проживание (комната/место/даты/остаток).

async function loadStayCard(stayId: string) {
  const stay = await db.stay.findUnique({
    where: { id: stayId },
    include: {
      guest: true,
      bed: { include: { room: true } },
      payments: { where: { isSuperseded: false }, orderBy: { createdAt: "desc" } },
      refunds: { orderBy: { createdAt: "desc" } },
    },
  });
  if (!stay) return null;

  const fin = computeStayFinancials(stay, stay.payments, stay.refunds);
  return {
    stayId: stay.id,
    guestId: stay.guestId,
    firstName: stay.guest.firstName,
    lastName: stay.guest.lastName,
    phone: stay.guest.phone,
    comment: stay.guest.comment,
    roomId: stay.bed.roomId,
    room: stay.bed.room.name,
    bedId: stay.bedId,
    bed: stay.bed.label,
    checkIn: stay.checkIn,
    checkOut: stay.checkOut,
    checkedOutAt: stay.checkedOutAt,
    nights: nightsBetween(stay.checkIn, stay.checkOut),
    ...fin,
    payments: stay.payments,
    refunds: stay.refunds,
    isActive: !stay.checkedOutAt,
  };
}

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requireAuth(req);
  if ("error" in auth) return auth.error;

  const card = await loadStayCard(params.id);
  if (!card) return jsonError("Проживание не найдено", 404);

  return jsonOk({ stay: card });
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requireAuth(req);
  if ("error" in auth) return auth.error;
  const { user } = auth;

  const body = await req.json().catch(() => null);
  if (!body) return jsonError("Некорректное тело запроса");

  const stay = await db.stay.findUnique({ where: { id: params.id }, include: { guest: true } });
  if (!stay) return jsonError("Проживание не найдено", 404);
  if (stay.checkedOutAt) return jsonError("Нельзя редактировать завершённое проживание", 409);

  const guestParse = guestUpdateSchema.safeParse(body.guest ?? {});
  const stayParse = stayUpdateSchema.safeParse(body.stay ?? {});
  if (!guestParse.success) return zodErrorResponse(guestParse.error);
  if (!stayParse.success) return zodErrorResponse(stayParse.error);

  const guestPatch = guestParse.data;
  const stayPatch = stayParse.data;

  // Если меняется место — проверяем, что новое место свободно.
  if (stayPatch.bedId && stayPatch.bedId !== stay.bedId) {
    const conflict = await db.stay.findFirst({
      where: { bedId: stayPatch.bedId, checkedOutAt: null, id: { not: stay.id } },
    });
    if (conflict) return jsonError("Это место уже занято.", 409);
  }

  const oldGuestValue = {
    firstName: stay.guest.firstName,
    lastName: stay.guest.lastName,
    phone: stay.guest.phone,
    comment: stay.guest.comment,
  };
  const oldStayValue = {
    bedId: stay.bedId,
    checkIn: stay.checkIn,
    checkOut: stay.checkOut,
    costTotal: stay.costTotal,
  };

  const [updatedGuest, updatedStay] = await db.$transaction([
    db.guest.update({ where: { id: stay.guestId }, data: guestPatch }),
    db.stay.update({ where: { id: stay.id }, data: stayPatch }),
  ]);

  await writeAudit({
    actorId: user.id,
    action: "guest.update",
    entityType: "Guest",
    entityId: updatedGuest.id,
    oldValue: oldGuestValue,
    newValue: guestPatch,
  });
  if (Object.keys(stayPatch).length > 0) {
    await writeAudit({
      actorId: user.id,
      action: "stay.update",
      entityType: "Stay",
      entityId: updatedStay.id,
      oldValue: oldStayValue,
      newValue: stayPatch,
    });
  }

  const card = await loadStayCard(stay.id);
  return jsonOk({ stay: card });
}
