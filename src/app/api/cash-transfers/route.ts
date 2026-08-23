import { NextRequest } from "next/server";
import { requireAuth } from "@/lib/rbac";
import { db } from "@/lib/db";
import { cashTransferCreateSchema } from "@/lib/validate";
import { jsonError, jsonOk, zodErrorResponse } from "@/lib/api-response";
import { writeAudit } from "@/lib/audit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/cash-transfers
 * ADMIN видит только свои передачи. OWNER видит все (нужно для
 * экрана подтверждений — "Администратор X передал вам Y ₸").
 */
export async function GET(req: NextRequest) {
  const auth = await requireAuth(req);
  if ("error" in auth) return auth.error;
  const { user } = auth;

  const status = req.nextUrl.searchParams.get("status") || undefined;

  const transfers = await db.cashTransfer.findMany({
    where: {
      ...(user.role === "ADMIN" ? { fromUserId: user.id } : {}),
      ...(status ? { status: status as any } : {}),
    },
    include: {
      fromUser: { select: { id: true, firstName: true, lastName: true, username: true } },
      confirmedBy: { select: { id: true, firstName: true, lastName: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return jsonOk({ transfers });
}

/** POST /api/cash-transfers — ADMIN (или OWNER) создаёт запрос на передачу денег. */
export async function POST(req: NextRequest) {
  const auth = await requireAuth(req);
  if ("error" in auth) return auth.error;
  const { user } = auth;

  const body = await req.json().catch(() => null);
  if (!body) return jsonError("Некорректное тело запроса");

  const parsed = cashTransferCreateSchema.safeParse(body);
  if (!parsed.success) return zodErrorResponse(parsed.error);
  const data = parsed.data;

  const transfer = await db.cashTransfer.create({
    data: {
      fromUserId: user.id,
      amount: data.amount,
      method: data.method,
      comment: data.comment || null,
      status: "PENDING",
    },
  });

  await writeAudit({
    actorId: user.id,
    action: "cashTransfer.create",
    entityType: "CashTransfer",
    entityId: transfer.id,
    newValue: { amount: transfer.amount, method: transfer.method },
  });

  return jsonOk({ transfer }, 201);
}
