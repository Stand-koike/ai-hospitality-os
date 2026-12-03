import { enforceApiSession } from "@/lib/auth/enforce-api-session";
import { staffLabelFromSession } from "@/lib/auth/request-session";
import { getGuestById } from "@/lib/repositories/guests";
import {
  dismissAllergyRecordMigration,
  reopenAllergyRecordMigration,
  setConfirmedNoAllergies,
} from "@/lib/repositories/guest-allergies";
import { listMomentsForGuest } from "@/lib/repositories/moments";
import { listTimelineForGuest } from "@/lib/repositories/timeline";
import {
  momentNeedsAllergyMigration,
  timelineBodyNeedsAllergyMigration,
} from "@/lib/allergies/legacy-migration";
import { isStaffAdmin } from "@/lib/auth/staff-admin";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string; momentId: string }> };

function resolveMigrationRecord(guestId: string, recordId: string) {
  const moment = listMomentsForGuest(guestId).find((m) => m.id === recordId);
  if (moment && momentNeedsAllergyMigration(moment)) {
    return { kind: "moment" as const, summary: moment.summary };
  }
  const timeline = listTimelineForGuest(guestId).find((t) => t.id === recordId);
  if (timeline && timelineBodyNeedsAllergyMigration(timeline.body)) {
    return { kind: "timeline" as const, summary: timeline.body };
  }
  return null;
}

export async function POST(request: Request, { params }: Props) {
  const auth = await enforceApiSession();
  if (auth instanceof Response) return auth;
  const { id, momentId: recordId } = await params;
  if (!getGuestById(id)) {
    return Response.json({ error: "お客様が見つかりません" }, { status: 404 });
  }
  const target = resolveMigrationRecord(id, recordId);
  if (!target) {
    return Response.json({ error: "対象記録がありません" }, { status: 404 });
  }
  let body: unknown = {};
  try {
    body = await request.json();
  } catch {
    // empty body ok
  }
  const action = (body as { action?: string }).action;
  const actor = staffLabelFromSession(auth.session);
  if (action === "dismiss") {
    if (!isStaffAdmin(actor)) {
      return Response.json(
        { error: "アレルギーではない扱いは管理者のみ可能です" },
        { status: 403 },
      );
    }
    try {
      dismissAllergyRecordMigration(recordId, target.kind, actor, {
        guestId: id,
      });
    } catch (e) {
      if (e instanceof Error && e.message === "guest_mismatch") {
        return Response.json({ error: "記録が見つかりません" }, { status: 403 });
      }
      if (e instanceof Error && e.message === "not_found") {
        return Response.json({ error: "記録が見つかりません" }, { status: 404 });
      }
      throw e;
    }
    return Response.json({ ok: true });
  }
  if (action === "confirm_none") {
    setConfirmedNoAllergies(id, actor);
    dismissAllergyRecordMigration(recordId, target.kind, actor);
    return Response.json({ ok: true });
  }
  if (action === "reopen") {
    reopenAllergyRecordMigration(recordId, target.kind);
    return Response.json({ ok: true });
  }
  return Response.json({ error: "action が必要です" }, { status: 400 });
}