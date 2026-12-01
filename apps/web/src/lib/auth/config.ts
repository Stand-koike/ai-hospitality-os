export const AUTH_COOKIE_NAME = "lan_ai_session";

/** CI / local verify HTTP checks: skip auth when unset in test env only. */
export function isAuthBypassed(): boolean {
  return process.env.LAN_AI_AUTH_DISABLED === "1";
}

/** When unset in dev, a default is used only if NODE_ENV=development (see validatePin). */
export function getStaffPin(): string {
  return process.env.STAFF_ACCESS_PIN?.trim() ?? "";
}

export function getAuthSecret(): string {
  const secret = process.env.AUTH_SESSION_SECRET?.trim();
  if (secret && secret.length >= 16) return secret;
  if (
    process.env.NODE_ENV === "development" ||
    process.env.NODE_ENV === "test" ||
    isAuthBypassed()
  ) {
    return "dev-only-insecure-auth-secret";
  }
  throw new Error("AUTH_SESSION_SECRET must be set (min 16 chars)");
}

export function isAuthConfigured(): boolean {
  try {
    getAuthSecret();
    return getStaffPin().length > 0;
  } catch {
    return false;
  }
}