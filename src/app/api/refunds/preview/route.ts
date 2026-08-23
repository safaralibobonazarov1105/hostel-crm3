import { NextRequest } from "next/server";
import { requireAuth } from "@/lib/rbac";
import { db } from "@/lib/db";
import { computeRefundPreview } from "@/lib/money";
import { refundPreviewSchema } from "@/lib/validate";
import { jsonError, jsonOk, zodErrorResponse } from "@/lib/api-response";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/refunds/preview
 * Считает доступную к возврату сумму, ничего не создавая в базе.
 * Пользователь видит эту сумму и явно подтверждает её перед тем,
 * как вызвать POST /api/refunds (спецификация, п.19).
 */
export async function POST(req: NextRequest) {
  const auth = await requireAuth(req);
  if ("error" in auth) return auth.error;

  const body = await req.json().catch(() => null);
  const parsed = refundPreviewSchema.safeParse(body);
  if (!parsed.success) return zodErrorResponse(parsed.error);

  const stay = await db.stay.findUnique({
    where: { id: parsed.data.stayId },
    include: { payments: { where: { isSuperseded: false } }, refunds: true },
  });
  if (!stay) return jsonError("Проживание не найдено", 404);

  const preview = computeRefundPreview(stay, stay.payments, stay.refunds);
  return jsonOk({ preview });
}
