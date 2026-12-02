import {
  getSessionFromCookies,
  staffLabelFromSession,
} from "@/lib/auth/request-session";
import { markAllUnreadRead } from "@/lib/read/unread-feed";

export const dynamic = "force-dynamic";

export async function POST() {
  const session = await getSessionFromCookies();
  if (!session) {
    return Response.json({ error: "未ログイン" }, { status: 401 });
  }
  const staff = staffLabelFromSession(session);
  const count = markAllUnreadRead(staff);
  return Response.json({ ok: true, marked: count });
}