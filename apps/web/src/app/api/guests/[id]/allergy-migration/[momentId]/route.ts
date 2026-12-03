import { enforceApiSession } from "@/lib/auth/enforce-api-session";
import { staffLabelFromSession } from "@/lib/auth/request-session";
import { getGuestById } from "@/lib/repositories/guests";
import {
  dismissAllergyMomentMigration,
  setConfirmedNoAllergies,
} from "@/lib/repositories/guest-allergies";
import { listMomentsForGuest } from "@/lib/repositories/moments";
import { momentNeedsAllergyMigration } from "@/lib/allergies/legacy-migration";
import { isExactAllergyNegationOnly } from "@/lib/moments/safety";
import { hasSevereSafetyMarkers } from "@/lib/moments/safety";
import { isStaffAdmin } from "@/lib/auth/staff-admin";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string; momentId: string }> };

export async function POST(request: Request, { params }: Props) {
  const auth = await enforceApiSession();
  if (auth instanceof Response) return auth;
  const { id, momentId } = await params;
  if (!getGuestById(id)) {
    return Response.json({ error: "お客様が見つかりません" }, { status: 404 });
  }
  const moment = listMomentsForGuest(id).find((m) => m.id === momentId);
  if (!moment || !momentNeedsAllergyMigration(moment)) {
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
    if (
      hasSevereSafetyMarkers(moment.summary) &&
      !isStaffAdmin(actor)
    ) {
      return Response.json(
        { error: "重度の記述は管理者のみ却下できます" },
        { status: 403 },
      );
    }
    dismissAllergyMomentMigration(momentId, actor);
    return Response.json({ ok: true });
  }
  if (action === "confirm_none") {
    setConfirmedNoAllergies(id, actor);
    dismissAllergyMomentMigration(momentId, actor);
    return Response.json({ ok: true });
  }
  return Response.json({ error: "action が必要です" }, { status: 400 });
}