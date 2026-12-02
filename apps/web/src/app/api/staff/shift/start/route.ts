import {
  getSessionFromCookies,
  staffLabelFromSession,
} from "@/lib/auth/request-session";
import { appendSessionCookie } from "@/lib/auth/session-cookie";
import { startStaffShift } from "@/lib/repositories/staff-shift";

export const dynamic = "force-dynamic";

export async function POST() {
  const session = await getSessionFromCookies();
  if (!session) {
    return Response.json({ error: "未ログイン" }, { status: 401 });
  }
  const staffName = staffLabelFromSession(session);
  const state = startStaffShift(staffName);
  const response = Response.json({
    ok: true,
    currentShiftStartedAt: state.currentShiftStartedAt,
  });
  await appendSessionCookie(response, {
    staffName: session.staffName,
    shiftStartedAt: state.currentShiftStartedAt,
  });
  return response;
}