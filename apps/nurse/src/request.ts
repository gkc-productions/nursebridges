export async function requestJson<T>(url: string, init: RequestInit = {}, timeoutMs = 20_000): Promise<T> {
  const controller = new AbortController();
  const abort = () => controller.abort();
  if (init.signal?.aborted) controller.abort();
  init.signal?.addEventListener("abort", abort, { once: true });
  let timedOut = false;
  const timer = setTimeout(() => { timedOut = true; controller.abort(); }, timeoutMs);
  try {
    const response = await fetch(url, { ...init, signal: controller.signal });
    const text = await response.text();
    let data: unknown = {};
    try { data = text ? JSON.parse(text) : {}; }
    catch { throw new Error("The care service returned an unexpected response. Please try again."); }
    if (!response.ok) {
      // Never echo an upstream response body: it may contain private details or HTML.
      const message = response.status === 401 ? "Your sign-in expired. Please sign in again."
        : response.status === 403 ? "You do not have access to this action. Refresh your workspace or contact operations."
        : response.status === 409 ? "This visit changed or the action is not ready. Refresh the visit and review the requirements."
        : response.status === 429 ? "Too many requests. Please wait a moment and try again."
        : "The request could not be completed. Check the details and try again.";
      throw new Error(message);
    }
    return data as T;
  } catch (error) {
    if (timedOut) throw new Error("The care service took too long to respond. Refresh to check whether your action was saved before retrying.");
    if (controller.signal.aborted) throw new Error("The request was interrupted. Refresh before retrying.");
    if (error instanceof TypeError) throw new Error("Unable to connect to the care service. Check your connection and try again.");
    throw error;
  } finally {
    clearTimeout(timer);
    init.signal?.removeEventListener("abort", abort);
  }
}
