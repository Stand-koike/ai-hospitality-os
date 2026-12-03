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
import type { AllergySeverity, AllergySource } from "@/db/schema";
import type { AllergenCode } from "@/lib/allergies/catalog";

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
    setConfirmedNoAllergies(id, actor);
    return Response.json({ ok: true });
  }
  if (o.action === "clear_none" || o.noneConfirmed === false) {
    clearConfirmedNoAllergies(id, actor);
    return Response.json({ ok: true });
  }

  const allergenCode =
    typeof o.allergenCode === "string" ? (o.allergenCode as AllergenCode) : null;
  const otherText = typeof o.otherText === "string" ? o.otherText.trim() : null;
  const severity = (typeof o.severity === "string"
    ? o.severity
    : "unknown") as AllergySeverity;
  const subjectWho =
    typeof o.subjectWho === "string" ? o.subjectWho.trim() : "本人";
  const source = (typeof o.source === "string"
    ? o.source
    : "profile") as AllergySource;
  const sourceMomentId =
    typeof o.sourceMomentId === "string" ? o.sourceMomentId : null;

  try {
    const row = addGuestAllergy({
      guestId: id,
      allergenCode,
      otherText,
      severity,
      subjectWho,
      recordedBy: actor,
      source,
      sourceMomentId,
    });
    return Response.json({ allergy: row }, { status: 201 });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "保存に失敗しました";
    return Response.json({ error: msg }, { status: 400 });
  }
}