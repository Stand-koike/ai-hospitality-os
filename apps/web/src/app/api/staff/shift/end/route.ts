import {
  getSessionFromCookies,
  staffLabelFromSession,
} from "@/lib/auth/request-session";
import { buildShiftEndSummary } from "@/lib/handoff/shift-summary";
import { endStaffShift, resolveShiftStart } from "@/lib/repositories/staff-shift";

export const dynamic = "force-dynamic";

export async function POST() {
  const session = await getSessionFromCookies();
  if (!session) {
    return Response.json({ error: "未ログイン" }, { status: 401 });
  }
  const staffName = staffLabelFromSession(session);
  const shiftStartedAt = resolveShiftStart(staffName, session.shiftStartedAt);
  const summary = buildShiftEndSummary(staffName, shiftStartedAt);
  const state = endStaffShift(staffName);
  return Response.json({
    ok: true,
    lastShiftEndedAt: state.lastShiftEndedAt,
    summary,
  });
}