import { enforceApiSession } from "@/lib/auth/enforce-api-session";
import { staffLabelFromSession } from "@/lib/auth/request-session";
import { getGuestById } from "@/lib/repositories/guests";
import {
  addGuestAvoidance,
  listGuestAvoidances,
} from "@/lib/repositories/guest-avoid";
import { isValidAvoidItemCode, type AvoidItemCode } from "@/lib/avoid/catalog";
import { relatedReservationIdForCapture } from "@/lib/guests/capture-related-reservation";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Props) {
  const auth = await enforceApiSession();
  if (auth instanceof Response) return auth;
  const { id } = await params;
  if (!getGuestById(id)) {
    return Response.json({ error: "お客様が見つかりません" }, { status: 404 });
  }
  return Response.json({ avoidances: listGuestAvoidances(id) });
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
  const rawCode = typeof o.itemCode === "string" ? o.itemCode : null;
  const itemCode =
    rawCode && isValidAvoidItemCode(rawCode) ? (rawCode as AvoidItemCode) : null;
  const otherText = typeof o.otherText === "string" ? o.otherText : null;
  const subjectWho = typeof o.subjectWho === "string" ? o.subjectWho : null;
  const allergyConfirmed = o.allergyConfirmed === true;
  const relatedReservationId = relatedReservationIdForCapture(
    id,
    typeof o.relatedReservationId === "string" ? o.relatedReservationId : null,
  );

  try {
    const row = addGuestAvoidance({
      guestId: id,
      itemCode,
      otherText,
      subjectWho,
      allergyConfirmed,
      relatedReservationId,
      recordedBy: actor,
    });
    return Response.json({ avoidance: row }, { status: 201 });
  } catch (e) {
    if (e instanceof Error && e.message === "duplicate_avoidance") {
      return Response.json({ error: "同じ内容が既に登録されています" }, { status: 409 });
    }
    const msg = e instanceof Error ? e.message : "保存に失敗しました";
    return Response.json({ error: msg }, { status: 400 });
  }
}