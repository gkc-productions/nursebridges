export function authErrorMessage(error: unknown) {
  if (error instanceof Error) return error.message;
  if (typeof error === "string") return error;
  if (error && typeof error === "object" && "message" in error) {
    const message = (error as { message?: unknown }).message;
    return typeof message === "string" ? message : "";
  }
  return "";
}

export function isInvalidRefreshTokenError(error: unknown) {
  const message = authErrorMessage(error);
  return /invalid refresh token|refresh token not found|refresh token.*not found/i.test(message);
}

export const expiredSessionMessage = "Your saved sign-in expired. Please sign in again.";
