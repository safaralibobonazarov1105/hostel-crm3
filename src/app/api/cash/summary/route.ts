import { NextRequest } from "next/server";
import { requireAuth } from "@/lib/rbac";
import { computeCashSummary } from "@/lib/money";
import { jsonError, jsonOk } from "@/lib/api-response";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/cash/summary?userId=&from=&to=
 * ADMIN может запросить только свою кассу. OWNER может передать
 * userId любого администратора (или свой). Без userId — своя касса.
 */
export async function GET(req: NextRequest) {
  const auth = await requireAuth(req);
  if ("error" in auth) return auth.error;
  const { user } = auth;

  const { searchParams } = req.nextUrl;
  const requestedUserId = searchParams.get("userId") || user.id;

  if (user.role === "ADMIN" && requestedUserId !== user.id) {
    return jsonError("Недостаточно прав для просмотра чужой кассы.", 403);
  }

  const from = searchParams.get("from") ? new Date(searchParams.get("from")!) : undefined;
  const to = searchParams.get("to") ? new Date(searchParams.get("to")!) : undefined;
  const range = from || to ? { from, to } : undefined;

  const [cash, cashless] = await Promise.all([
    computeCashSummary(requestedUserId, "CASH", range),
    computeCashSummary(requestedUserId, "CASHLESS", range),
  ]);

  return jsonOk({ userId: requestedUserId, cash, cashless });
}
