import { getSessionFromCookies } from "@/lib/auth/request-session";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getSessionFromCookies();
  if (!session) {
    return Response.json({ error: "認証が必要です" }, { status: 401 });
  }
  return Response.json({ ok: true, staffName: session.staffName ?? null });
}