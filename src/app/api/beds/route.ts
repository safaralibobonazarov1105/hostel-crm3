import { NextRequest } from "next/server";
import { requireRole } from "@/lib/rbac";
import { db } from "@/lib/db";
import { jsonError, jsonOk } from "@/lib/api-response";
import { writeAudit } from "@/lib/audit";
import { z } from "zod";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const addBedSchema = z.object({
  roomId: z.string().min(1),
  label: z.string().trim().min(1, "Укажите название места"),
});

/** POST /api/beds — добавить одно место в существующую комнату. OWNER. */
export async function POST(req: NextRequest) {
  const auth = await requireRole(req, "OWNER");
  if ("error" in auth) return auth.error;
  const { user } = auth;

  const body = await req.json().catch(() => null);
  const parsed = addBedSchema.safeParse(body);
  if (!parsed.success) return jsonError(parsed.error.errors[0]?.message || "Некорректные данные", 422);

  const room = await db.room.findUnique({ where: { id: parsed.data.roomId } });
  if (!room) return jsonError("Комната не найдена", 404);

  const existing = await db.bed.findFirst({ where: { roomId: room.id, label: parsed.data.label } });
  if (existing) return jsonError("Место с таким названием уже существует в этой комнате", 409);

  const bed = await db.bed.create({ data: { roomId: room.id, label: parsed.data.label } });

  await writeAudit({
    actorId: user.id,
    action: "bed.create",
    entityType: "Bed",
    entityId: bed.id,
    newValue: { roomId: room.id, label: bed.label },
  });

  return jsonOk({ bed }, 201);
}
