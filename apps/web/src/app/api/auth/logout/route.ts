import { AUTH_COOKIE_NAME } from "@/lib/auth/config";
import { getSessionFromCookies } from "@/lib/auth/request-session";
import { revokeSessionSid } from "@/lib/auth/session-revoke";

export const dynamic = "force-dynamic";

export async function POST() {
  const session = await getSessionFromCookies();
  revokeSessionSid(session?.sid);
  const response = Response.json({ ok: true });
  response.headers.append(
    "Set-Cookie",
    `${AUTH_COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${
      process.env.NODE_ENV === "production" ? "; Secure" : ""
    }`,
  );
  return response;
}