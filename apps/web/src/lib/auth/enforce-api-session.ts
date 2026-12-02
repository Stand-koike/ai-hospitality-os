import { AUTH_COOKIE_NAME, isAuthBypassed } from "./config";
import { getSessionFromCookies } from "./request-session";
import { isSessionSidRevoked } from "./session-revoke";
import { parseSessionToken, type SessionPayload } from "./session-crypto";

function sessionTokenFromRequest(request?: Request): string | undefined {
  if (!request) return undefined;
  const raw = request.headers.get("cookie");
  if (!raw) return undefined;
  for (const part of raw.split(";")) {
    const [k, ...rest] = part.trim().split("=");
    if (k?.trim() === AUTH_COOKIE_NAME) {
      return decodeURIComponent(rest.join("=").trim());
    }
  }
  return undefined;
}

async function sessionFromToken(
  token: string | undefined,
): Promise<SessionPayload | null> {
  const payload = await parseSessionToken(token);
  if (payload?.sid && isSessionSidRevoked(payload.sid)) return null;
  return payload;
}

export async function enforceApiSession(
  request?: Request,
): Promise<{ session: SessionPayload } | Response> {
  if (request) {
    if (isAuthBypassed()) {
      return {
        session: {
          v: "2",
          exp: Math.floor(Date.now() / 1000) + 3600,
          staffName: "検証用スタッフ",
          sid: "bypass-sid",
        },
      };
    }
    const token = sessionTokenFromRequest(request);
    const payload = await sessionFromToken(token);
    if (!payload) {
      return Response.json({ error: "認証が必要です" }, { status: 401 });
    }
    return { session: payload };
  }

  const session = await getSessionFromCookies();
  if (!session) {
    return Response.json({ error: "認証が必要です" }, { status: 401 });
  }
  return { session };
}