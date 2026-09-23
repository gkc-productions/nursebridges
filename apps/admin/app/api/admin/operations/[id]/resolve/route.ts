import { NextRequest } from "next/server";
import { requireAdmin } from "../../../../../../lib/adminAuth";
import { adminJson } from "../../../../../../lib/requestId";
import { supabaseAdmin } from "../../../../../../lib/supabaseAdmin";
import { resolveVisitException } from "../../../../../../lib/visitException";

export async function POST(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return adminJson(request, { error: auth.error }, { status: auth.status });
  const { id } = await context.params;
  const input = await request.json().catch(() => null);
  const result = await resolveVisitException(input, auth.user.id, id, (name, args) => supabaseAdmin.rpc(name, args));
  return adminJson(request, result.body, { status: result.status });
}
