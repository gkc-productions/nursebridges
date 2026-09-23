export class RecurringRetryError extends Error {}
type Receipt = { version: 1; key: string; intent: string; payload: string; confirmed: boolean };

// Not a credential: the server scopes this key to the authenticated patient.
function newKey() {
  return `recurring-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
}

export function recurringReceiptStorageKey(api: string, user: string, job: string) {
  // Encode rather than replace punctuation, so different hosts/paths cannot alias.
  const encodedApi = Array.from(api.replace(/\/$/, ""), c => c.codePointAt(0)!.toString(16).padStart(6, "0")).join("");
  return `recurring.v1.${user}.${job}.${encodedApi}`;
}

// Intent excludes generated date/time defaults. A later retry must send the exact
// original payload, even if the clock moved or source data has since refreshed.
export async function prepareRecurringRequest(intent: string, payload: string, read: () => Promise<string | null>, write: (value: string) => Promise<void>): Promise<Receipt> {
  const previous = await read();
  if (previous) {
    let receipt: Receipt;
    try {
      receipt = JSON.parse(previous);
      if (receipt?.version !== 1 || typeof receipt.key !== "string" || receipt.key.length < 16 || typeof receipt.intent !== "string" || typeof receipt.payload !== "string" || typeof receipt.confirmed !== "boolean") throw new Error();
      if (!JSON.parse(receipt.payload)?.source_job_id) throw new Error();
    } catch {
      throw new RecurringRetryError("The saved recurring request could not be read. Ask operations to reconcile it before submitting again.");
    }
    if (receipt.intent === intent) return receipt;
    if (!receipt.confirmed) throw new RecurringRetryError("A recurring request is awaiting confirmation. Retry its original cadence and nurse preference before requesting a different pattern.");
  }
  const receipt: Receipt = { version: 1, key: newKey(), intent, payload, confirmed: false };
  await write(JSON.stringify(receipt)); // If secure storage fails, do not submit.
  return receipt;
}
