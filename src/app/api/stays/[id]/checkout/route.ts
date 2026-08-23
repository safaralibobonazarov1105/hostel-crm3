import { NextRequest } from "next/server";
import { requireAuth } from "@/lib/rbac";
import { db } from "@/lib/db";
import { jsonError, jsonOk } from "@/lib/api-response";
import { writeAudit } from "@/lib/audit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/stays/[id]/checkout — выселение.
 * Освобождает место (checkedOutAt проставлен => Bed автоматически
 * считается свободным, т.к. свободность = отсутствие Stay с
 * checkedOutAt: null на этом bedId). История не удаляется.
 */
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requireAuth(req);
  if ("error" in auth) return auth.error;
  const { user } = auth;

  const stay = await db.stay.findUnique({ where: { id: params.id } });
  if (!stay) return jsonError("Проживание не найдено", 404);
  if (stay.checkedOutAt) return jsonError("Гость уже выселен", 409);

  const updated = await db.stay.update({
    where: { id: stay.id },
    data: { checkedOutAt: new Date() },
  });

  await writeAudit({
    actorId: user.id,
    action: "stay.checkout",
    entityType: "Stay",
    entityId: updated.id,
    newValue: { checkedOutAt: updated.checkedOutAt },
  });

  return jsonOk({ ok: true });
}
