import {
  getSessionFromCookies,
  staffLabelFromSession,
} from "@/lib/auth/request-session";
import type { ReadItemKind } from "@/db/schema";
import { markItemRead } from "@/lib/repositories/staff-read";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const session = await getSessionFromCookies();
  if (!session) {
    return Response.json({ error: "未ログイン" }, { status: 401 });
  }
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "JSON が不正です" }, { status: 400 });
  }
  const o = body as { kind?: unknown; id?: unknown };
  const kind = o.kind === "handoff" || o.kind === "moment" ? o.kind : null;
  const id = typeof o.id === "string" ? o.id : "";
  if (!kind || !id) {
    return Response.json({ error: "kind と id が必要です" }, { status: 400 });
  }
  const staff = staffLabelFromSession(session);
  markItemRead(staff, kind as ReadItemKind, id);
  return Response.json({ ok: true });
}