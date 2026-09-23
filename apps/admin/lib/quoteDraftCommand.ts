const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const integer = (value: unknown, min: number, max = 2147483647): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= min && value <= max;

export type QuoteDraftInput = {
  job_id: string; request_key: string; expected_version: number; expected_nurse_id: string | null;
  patient_total_cents: number; included_minutes: number; guaranteed_cents: number; overtime_increment_cents: number;
};
export function validQuoteDraft(input: unknown): input is QuoteDraftInput {
  if (!input || typeof input !== "object") return false;
  const b = input as Record<string, unknown>;
  return typeof b.job_id === "string" && uuid.test(b.job_id) && typeof b.request_key === "string" && uuid.test(b.request_key)
    && integer(b.expected_version, 0, 2147483646)
    && (b.expected_nurse_id === null || typeof b.expected_nurse_id === "string" && uuid.test(b.expected_nurse_id))
    && integer(b.patient_total_cents, 0) && integer(b.guaranteed_cents, 0) && b.guaranteed_cents <= b.patient_total_cents
    && integer(b.included_minutes, 30, 1440) && integer(b.overtime_increment_cents, 0);
}

export async function draftQuote(input: unknown, actorId: string, ledgerEnabled: boolean,
  rpc: (name: string, args: Record<string, unknown>) => PromiseLike<{ data: unknown; error: { code?: string } | null }>) {
  if (!ledgerEnabled) return { status: 423, body: { error: "Commercial ledger writes are disabled pending legal and operational approval." } };
  if (!validQuoteDraft(input)) return { status: 400, body: { error: "Refresh the ledger and check the quote amounts, duration, and request details." } };
  const result = await rpc("draft_care_quote", {
    p_actor_id: actorId, p_job_id: input.job_id, p_request_key: input.request_key,
    p_expected_version: input.expected_version, p_expected_nurse_id: input.expected_nurse_id,
    p_patient_total_cents: input.patient_total_cents, p_included_minutes: input.included_minutes,
    p_guaranteed_cents: input.guaranteed_cents, p_overtime_increment_cents: input.overtime_increment_cents
  });
  if (!result.error) return { status: 201, body: { quote: result.data } };
  const code = result.error.code;
  const status = code === "42501" ? 403 : code === "P0002" ? 404 : ["40001", "23505", "23514", "40P01"].includes(code ?? "") ? 409 : 503;
  return { status, body: { error: status === 403 ? "Active finance or supervisor role required." : status === 409
    ? "The request, quote, or earnings changed. Reconcile this attempt, then refresh before starting another draft."
    : "Unable to confirm the draft. Retry the saved attempt to check its result safely." } };
}
