import {
  getSessionFromCookies,
  staffLabelFromSession,
} from "@/lib/auth/request-session";
import { isStaffAdmin } from "@/lib/auth/staff-admin";
import { isUsableStaffDisplayName } from "@/lib/auth/staff-display-name";
import { getGuestById } from "@/lib/repositories/guests";
import { appendRepeatMatchDecisionLog } from "@/lib/repositories/decision-log";
import { getDb } from "@/db/client";
import { guestMoments } from "@/db/schema";
import { eq } from "drizzle-orm";
import { setMomentHidden, setMomentUnlinkReview } from "@/lib/repositories/moments";
import { listReservations } from "@/lib/repositories/reservations";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string; momentId: string }> };

function decisionReservationId(
  guestId: string,
  momentRelated: string | null,
) {
  const unlinked = listDecisionUnlinkReservationId(guestId);
  if (unlinked) return unlinked;
  return (
    momentRelated ??
    listReservations().find(
      (r) => r.guestId === guestId && r.guestResolutionStatus === "linked",
    )?.id ??
    undefined
  );
}

function listDecisionUnlinkReservationId(guestId: string): string | undefined {
  const linked = listReservations().filter(
    (r) => r.guestId === guestId && r.guestResolutionStatus === "linked",
  );
  if (linked.length === 1) return linked[0]!.id;
  return linked[0]?.id;
}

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

  if (body.action === "discard" && moment.unlinkReview !== 1) {
    return Response.json(
      { error: "解除レビュー中の記録のみ「外す」できます" },
      { status: 400 },
    );
  }

  const reservationId = decisionReservationId(id, moment.relatedReservationId);

  if (body.action === "keep") {
    if (!isStaffAdmin(staff)) {
      return Response.json(
        { error: "「残す」は管理者のみ実行できます" },
        { status: 403 },
      );
    }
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
    const actor = moment.createdBy?.trim() || "";
    if (actor && actor !== staff && !isStaffAdmin(staff)) {
      return Response.json(
        { error: "元に戻すのは記録した本人か管理者のみです" },
        { status: 403 },
      );
    }
    setMomentHidden(momentId, false);
    setMomentUnlinkReview(momentId, true);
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