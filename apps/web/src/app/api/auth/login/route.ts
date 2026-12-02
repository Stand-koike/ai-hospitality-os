import { AUTH_COOKIE_NAME } from "@/lib/auth/config";
import {
  checkLoginAllowed,
  clientAddressFromRequest,
  globalLoginSlowdownMs,
  recordLoginFailure,
  recordLoginSuccess,
} from "@/lib/auth/login-rate-limit";
import { normalizeStaffDisplayName } from "@/lib/auth/staff-name-normalize";
import { isUsableStaffDisplayName } from "@/lib/auth/staff-display-name";
import {
  MAX_AGE_SECONDS,
  createSessionToken,
} from "@/lib/auth/session-crypto";
import { validatePin } from "@/lib/auth/session";
import { ensureStaffProfileOnLogin } from "@/lib/repositories/staff-read";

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
  const staffName =
    typeof o.staffName === "string" ? normalizeStaffDisplayName(o.staffName) : "";

  if (!isUsableStaffDisplayName(staffName)) {
    return Response.json(
      { error: "表示名を入力してください（申し送り・記録に使用されます）。" },
      { status: 400 },
    );
  }

  if (!checkLoginAllowed(request, staffName)) {
    return Response.json(
      {
        error:
          "試行回数が多すぎます。この端末ではしばらく待ってから再度お試しください。",
      },
      { status: 429 },
    );
  }

  const slowMs = globalLoginSlowdownMs();
  if (slowMs > 0) {
    await new Promise((r) => setTimeout(r, Math.min(slowMs, 12_000)));
  }

  if (!validatePin(pin)) {
    recordLoginFailure(request, staffName);
    return Response.json({ error: "PIN が正しくありません" }, { status: 401 });
  }

  recordLoginSuccess(request, staffName);
  ensureStaffProfileOnLogin(staffName);
  const token = await createSessionToken({ staffName });
  const response = Response.json({ ok: true });
  void clientAddressFromRequest(request);
  response.headers.append(
    "Set-Cookie",
    `${AUTH_COOKIE_NAME}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${MAX_AGE_SECONDS}${
      process.env.NODE_ENV === "production" ? "; Secure" : ""
    }`,
  );
  return response;
}