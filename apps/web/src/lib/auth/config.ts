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
const WEAK_SECRET = /^(change-me|aaaa|test|password|1234)/i;

export function assertStrongSecret(secret: string, name: string) {
  if (secret.length < 16) {
    throw new Error(`${name} は16文字以上で設定してください。`);
  }
  const unique = new Set(secret);
  if (unique.size < 6) {
    throw new Error(`${name} の文字種が少なすぎます。`);
  }
  if (WEAK_SECRET.test(secret)) {
    throw new Error(`${name} は .env.example のままでは使えません。`);
  }
}

export function assertStrongPin(pin: string) {
  if (pin.length < 6) {
    throw new Error("STAFF_ACCESS_PIN は6桁以上にしてください。");
  }
  if (/^(\d)\1+$/.test(pin)) {
    throw new Error("STAFF_ACCESS_PIN が単調すぎます。");
  }
}

export function assertProductionAuthConfig(): void {
  if (process.env.NODE_ENV !== "production") return;
  if (process.env.LAN_AI_AUTH_DISABLED === "1") {
    throw new Error(
      "LAN_AI_AUTH_DISABLED は本番では使用できません。環境変数を削除してください。",
    );
  }
  const secret = process.env.AUTH_SESSION_SECRET?.trim() ?? "";
  const pin = getStaffPin();
  assertStrongSecret(secret, "AUTH_SESSION_SECRET");
  assertStrongPin(pin);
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