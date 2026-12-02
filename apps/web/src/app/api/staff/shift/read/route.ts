import {
  getSessionFromCookies,
  staffLabelFromSession,
} from "@/lib/auth/request-session";
import { markStaffFeedRead } from "@/lib/repositories/staff-shift";

export const dynamic = "force-dynamic";

export async function POST() {
  const session = await getSessionFromCookies();
  if (!session) {
    return Response.json({ error: "未ログイン" }, { status: 401 });
  }
  const staffName = staffLabelFromSession(session);
  const state = markStaffFeedRead(staffName);
  return Response.json({ ok: true, lastSeenAt: state.lastSeenAt });
}