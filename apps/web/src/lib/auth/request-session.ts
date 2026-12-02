import { cookies } from "next/headers";
import { AUTH_COOKIE_NAME, isAuthBypassed } from "./config";
import { isSessionSidRevoked } from "./session-revoke";
import { parseSessionToken, type SessionPayload } from "./session-crypto";

const isProd = () => (process.env.NODE_ENV ?? "development") === "production";

export async function getSessionFromCookies(): Promise<SessionPayload | null> {
  const verifyStaff = process.env.VERIFY_SESSION_STAFF?.trim();
  if (verifyStaff) {
    if (isProd()) {
      throw new Error(
        "VERIFY_SESSION_STAFF は本番では使用できません。環境変数を削除してください。",
      );
    }
  const verifySid =
      process.env.VERIFY_SESSION_SID?.trim() || "verify-session-sid";
    return {
      v: "2",
      exp: Math.floor(Date.now() / 1000) + 3600,
      staffName: verifyStaff,
      sid: verifySid,
    };
  }
  if (isAuthBypassed()) {
    return {
      v: "2",
      exp: Math.floor(Date.now() / 1000) + 3600,
      staffName: "検証用スタッフ",
      sid: "bypass-sid",
    };
  }
  const jar = await cookies();
  const token = jar.get(AUTH_COOKIE_NAME)?.value;
  const payload = await parseSessionToken(token);
  if (payload?.sid && isSessionSidRevoked(payload.sid)) return null;
  return payload;
}

export function sessionSidFromSession(
  session: SessionPayload | null,
): string | null {
  return session?.sid?.trim() || null;
}

export function staffLabelFromSession(
  session: SessionPayload | null,
  fallback = "スタッフ",
): string {
  const name = session?.staffName?.trim();
  return name || fallback;
}