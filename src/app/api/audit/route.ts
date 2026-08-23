import { NextRequest } from "next/server";
import { requireRole } from "@/lib/rbac";
import { db } from "@/lib/db";
import { jsonOk } from "@/lib/api-response";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/audit?page=&pageSize=&actorId=&action=
 * Полный журнал действий. Только OWNER. Записи никогда не
 * редактируются и не удаляются.
 */
export async function GET(req: NextRequest) {
  const auth = await requireRole(req, "OWNER");
  if ("error" in auth) return auth.error;

  const { searchParams } = req.nextUrl;
  const page = Math.max(1, Number(searchParams.get("page") || 1));
  const pageSize = Math.min(200, Math.max(1, Number(searchParams.get("pageSize") || 50)));
  const actorId = searchParams.get("actorId") || undefined;
  const action = searchParams.get("action") || undefined;

  const where = {
    ...(actorId ? { actorId } : {}),
    ...(action ? { action: { contains: action } } : {}),
  };

  const [logs, total] = await Promise.all([
    db.auditLog.findMany({
      where,
      include: { actor: { select: { firstName: true, lastName: true, username: true, role: true } } },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    db.auditLog.count({ where }),
  ]);

  return jsonOk({ logs, total, page, pageSize });
}
