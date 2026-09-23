import { NextRequest } from "next/server";
import { requireAdmin } from "../../../../../lib/adminAuth";
import { adminJson } from "../../../../../lib/requestId";
import { supabaseAdmin } from "../../../../../lib/supabaseAdmin";
import { transitionRecurringCare } from "../../../../../lib/recurringCareCommand";

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return adminJson(request, { error: auth.error }, { status: auth.status });
  const { id } = await params;
  const input = await request.json().catch(() => null);
  const result = await transitionRecurringCare(input, id, auth.user.id, (name, args) => supabaseAdmin.rpc(name, args));
  return adminJson(request, result.body, { status: result.status });
}
