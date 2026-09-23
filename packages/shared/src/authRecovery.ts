/** Safe, actionable copy only. Never surface raw provider messages or credentials. */
export function isInvalidRefreshTokenError(error: unknown): boolean {
  const value = error && typeof error === "object" ? error as { code?: unknown; message?: unknown } : {};
  return value.code === "refresh_token_not_found" || value.code === "refresh_token_already_used" ||
    /invalid refresh token|refresh token.*not found/i.test(typeof error === "string" ? error : typeof value.message === "string" ? value.message : "");
}
export const expiredSessionMessage = "Your saved sign-in expired. Please sign in again.";
export function signInErrorMessage(error: unknown): string {
  const value = error && typeof error === "object" ? error as { code?: unknown; status?: unknown; name?: unknown; message?: unknown } : {};
  if (isInvalidRefreshTokenError(error)) return expiredSessionMessage;
  if (value.code === "invalid_credentials") return "Email or password is incorrect. Check both and try again.";
  if (value.code === "email_not_confirmed") return "Confirm your invitation email before signing in.";
  if (value.status === 429 || value.code === "over_request_rate_limit") return "Too many attempts. Wait a few minutes before trying again.";
  if (value.name === "AuthRetryableFetchError" || /network request failed|failed to fetch|networkerror/i.test(String(value.message ?? ""))) return "Unable to reach sign-in. Check your connection and try again. Your saved session has not been cleared.";
  return "Sign-in is temporarily unavailable. Try again or contact support.";
}

/** AppState integration kept dependency-free so lifecycle behavior is testable. */
export function manageAuthRefresh(auth: { startAutoRefresh(): unknown; stopAutoRefresh(): unknown }, state: {
  currentState: string | null;
  addEventListener(event: "change", listener: (state: string) => void): { remove(): void };
}) {
  const sync = (next: string | null) => { if (next === "active") auth.startAutoRefresh(); else auth.stopAutoRefresh(); };
  sync(state.currentState);
  const subscription = state.addEventListener("change", sync);
  return () => { subscription.remove(); auth.stopAutoRefresh(); };
}
