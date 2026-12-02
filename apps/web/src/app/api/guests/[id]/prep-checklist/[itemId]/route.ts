import {
  getSessionFromCookies,
  staffLabelFromSession,
} from "@/lib/auth/request-session";
import { togglePrepChecklistItem } from "@/lib/repositories/prep-checklist";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string; itemId: string }> };

export async function POST(request: Request, { params }: Props) {
  const { itemId } = await params;
  const session = await getSessionFromCookies();
  const staff = staffLabelFromSession(session);
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "JSON が不正です" }, { status: 400 });
  }
  const parsed = body as { checked?: boolean; reservationId?: string };
  const checked = parsed.checked === true;
  const { id: guestId } = await params;
  if (!parsed.reservationId) {
    return Response.json({ error: "reservationId が必要です" }, { status: 400 });
  }
  try {
    togglePrepChecklistItem(itemId, staff, checked, {
      guestId,
      reservationId: parsed.reservationId,
    });
  } catch {
    return Response.json({ error: "項目が見つからないか、別の予約の項目です" }, { status: 403 });
  }
  return Response.json({ ok: true });
}