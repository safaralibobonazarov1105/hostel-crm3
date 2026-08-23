import { NextRequest } from "next/server";
import { requireAuth } from "@/lib/rbac";
import { jsonOk } from "@/lib/api-response";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req);
  if ("error" in auth) return auth.error;

  return jsonOk({ user: auth.user });
}
