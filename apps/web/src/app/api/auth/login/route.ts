import { AUTH_COOKIE_NAME } from "@/lib/auth/config";
import {
  MAX_AGE_SECONDS,
  createSessionToken,
} from "@/lib/auth/session-crypto";
import { validatePin } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "JSON が不正です" }, { status: 400 });
  }

  const o = body as { pin?: unknown; staffName?: unknown };
  const pin = typeof o.pin === "string" ? o.pin : "";
  const staffName = typeof o.staffName === "string" ? o.staffName : "";

  if (!validatePin(pin)) {
    return Response.json({ error: "PIN が正しくありません" }, { status: 401 });
  }

  const token = await createSessionToken({
    staffName: staffName.trim() || undefined,
  });
  const response = Response.json({ ok: true });
  response.headers.append(
    "Set-Cookie",
    `${AUTH_COOKIE_NAME}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${MAX_AGE_SECONDS}${
      process.env.NODE_ENV === "production" ? "; Secure" : ""
    }`,
  );
  return response;
}