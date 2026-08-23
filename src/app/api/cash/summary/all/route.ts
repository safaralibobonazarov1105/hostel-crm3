import { NextRequest } from "next/server";
import { requireRole } from "@/lib/rbac";
import { db } from "@/lib/db";
import { computeCashSummary } from "@/lib/money";
import { jsonOk } from "@/lib/api-response";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/cash/summary/all — касса КАЖДОГО администратора отдельно.
 * Только OWNER (спецификация, п.28). ADMIN не видит чужие кассы.
 */
export async function GET(req: NextRequest) {
  const auth = await requireRole(req, "OWNER");
  if ("error" in auth) return auth.error;

  const admins = await db.user.findMany({
    where: { role: "ADMIN" },
    orderBy: { createdAt: "asc" },
  });

  const summaries = await Promise.all(
    admins.map(async (admin) => {
      const [cash, cashless] = await Promise.all([
        computeCashSummary(admin.id, "CASH"),
        computeCashSummary(admin.id, "CASHLESS"),
      ]);
      return {
        userId: admin.id,
        firstName: admin.firstName,
        lastName: admin.lastName,
        username: admin.username,
        status: admin.status,
        cash,
        cashless,
      };
    })
  );

  return jsonOk({ admins: summaries });
}
