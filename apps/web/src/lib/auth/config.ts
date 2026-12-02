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
const FORBIDDEN_SECRETS_LIST = [
  "dev-only-insecure-auth-secret",
  "change-me-minimum-16-characters",
  "verify-test-secret-key-32chars",
  "change-me",
  "password",
  "1234",
];

const FORBIDDEN_PINS = new Set([
  "123456",
  "121212",
  "abcdef",
  "000000",
  "111111",
  "654321",
  "123123",
  "112233",
  "135790",
  "987650",
  "qwerty",
  "dev-pin",
  "change-me-to-a-strong-shared-pin",
]);

const KEYBOARD_ROWS = ["qwertyuiop", "asdfghjkl", "zxcvbnm", "1234567890"];

function isSequentialPin(pin: string): boolean {
  if (!/^\d+$/.test(pin) || pin.length < 6) return false;
  let asc = true;
  let desc = true;
  for (let i = 1; i < pin.length; i++) {
    const d = Number(pin[i]) - Number(pin[i - 1]);
    if (d !== 1) asc = false;
    if (d !== -1) desc = false;
  }
  return asc || desc;
}

const FORBIDDEN_SECRET_SUBSTRINGS = [
  "verify-test",
  "change-me",
  "password",
  "dev-only-insecure",
];

function secretForbidden(secret: string): boolean {
  const lower = secret.toLowerCase();
  if (FORBIDDEN_SECRETS_LIST.some((s) => s.toLowerCase() === lower)) return true;
  if (FORBIDDEN_SECRET_SUBSTRINGS.some((s) => lower.includes(s))) return true;
  return false;
}

function pinKeyboardRun(pin: string): boolean {
  const lower = pin.toLowerCase();
  for (const row of KEYBOARD_ROWS) {
    if (row.includes(lower) || [...row].reverse().join("").includes(lower)) {
      return true;
    }
  }
  return false;
}

export function assertStrongSecret(secret: string, name: string) {
  if (secretForbidden(secret)) {
    throw new Error(`${name} はリポジトリのサンプル値のままでは使えません。`);
  }
  if (secret.length < 16) {
    throw new Error(`${name} は16文字以上で設定してください。`);
  }
  const unique = new Set(secret);
  if (unique.size < 6) {
    throw new Error(`${name} の文字種が少なすぎます。`);
  }
}

export function assertStrongPin(pin: string) {
  if (pin.length < 6) {
    throw new Error("STAFF_ACCESS_PIN は6桁以上にしてください。");
  }
  const pinLower = pin.toLowerCase();
  if (FORBIDDEN_PINS.has(pin) || FORBIDDEN_PINS.has(pinLower)) {
    throw new Error("STAFF_ACCESS_PIN が辞書的に弱すぎます。");
  }
  if (pinKeyboardRun(pin)) {
    throw new Error("STAFF_ACCESS_PIN がキーボード配列のままでは使えません。");
  }
  if (/^(\d)\1+$/.test(pin) || /^(.)\1+$/.test(pin)) {
    throw new Error("STAFF_ACCESS_PIN が単調すぎます。");
  }
  if (isSequentialPin(pin)) {
    throw new Error("STAFF_ACCESS_PIN が連続桁のままでは使えません。");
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
  if (process.env.VERIFY_SESSION_STAFF?.trim()) {
    throw new Error(
      "VERIFY_SESSION_STAFF は本番では使用できません。環境変数を削除してください。",
    );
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