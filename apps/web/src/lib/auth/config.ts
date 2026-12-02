export const AUTH_COOKIE_NAME = "lan_ai_session";

/** CI / local verify HTTP checks: skip auth when unset in test env only. */
export function wouldBypassAuth(
  nodeEnv: string,
  lanDisabled: string | undefined,
): boolean {
  if (nodeEnv === "production") return false;
  return lanDisabled === "1";
}

export function isAuthBypassed(): boolean {
  return wouldBypassAuth(
    process.env.NODE_ENV ?? "development",
    process.env.LAN_AI_AUTH_DISABLED,
  );
}

/** Call at boot in production — throws if misconfigured. */
export function assertProductionAuthConfig(): void {
  if (process.env.NODE_ENV !== "production") return;
  if (process.env.LAN_AI_AUTH_DISABLED === "1") {
    throw new Error(
      "LAN_AI_AUTH_DISABLED は本番では使用できません。環境変数を削除してください。",
    );
  }
  getAuthSecret();
  if (!getStaffPin()) {
    throw new Error("本番では STAFF_ACCESS_PIN を設定してください。");
  }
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