import { NextRequest } from "next/server";
import { requireRole } from "@/lib/rbac";
import { db } from "@/lib/db";
import { jsonError, jsonOk } from "@/lib/api-response";
import { writeAudit } from "@/lib/audit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/cash-transfers/[id]/confirm — только OWNER.
 * Нельзя подтвердить собственную передачу (защита от самоподтверждения,
 * спецификация п.25).
 */
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requireRole(req, "OWNER");
  if ("error" in auth) return auth.error;
  const { user } = auth;

  const transfer = await db.cashTransfer.findUnique({ where: { id: params.id } });
  if (!transfer) return jsonError("Передача не найдена", 404);
  if (transfer.status !== "PENDING") return jsonError("Эта передача уже обработана", 409);
  if (transfer.fromUserId === user.id) {
    return jsonError("Нельзя подтвердить собственную передачу денег.", 403);
  }

  const updated = await db.cashTransfer.update({
    where: { id: transfer.id },
    data: { status: "CONFIRMED", confirmedById: user.id, confirmedAt: new Date() },
  });

  await writeAudit({
    actorId: user.id,
    action: "cashTransfer.confirm",
    entityType: "CashTransfer",
    entityId: updated.id,
    newValue: { amount: updated.amount, fromUserId: updated.fromUserId },
  });

  return jsonOk({ transfer: updated });
}
