import {
  getSessionFromCookies,
  staffLabelFromSession,
} from "@/lib/auth/request-session";
import { mergeGuestsIntoOne } from "@/lib/resolution/merge-guests";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const body = (await request.json()) as {
    keepGuestId?: string;
    mergeGuestId?: string;
    reservationId?: string;
  };
  if (!body.keepGuestId || !body.mergeGuestId) {
    return Response.json({ error: "keepGuestId と mergeGuestId が必要です" }, { status: 400 });
  }
  const session = await getSessionFromCookies();
  const staff = staffLabelFromSession(session);
  try {
    mergeGuestsIntoOne({
      keepGuestId: body.keepGuestId,
      mergeGuestId: body.mergeGuestId,
      decidedBy: staff,
      reservationId: body.reservationId,
    });
    return Response.json({ ok: true, keepGuestId: body.keepGuestId });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "統合に失敗しました";
    return Response.json({ error: msg }, { status: 400 });
  }
}