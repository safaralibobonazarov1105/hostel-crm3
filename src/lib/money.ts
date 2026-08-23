import { db } from "./db";
import type { Payment, Refund, Stay, PaymentMethod } from "@prisma/client";

// Все суммы в этом файле — в тийинах (1 ₸ = 100 тийин), целые числа.
// Так исключаются ошибки округления, характерные для float-арифметики.

export function tenge(amountInMinorUnits: number): string {
  const value = amountInMinorUnits / 100;
  return `${new Intl.NumberFormat("ru-RU").format(value)} ₸`;
}

export function nightsBetween(a: Date, b: Date): number {
  const ms = new Date(b).setHours(0, 0, 0, 0) - new Date(a).setHours(0, 0, 0, 0);
  return Math.max(0, Math.round(ms / 86400000));
}

/**
 * Платёж считается "активным" (учитывается в суммах), если он НЕ был
 * впоследствии скорректирован новой записью. См. correctPayment()
 * в lib/payments-service.ts — исправление никогда не удаляет старую
 * запись, а помечает isSuperseded=true и создаёт новую.
 */
export function isPaymentActive(p: Pick<Payment, "isSuperseded">): boolean {
  return !p.isSuperseded;
}

export interface StayFinancials {
  costTotal: number;
  paidTotal: number;
  refundTotal: number;
  debtRemaining: number; // стоимость - оплаты + возвраты, не может быть < 0
  netIncome: number; // оплаты - возвраты
}

export function computeStayFinancials(
  stay: Pick<Stay, "costTotal">,
  payments: Payment[],
  refunds: Refund[]
): StayFinancials {
  const paidTotal = payments
    .filter((p) => isPaymentActive(p))
    .reduce((s, p) => s + p.amount, 0);
  const refundTotal = refunds.reduce((s, r) => s + r.amount, 0);
  const debtRemaining = Math.max(0, stay.costTotal - paidTotal + refundTotal);
  const netIncome = paidTotal - refundTotal;

  return { costTotal: stay.costTotal, paidTotal, refundTotal, debtRemaining, netIncome };
}

export interface RefundPreview {
  totalNights: number;
  usedNights: number;
  dailyRate: number;
  usedCost: number;
  paidTotal: number;
  alreadyRefunded: number;
  maxRefundable: number;
}

/**
 * Рассчитывает доступную к возврату сумму на основе фактически
 * использованных ночей. Пользователь должен явно подтвердить эту
 * сумму перед созданием возврата (см. API /api/refunds).
 */
export function computeRefundPreview(
  stay: Pick<Stay, "checkIn" | "checkOut" | "checkedOutAt" | "costTotal">,
  payments: Payment[],
  refunds: Refund[],
  asOf: Date = new Date()
): RefundPreview {
  const totalNights = Math.max(1, nightsBetween(stay.checkIn, stay.checkOut));
  const dailyRate = stay.costTotal / totalNights;

  const effectiveEnd = stay.checkedOutAt ?? asOf;
  const cappedEnd = effectiveEnd < stay.checkIn ? stay.checkIn : effectiveEnd > stay.checkOut ? stay.checkOut : effectiveEnd;
  const usedNights = Math.min(totalNights, Math.max(0, nightsBetween(stay.checkIn, cappedEnd)));
  const usedCost = Math.round(dailyRate * usedNights);

  const paidTotal = payments.filter((p) => isPaymentActive(p)).reduce((s, p) => s + p.amount, 0);
  const alreadyRefunded = refunds.reduce((s, r) => s + r.amount, 0);
  const maxRefundable = Math.max(0, paidTotal - usedCost - alreadyRefunded);

  return { totalNights, usedNights, dailyRate, usedCost, paidTotal, alreadyRefunded, maxRefundable };
}

export interface CashSummary {
  received: number;
  refunded: number;
  transferredConfirmed: number;
  transferredPending: number;
  balance: number; // received - refunded - transferredConfirmed
}

/**
 * Касса одного администратора по конкретному методу оплаты.
 * balance = сколько сейчас физически должно быть на руках у ADMIN.
 */
export async function computeCashSummary(
  adminId: string,
  method: PaymentMethod,
  range?: { from?: Date; to?: Date }
): Promise<CashSummary> {
  const dateFilter = range?.from || range?.to ? { createdAt: { gte: range?.from, lte: range?.to } } : {};

  const [payments, refunds, transfers] = await Promise.all([
    db.payment.findMany({
      where: { createdById: adminId, method, isSuperseded: false, ...dateFilter },
      select: { amount: true },
    }),
    db.refund.findMany({
      where: { createdById: adminId, method, ...dateFilter },
      select: { amount: true },
    }),
    db.cashTransfer.findMany({
      where: { fromUserId: adminId, method, ...dateFilter },
      select: { amount: true, status: true },
    }),
  ]);

  const received = payments.reduce((s, p) => s + p.amount, 0);
  const refunded = refunds.reduce((s, r) => s + r.amount, 0);
  const transferredConfirmed = transfers
    .filter((t: any) => t.status === "CONFIRMED")
    .reduce((s: number, t: any) => s + t.amount, 0);
  const transferredPending = transfers
    .filter((t: any) => t.status === "PENDING")
    .reduce((s: number, t: any) => s + t.amount, 0);

  const balance = received - refunded - transferredConfirmed;

  return { received, refunded, transferredConfirmed, transferredPending, balance };
}
