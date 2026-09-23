import { validQuoteDraft, type QuoteDraftInput } from "./quoteDraftCommand";

export type QuoteReceipt = { version: 1; confirmed: boolean; retired?: boolean; command: QuoteDraftInput };
const intent = (c: QuoteDraftInput) => JSON.stringify([c.job_id, c.patient_total_cents, c.included_minutes, c.guaranteed_cents, c.overtime_increment_cents]);
export function readQuoteReceipt(value: string | null): QuoteReceipt | null {
  if (!value) return null;
  try {
    const receipt = JSON.parse(value);
    if (receipt?.version !== 1 || typeof receipt.confirmed !== "boolean" || (receipt.retired !== undefined && typeof receipt.retired !== "boolean") || !validQuoteDraft(receipt.command)) throw new Error();
    return receipt;
  } catch {
    throw new Error("The saved draft attempt could not be read. Reconcile it with operations before submitting another quote.");
  }
}
export function prepareQuoteReceipt(command: QuoteDraftInput, previous: QuoteReceipt | null): QuoteReceipt {
  if (!validQuoteDraft(command)) throw new Error("Check the quote amounts and duration, then refresh the ledger.");
  if (previous && !previous.retired && intent(previous.command) === intent(command)) return previous;
  if (previous && !previous.retired && !previous.confirmed) throw new Error("A saved draft is awaiting confirmation. Retry that attempt before changing its details.");
  return { version: 1, confirmed: false, command };
}

// Retiring a retry receipt does not void a quote. A revised command still carries
// the freshly rendered version; the old and new attempt cannot both insert at it.
export function retireQuoteReceipt(receipt: QuoteReceipt, latestVersion: number): QuoteReceipt {
  if (!Number.isInteger(latestVersion) || latestVersion < receipt.command.expected_version) throw new Error("Refresh the current request before preparing a revision.");
  return { ...receipt, retired: true };
}
