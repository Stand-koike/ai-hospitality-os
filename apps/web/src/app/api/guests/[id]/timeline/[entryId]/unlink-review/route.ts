import {
  getSessionFromCookies,
  staffLabelFromSession,
} from "@/lib/auth/request-session";
import { isStaffAdmin } from "@/lib/auth/staff-admin";
import { isUsableStaffDisplayName } from "@/lib/auth/staff-display-name";
import { getGuestById } from "@/lib/repositories/guests";
import { appendRepeatMatchDecisionLog } from "@/lib/repositories/decision-log";
import { getDb } from "@/db/client";
import { timelineEntries } from "@/db/schema";
import { eq } from "drizzle-orm";
import { discardRequiresAdmin } from "@/lib/moments/safety";
import { lastUnlinkedReservationIdForGuest } from "@/lib/resolution/last-unlink-reservation";
import { syncPrepAfterGuestRecordChange } from "@/lib/profiling/sync-prep-after-record";
import { ADMIN_DISCARD_FORBIDDEN_MESSAGE } from "@/lib/auth/admin-discard-hint";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string; entryId: string }> };

export async function POST(request: Request, { params }: Params) {
  const session = await getSessionFromCookies();
  if (!session) {
    return Response.json({ error: "ログインが必要です" }, { status: 401 });
  }
  const staff = staffLabelFromSession(session);
  if (!isUsableStaffDisplayName(staff)) {
    return Response.json({ error: "表示名付きでログインしてください" }, { status: 403 });
  }

  const { id, entryId } = await params;
  if (!getGuestById(id)) {
    return Response.json({ error: "お客様が見つかりません" }, { status: 404 });
  }

  const entry =
    getDb()
      .select()
      .from(timelineEntries)
      .where(eq(timelineEntries.id, entryId))
      .get() ?? undefined;
  if (!entry || entry.guestId !== id) {
    return Response.json({ error: "メモが見つかりません" }, { status: 404 });
  }

  const body = (await request.json()) as {
    action?: "keep" | "discard" | "restore";
  };

  if (body.action === "discard" && entry.unlinkReview !== 1) {
    return Response.json(
      { error: "解除レビュー中の記録のみ「外す」できます" },
      { status: 400 },
    );
  }

  const reservationId =
    lastUnlinkedReservationIdForGuest(id) ?? entry.relatedReservationId ?? undefined;

  const severePseudo = {
    categoryId: "other_notable" as const,
    summary: entry.body,
    visibility: "normal" as const,
    subjectWho: null,
  };

  if (body.action === "keep") {
    getDb()
      .update(timelineEntries)
      .set({ unlinkReview: 0 })
      .where(eq(timelineEntries.id, entryId))
      .run();
    if (reservationId) {
      appendRepeatMatchDecisionLog({
        reservationId,
        candidateGuestId: id,
        action: "unlink_review_keep",
        decidedBy: staff,
        detail: { timelineId: entryId, summary: entry.body },
      });
    }
    syncPrepAfterGuestRecordChange(id);
    return Response.json({ ok: true });
  }

  if (body.action === "discard") {
    if (discardRequiresAdmin(severePseudo) && !isStaffAdmin(staff)) {
      return Response.json({ error: ADMIN_DISCARD_FORBIDDEN_MESSAGE }, { status: 403 });
    }
    getDb()
      .update(timelineEntries)
      .set({ unlinkReview: 0, visibility: "hidden" })
      .where(eq(timelineEntries.id, entryId))
      .run();
    if (reservationId) {
      appendRepeatMatchDecisionLog({
        reservationId,
        candidateGuestId: id,
        action: "unlink_review_discard",
        decidedBy: staff,
        detail: { timelineId: entryId, summary: entry.body },
      });
    }
    syncPrepAfterGuestRecordChange(id);
    return Response.json({ ok: true });
  }

  if (body.action === "restore") {
    if (entry.visibility !== "hidden") {
      return Response.json({ error: "非表示のメモのみ復元できます" }, { status: 400 });
    }
    const actor = entry.createdBy?.trim() || "";
    if (actor && actor !== staff && !isStaffAdmin(staff)) {
      return Response.json(
        { error: "元に戻すのは記録した本人か管理者のみです" },
        { status: 403 },
      );
    }
    getDb()
      .update(timelineEntries)
      .set({ unlinkReview: 1, visibility: "normal" })
      .where(eq(timelineEntries.id, entryId))
      .run();
    if (reservationId) {
      appendRepeatMatchDecisionLog({
        reservationId,
        candidateGuestId: id,
        action: "moment_restored",
        decidedBy: staff,
        detail: { timelineId: entryId, summary: entry.body },
      });
    }
    syncPrepAfterGuestRecordChange(id);
    return Response.json({ ok: true });
  }

  return Response.json({ error: "action が必要です" }, { status: 400 });
}