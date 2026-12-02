import { acknowledgeHandoffNote } from "@/lib/repositories/handoff";
import { markItemRead } from "@/lib/repositories/staff-read";
import {
  getSessionFromCookies,
  staffLabelFromSession,
} from "@/lib/auth/request-session";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string; noteId: string }> };

export async function POST(_request: Request, { params }: Props) {
  const { noteId } = await params;
  const session = await getSessionFromCookies();
  const staff = staffLabelFromSession(session);
  const updated = acknowledgeHandoffNote(noteId, staff);
  if (!updated) {
    return Response.json({ error: "申し送りが見つかりません" }, { status: 404 });
  }
  markItemRead(staff, "handoff", noteId);
  return Response.json({ note: updated });
}