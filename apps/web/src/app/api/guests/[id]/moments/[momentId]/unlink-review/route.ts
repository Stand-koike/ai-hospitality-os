import { getSessionFromCookies, staffLabelFromSession } from "@/lib/auth/request-session";
import { getGuestById } from "@/lib/repositories/guests";
import {
  listMomentsForGuest,
  setMomentUnlinkReview,
} from "@/lib/repositories/moments";
import { deletePrepChecklistForReservation } from "@/lib/repositories/prep-checklist";
import { getDb } from "@/db/client";
import { guestMoments } from "@/db/schema";
import { eq } from "drizzle-orm";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string; momentId: string }> };

export async function POST(request: Request, { params }: Params) {
  const { id, momentId } = await params;
  const guest = getGuestById(id);
  if (!guest) {
    return Response.json({ error: "お客様が見つかりません" }, { status: 404 });
  }
  const moment = listMomentsForGuest(id).find((m) => m.id === momentId);
  if (!moment) {
    return Response.json({ error: "記録が見つかりません" }, { status: 404 });
  }
  const body = (await request.json()) as { action?: "keep" | "discard" };
  void staffLabelFromSession(await getSessionFromCookies());

  if (body.action === "keep") {
    setMomentUnlinkReview(momentId, false);
    return Response.json({ ok: true });
  }
  if (body.action === "discard") {
    getDb().delete(guestMoments).where(eq(guestMoments.id, momentId)).run();
    if (moment.relatedReservationId) {
      deletePrepChecklistForReservation(moment.relatedReservationId);
    }
    return Response.json({ ok: true });
  }
  return Response.json({ error: "action が必要です" }, { status: 400 });
}