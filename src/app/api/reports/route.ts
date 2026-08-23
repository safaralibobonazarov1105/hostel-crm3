import { NextRequest } from "next/server";
import { requireRole } from "@/lib/rbac";
import { db } from "@/lib/db";
import { jsonError, jsonOk } from "@/lib/api-response";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function rangeForPeriod(period: string, fromParam?: string | null, toParam?: string | null) {
  const now = new Date();
  if (period === "day") {
    const from = new Date(now);
    from.setHours(0, 0, 0, 0);
    const to = new Date(now);
    to.setHours(23, 59, 59, 999);
    return { from, to };
  }
  if (period === "week") {
    const from = new Date(now);
    from.setDate(from.getDate() - 6);
    from.setHours(0, 0, 0, 0);
    return { from, to: now };
  }
  if (period === "month") {
    const from = new Date(now.getFullYear(), now.getMonth(), 1);
    return { from, to: now };
  }
  // custom
  if (fromParam && toParam) {
    return { from: new Date(fromParam), to: new Date(toParam) };
  }
  const from = new Date(now);
  from.setHours(0, 0, 0, 0);
  return { from, to: now };
}

/**
 * GET /api/reports?period=day|week|month|custom&from=&to=
 * Только OWNER (в навигации ADMIN пункта "Отчёты" нет — п.10 спецификации).
 *
 * ВАЖНО: "Свободные/занятые места" — это снимок ТЕКУЩЕГО состояния,
 * а не историческое значение на конец периода (для этого нужен был
 * бы event-sourcing слепков occupancy по дням — можно добавить
 * отдельной таблицей occupancy_snapshots при необходимости).
 */
export async function GET(req: NextRequest) {
  const auth = await requireRole(req, "OWNER");
  if ("error" in auth) return auth.error;

  const { searchParams } = req.nextUrl;
  const period = searchParams.get("period") || "day";
  const { from, to } = rangeForPeriod(period, searchParams.get("from"), searchParams.get("to"));

  if (from > to) return jsonError("Некорректный период: 'от' позже 'до'", 422);

  const [checkins, checkouts, payments, refunds, transfersConfirmed, totalBeds, activeStays] = await Promise.all([
    db.stay.count({ where: { checkIn: { gte: from, lte: to } } }),
    db.stay.count({ where: { checkedOutAt: { gte: from, lte: to } } }),
    db.payment.findMany({ where: { isSuperseded: false, createdAt: { gte: from, lte: to } } }),
    db.refund.findMany({ where: { createdAt: { gte: from, lte: to } } }),
    db.cashTransfer.findMany({ where: { status: "CONFIRMED", confirmedAt: { gte: from, lte: to } } }),
    db.bed.count(),
    db.stay.count({ where: { checkedOutAt: null } }),
  ]);

  const receivedCash = payments.filter((p) => p.method === "CASH").reduce((s, p) => s + p.amount, 0);
  const receivedCashless = payments.filter((p) => p.method === "CASHLESS").reduce((s, p) => s + p.amount, 0);
  const receivedTotal = receivedCash + receivedCashless;
  const refundedTotal = refunds.reduce((s, r) => s + r.amount, 0);
  const netIncome = receivedTotal - refundedTotal;
  const transferredToOwner = transfersConfirmed.reduce((s, t) => s + t.amount, 0);

  const distinctGuests = await db.stay.findMany({
    where: { checkIn: { gte: from, lte: to } },
    select: { guestId: true },
    distinct: ["guestId"],
  });

  return jsonOk({
    period,
    from,
    to,
    guests: distinctGuests.length,
    checkins,
    checkouts,
    occupiedNow: activeStays,
    freeNow: Math.max(0, totalBeds - activeStays),
    receivedTotal,
    receivedCash,
    receivedCashless,
    refundedTotal,
    netIncome,
    transferredToOwner,
  });
}
