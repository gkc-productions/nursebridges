import { NextRequest } from "next/server";
import { requireAdmin } from "../../../../lib/adminAuth";
import { draftQuote } from "../../../../lib/quoteDraftCommand";
import { adminJson } from "../../../../lib/requestId";
import { supabaseAdmin } from "../../../../lib/supabaseAdmin";
import { hasOperationsAccess } from "../../../../lib/operationsAccess";

const ledgerEnabled = process.env.COMMERCIAL_LEDGER_ENABLED === "true";

async function canAccessFinance(adminUserId: string) {
  const [roster, member] = await Promise.all([
    supabaseAdmin.from("admin_team_members").select("admin_user_id", { count: "exact", head: true }),
    supabaseAdmin.from("admin_team_members").select("operations_role,active").eq("admin_user_id", adminUserId).maybeSingle()
  ]);
  return hasOperationsAccess(roster, member, ["finance", "supervisor"]);
}

export async function GET(request: NextRequest) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return adminJson(request, { error: auth.error }, { status: auth.status });
  if (!await canAccessFinance(auth.user.id)) return adminJson(request, { error: "Active finance or supervisor role required" }, { status: 403 });
  const [quotes, earnings, requests] = await Promise.all([
    supabaseAdmin.from("care_quotes").select("id,job_id,version,currency,patient_total_cents,guaranteed_cents,included_minutes,overtime_increment_minutes,overtime_increment_cents,status,patient_authorized_at,created_at").order("created_at", { ascending: false }).limit(250),
    supabaseAdmin.from("nurse_earning_records").select("id,job_id,nurse_user_id,quote_id,currency,guaranteed_cents,adjustment_cents,status,available_at,paid_at,created_at").order("created_at", { ascending: false }).limit(250),
    supabaseAdmin.from("jobs").select("id,title,status,start_time,assigned_nurse_user_id,care_quotes(version)").in("status", ["open", "assigned"]).order("created_at", { ascending: false }).limit(250)
  ]);
  if (quotes.error || earnings.error || requests.error) return adminJson(request, { error: "Unable to load finance ledger" }, { status: 400 });
  return adminJson(request, { actor_id: auth.user.id, ledger_enabled: ledgerEnabled, payment_processing_enabled: false, quotes: quotes.data ?? [], earnings: earnings.data ?? [], requests: (requests.data ?? []).map(({ care_quotes, ...job }) => ({ ...job, latest_quote_version: Math.max(0, ...(care_quotes ?? []).map(quote => quote.version)) })) });
}
export async function POST(request: NextRequest) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return adminJson(request, { error: auth.error }, { status: auth.status });
  if (!await canAccessFinance(auth.user.id)) return adminJson(request, { error: "Active finance or supervisor role required" }, { status: 403 });
  const result = await draftQuote(await request.json().catch(() => null), auth.user.id, ledgerEnabled,
    (name, args) => supabaseAdmin.rpc(name, args));
  return adminJson(request, result.body, { status: result.status });
}
