import { NextRequest } from "next/server";
import { requireAuth } from "@/lib/rbac";
import { db } from "@/lib/db";
import { paymentCreateSchema } from "@/lib/validate";
import { jsonError, jsonOk, zodErrorResponse } from "@/lib/api-response";
import { writeAudit } from "@/lib/audit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/payments?stayId=...  — все платежи конкретного проживания
 *                                  (включая исправленные, для прозрачности)
 * GET /api/payments?page=&pageSize= — общая лента платежей (раздел "Оплаты")
 */
export async function GET(req: NextRequest) {
  const auth = await requireAuth(req);
  if ("error" in auth) return auth.error;

  const { searchParams } = req.nextUrl;
  const stayId = searchParams.get("stayId");

  if (stayId) {
    const payments = await db.payment.findMany({
      where: { stayId },
      include: { createdBy: { select: { firstName: true, lastName: true, username: true } } },
      orderBy: { createdAt: "desc" },
    });
    return jsonOk({ payments });
  }

  const page = Math.max(1, Number(searchParams.get("page") || 1));
  const pageSize = Math.min(100, Math.max(1, Number(searchParams.get("pageSize") || 30)));

  const [payments, total] = await Promise.all([
    db.payment.findMany({
      where: { isSuperseded: false },
      include: {
        stay: { include: { guest: true } },
        createdBy: { select: { firstName: true, lastName: true, username: true } },
      },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    db.payment.count({ where: { isSuperseded: false } }),
  ]);

  return jsonOk({ payments, total, page, pageSize });
}

/** POST /api/payments — добавить (частичный) платёж к существующему проживанию. */
export async function POST(req: NextRequest) {
  const auth = await requireAuth(req);
  if ("error" in auth) return auth.error;
  const { user } = auth;

  const body = await req.json().catch(() => null);
  if (!body) return jsonError("Некорректное тело запроса");

  const parsed = paymentCreateSchema.safeParse(body);
  if (!parsed.success) return zodErrorResponse(parsed.error);
  const data = parsed.data;

  const stay = await db.stay.findUnique({ where: { id: data.stayId } });
  if (!stay) return jsonError("Проживание не найдено", 404);

  const payment = await db.payment.create({
    data: {
      stayId: data.stayId,
      amount: data.amount,
      method: data.method,
      comment: data.comment || null,
      createdById: user.id,
    },
  });

  await writeAudit({
    actorId: user.id,
    action: "payment.create",
    entityType: "Payment",
    entityId: payment.id,
    newValue: { amount: payment.amount, method: payment.method, stayId: data.stayId },
  });

  return jsonOk({ payment }, 201);
}
