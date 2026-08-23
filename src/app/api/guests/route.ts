import { NextRequest } from "next/server";
import { requireAuth } from "@/lib/rbac";
import { db } from "@/lib/db";
import { computeStayFinancials, nightsBetween } from "@/lib/money";
import { jsonOk } from "@/lib/api-response";
import type { Prisma } from "@prisma/client";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Данные организованы вокруг Stay (проживания), а не голого Guest,
// потому что вся спецификация карточки гостя (комната, место, даты,
// остаток) — это свойства конкретного проживания, а не человека.
// У одного гостя может быть несколько Stay в истории.

type Filter = "all" | "active" | "debt" | "leaving_soon" | "history";

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req);
  if ("error" in auth) return auth.error;

  const { searchParams } = req.nextUrl;
  const q = (searchParams.get("q") || "").trim();
  const filter = (searchParams.get("filter") || "all") as Filter;
  const page = Math.max(1, Number(searchParams.get("page") || 1));
  const pageSize = Math.min(100, Math.max(1, Number(searchParams.get("pageSize") || 30)));

  const where: Prisma.StayWhereInput = {};

  if (filter === "active" || filter === "debt" || filter === "leaving_soon") {
    where.checkedOutAt = null;
  } else if (filter === "history") {
    where.checkedOutAt = { not: null };
  }

  if (filter === "leaving_soon") {
    const in2days = new Date();
    in2days.setDate(in2days.getDate() + 2);
    in2days.setHours(23, 59, 59, 999);
    where.checkOut = { lte: in2days };
  }

  if (q) {
    where.OR = [
      { guest: { firstName: { contains: q, mode: "insensitive" } } },
      { guest: { lastName: { contains: q, mode: "insensitive" } } },
      { guest: { phone: { contains: q, mode: "insensitive" } } },
      { bed: { label: { contains: q, mode: "insensitive" } } },
      { bed: { room: { name: { contains: q, mode: "insensitive" } } } },
    ];
  }

  // "Должники" считаем в приложении, т.к. остаток — вычисляемое поле
  // (для небольшого хостела это приемлемо по производительности;
  // при росте базы стоит вынести в материализованное представление).
  const stays = await db.stay.findMany({
    where,
    include: {
      guest: true,
      bed: { include: { room: true } },
      payments: { where: { isSuperseded: false } },
      refunds: true,
    },
    orderBy: { checkOut: "asc" },
    take: filter === "debt" ? undefined : (page - 1) * pageSize + pageSize,
  });

  let items = stays.map((s) => {
    const fin = computeStayFinancials(s, s.payments, s.refunds);
    return {
      stayId: s.id,
      guestId: s.guestId,
      firstName: s.guest.firstName,
      lastName: s.guest.lastName,
      phone: s.guest.phone,
      room: s.bed.room.name,
      bed: s.bed.label,
      checkIn: s.checkIn,
      checkOut: s.checkOut,
      checkedOutAt: s.checkedOutAt,
      nights: nightsBetween(s.checkIn, s.checkOut),
      costTotal: fin.costTotal,
      paidTotal: fin.paidTotal,
      refundTotal: fin.refundTotal,
      debtRemaining: fin.debtRemaining,
      isActive: !s.checkedOutAt,
    };
  });

  if (filter === "debt") {
    items = items.filter((i) => i.debtRemaining > 0);
    const start = (page - 1) * pageSize;
    items = items.slice(start, start + pageSize);
  } else {
    const start = (page - 1) * pageSize;
    items = items.slice(start, start + pageSize);
  }

  return jsonOk({ items, page, pageSize });
}
