import { NextRequest } from "next/server";
import { requireAuth, requireRole } from "@/lib/rbac";
import { db } from "@/lib/db";
import { roomCreateSchema } from "@/lib/validate";
import { jsonError, jsonOk, zodErrorResponse } from "@/lib/api-response";
import { writeAudit } from "@/lib/audit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/rooms — визуальная карта комнат и мест с их занятостью.
 * Доступно и ADMIN, и OWNER.
 */
export async function GET(req: NextRequest) {
  const auth = await requireAuth(req);
  if ("error" in auth) return auth.error;

  const rooms = await db.room.findMany({
    include: {
      beds: {
        include: {
          stays: {
            where: { checkedOutAt: null },
            include: { guest: true },
            take: 1,
          },
        },
      },
    },
    orderBy: { createdAt: "asc" },
  });

  const shaped = rooms.map((room) => ({
    id: room.id,
    name: room.name,
    beds: room.beds.map((bed) => {
      const activeStay = bed.stays[0];
      return {
        id: bed.id,
        label: bed.label,
        occupied: !!activeStay,
        guest: activeStay
          ? {
              stayId: activeStay.id,
              firstName: activeStay.guest.firstName,
              lastName: activeStay.guest.lastName,
              checkOut: activeStay.checkOut,
            }
          : null,
      };
    }),
  }));

  return jsonOk({ rooms: shaped });
}

/**
 * POST /api/rooms — создать комнату с N местами. Только OWNER
 * (спецификация: "OWNER... управляет комнатами; управляет местами").
 */
export async function POST(req: NextRequest) {
  const auth = await requireRole(req, "OWNER");
  if ("error" in auth) return auth.error;
  const { user } = auth;

  const body = await req.json().catch(() => null);
  if (!body) return jsonError("Некорректное тело запроса");

  const parsed = roomCreateSchema.safeParse(body);
  if (!parsed.success) return zodErrorResponse(parsed.error);
  const { name, bedsCount } = parsed.data;

  const room = await db.room.create({
    data: {
      name,
      beds: {
        create: Array.from({ length: bedsCount }, (_, i) => ({ label: `Место ${i + 1}` })),
      },
    },
    include: { beds: true },
  });

  await writeAudit({
    actorId: user.id,
    action: "room.create",
    entityType: "Room",
    entityId: room.id,
    newValue: { name, bedsCount },
  });

  return jsonOk({ room }, 201);
}
