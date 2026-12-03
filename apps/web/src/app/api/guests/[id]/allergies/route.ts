import { enforceApiSession } from "@/lib/auth/enforce-api-session";
import { staffLabelFromSession } from "@/lib/auth/request-session";
import { getGuestById } from "@/lib/repositories/guests";
import {
  addGuestAllergy,
  clearConfirmedNoAllergies,
  hasConfirmedNoAllergies,
  listGuestAllergies,
  setConfirmedNoAllergies,
} from "@/lib/repositories/guest-allergies";
import {
  AllergyValidationError,
  validateAllergyCreateBody,
} from "@/lib/allergies/validate-allergy-input";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Props) {
  const auth = await enforceApiSession();
  if (auth instanceof Response) return auth;
  const { id } = await params;
  if (!getGuestById(id)) {
    return Response.json({ error: "お客様が見つかりません" }, { status: 404 });
  }
  return Response.json({
    allergies: listGuestAllergies(id),
    noneConfirmed: hasConfirmedNoAllergies(id),
  });
}

export async function POST(request: Request, { params }: Props) {
  const auth = await enforceApiSession();
  if (auth instanceof Response) return auth;
  const { id } = await params;
  if (!getGuestById(id)) {
    return Response.json({ error: "お客様が見つかりません" }, { status: 404 });
  }
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "JSON が不正です" }, { status: 400 });
  }
  const o = body as Record<string, unknown>;
  const actor = staffLabelFromSession(auth.session);

  if (o.noneConfirmed === true) {
    try {
      setConfirmedNoAllergies(id, actor);
      return Response.json({ ok: true });
    } catch (e) {
      if (e instanceof Error && e.message === "allergy_entries_exist") {
        return Response.json(
          { error: "アレルギー記録があるため「なし」は登録できません" },
          { status: 409 },
        );
      }
      throw e;
    }
  }
  if (o.action === "clear_none" || o.noneConfirmed === false) {
    clearConfirmedNoAllergies(id, actor);
    return Response.json({ ok: true });
  }

  try {
    const validated = validateAllergyCreateBody(o);
    const row = addGuestAllergy({
      guestId: id,
      allergenCode: validated.allergenCode === "other" ? "other" : validated.allergenCode,
      otherText: validated.otherText,
      severity: validated.severity,
      subjectWho: validated.subjectWho,
      recordedBy: actor,
      source: validated.source,
      sourceMomentId: validated.sourceMomentId,
      linkedReservationId: validated.linkedReservationId,
    });
    return Response.json({ allergy: row }, { status: 201 });
  } catch (e) {
    if (e instanceof AllergyValidationError) {
      return Response.json({ error: e.message }, { status: e.status });
    }
    if (e instanceof Error && e.message === "duplicate_allergy") {
      return Response.json({ error: "同じ内容が既に登録されています" }, { status: 409 });
    }
    const msg = e instanceof Error ? e.message : "保存に失敗しました";
    return Response.json({ error: msg }, { status: 400 });
  }
}