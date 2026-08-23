import { NextRequest } from "next/server";
import { requireAuth } from "@/lib/rbac";
import { db } from "@/lib/db";
import { computeStayFinancials } from "@/lib/money";
import { jsonOk } from "@/lib/api-response";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function startOfDay(d: Date) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}
function endOfDay(d: Date) {
  const x = new Date(d);
  x.setHours(23, 59, 59, 999);
  return x;
}

/**
 * GET /api/dashboard — сводка на главном экране.
 * Гости/места/финансы хостела видны и ADMIN, и OWNER одинаково —
 * приватна только касса конкретного администратора (см. /api/cash/*).
 */
export async function GET(req: NextRequest) {
  const auth = await requireAuth(req);
  if ("error" in auth) return auth.error;

  const now = new Date();
  const todayStart = startOfDay(now);
  const todayEnd = endOfDay(now);
  const in2days = endOfDay(new Date(now.getTime() + 2 * 86400000));

  const [totalBeds, activeStays, checkinsToday, checkoutsToday, paymentsToday, refundsToday] =
    await Promise.all([
      db.bed.count(),
      db.stay.findMany({
        where: { checkedOutAt: null },
        include: { payments: { where: { isSuperseded: false } }, refunds: true },
      }),
      db.stay.count({ where: { checkIn: { gte: todayStart, lte: todayEnd } } }),
      db.stay.count({ where: { checkedOutAt: { gte: todayStart, lte: todayEnd } } }),
      db.payment.findMany({ where: { isSuperseded: false, createdAt: { gte: todayStart, lte: todayEnd } } }),
      db.refund.findMany({ where: { createdAt: { gte: todayStart, lte: todayEnd } } }),
    ]);

  const occupied = activeStays.length;
  const free = Math.max(0, totalBeds - occupied);

  const debtors = activeStays.filter((s) => computeStayFinancials(s, s.payments, s.refunds).debtRemaining > 0).length;
  const leavingSoon = activeStays.filter((s) => s.checkOut <= in2days).length;

  const receivedToday = paymentsToday.reduce((s, p) => s + p.amount, 0);
  const receivedCashToday = paymentsToday.filter((p) => p.method === "CASH").reduce((s, p) => s + p.amount, 0);
  const receivedCashlessToday = paymentsToday.filter((p) => p.method === "CASHLESS").reduce((s, p) => s + p.amount, 0);
  const refundedToday = refundsToday.reduce((s, r) => s + r.amount, 0);
  const netIncomeToday = receivedToday - refundedToday;

  return jsonOk({
    occupied,
    total: totalBeds,
    free,
    checkinsToday,
    checkoutsToday,
    receivedToday,
    receivedCashToday,
    receivedCashlessToday,
    refundedToday,
    netIncomeToday,
    debtors,
    leavingSoon,
  });
}
