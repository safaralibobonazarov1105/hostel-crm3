import { NextRequest } from "next/server";
import { requireRole } from "@/lib/rbac";
import { db } from "@/lib/db";
import { jsonError, jsonOk } from "@/lib/api-response";
import { writeAudit } from "@/lib/audit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** POST /api/users/[id]/unblock — разблокировать ADMIN. Только OWNER. */
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requireRole(req, "OWNER");
  if ("error" in auth) return auth.error;
  const { user } = auth;

  const target = await db.user.findUnique({ where: { id: params.id } });
  if (!target) return jsonError("Пользователь не найден", 404);

  const updated = await db.user.update({ where: { id: target.id }, data: { status: "ACTIVE" } });

  await writeAudit({
    actorId: user.id,
    action: "user.unblock",
    entityType: "User",
    entityId: updated.id,
    oldValue: { status: "BLOCKED" },
    newValue: { status: "ACTIVE" },
  });

  return jsonOk({ user: updated });
}
