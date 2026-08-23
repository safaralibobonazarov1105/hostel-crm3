import { NextRequest } from "next/server";
import { requireAuth } from "@/lib/rbac";
import { jsonOk, withErrorHandling } from "@/lib/api-response";

export const runtime = "nodejs";

async function handleGET(req: NextRequest) {
  const auth = await requireAuth(req);
  if ("error" in auth) return auth.error;

  return jsonOk({ user: auth.user });
}

export const GET = withErrorHandling(handleGET);
