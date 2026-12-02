import {
  getSessionFromCookies,
  staffLabelFromSession,
} from "@/lib/auth/request-session";
import { isUsableStaffDisplayName } from "@/lib/auth/staff-display-name";
import { getGuestById } from "@/lib/repositories/guests";
import {
  appendRepeatMatchDecisionLog,
} from "@/lib/repositories/decision-log";
import { getDb } from "@/db/client";
import { guestMoments } from "@/db/schema";
import { eq } from "drizzle-orm";
import { setMomentHidden, setMomentUnlinkReview } from "@/lib/repositories/moments";
import { listReservations } from "@/lib/repositories/reservations";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string; momentId: string }> };

export async function POST(request: Request, { params }: Params) {
  const session = await getSessionFromCookies();
  if (!session) {
    return Response.json({ error: "ログインが必要です" }, { status: 401 });
  }
  const staff = staffLabelFromSession(session);
  if (!isUsableStaffDisplayName(staff)) {
    return Response.json({ error: "表示名付きでログインしてください" }, { status: 403 });
  }

  const { id, momentId } = await params;
  const guest = getGuestById(id);
  if (!guest) {
    return Response.json({ error: "お客様が見つかりません" }, { status: 404 });
  }
  const moment =
    getDb()
      .select()
      .from(guestMoments)
      .where(eq(guestMoments.id, momentId))
      .get() ?? undefined;
  if (!moment || moment.guestId !== id) {
    return Response.json({ error: "記録が見つかりません" }, { status: 404 });
  }
  const body = (await request.json()) as {
    action?: "keep" | "discard" | "restore";
  };

  const reservationId =
    moment.relatedReservationId ??
    listReservations().find(
      (r) => r.guestId === id && r.guestResolutionStatus === "linked",
    )?.id ??
    listReservations().find((r) => r.guestId === id)?.id;

  if (body.action === "keep") {
    setMomentUnlinkReview(momentId, false);
    if (reservationId) {
      appendRepeatMatchDecisionLog({
        reservationId,
        candidateGuestId: id,
        action: "unlink_review_keep",
        decidedBy: staff,
        detail: { momentId, summary: moment.summary },
      });
    }
    return Response.json({ ok: true });
  }
  if (body.action === "discard") {
    setMomentHidden(momentId, true);
    setMomentUnlinkReview(momentId, false);
    if (reservationId) {
      appendRepeatMatchDecisionLog({
        reservationId,
        candidateGuestId: id,
        action: "unlink_review_discard",
        decidedBy: staff,
        detail: { momentId, summary: moment.summary },
      });
    }
    return Response.json({ ok: true });
  }
  if (body.action === "restore") {
    if (moment.visibility !== "hidden") {
      return Response.json({ error: "非表示の記録のみ復元できます" }, { status: 400 });
    }
    setMomentHidden(momentId, false);
    if (reservationId) {
      appendRepeatMatchDecisionLog({
        reservationId,
        candidateGuestId: id,
        action: "moment_restored",
        decidedBy: staff,
        detail: { momentId, summary: moment.summary },
      });
    }
    return Response.json({ ok: true });
  }
  return Response.json({ error: "action が必要です" }, { status: 400 });
}