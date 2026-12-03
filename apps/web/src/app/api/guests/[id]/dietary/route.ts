import { enforceApiSession } from "@/lib/auth/enforce-api-session";
import { staffLabelFromSession } from "@/lib/auth/request-session";
import { getGuestById } from "@/lib/repositories/guests";
import {
  addGuestDietaryRestriction,
  listGuestDietaryRestrictions,
} from "@/lib/repositories/guest-dietary";
import type { DietarySource } from "@/db/schema";
import type { DietaryCode } from "@/lib/dietary/catalog";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Props) {
  const auth = await enforceApiSession();
  if (auth instanceof Response) return auth;
  const { id } = await params;
  if (!getGuestById(id)) {
    return Response.json({ error: "お客様が見つかりません" }, { status: 404 });
  }
  return Response.json({ restrictions: listGuestDietaryRestrictions(id) });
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
  const code =
    typeof o.restrictionCode === "string" ? (o.restrictionCode as DietaryCode) : null;
  if (!code) {
    return Response.json({ error: "制限の種類が不正です" }, { status: 400 });
  }
  const subjectWho =
    typeof o.subjectWho === "string" ? o.subjectWho.trim() : "本人";
  const source = (typeof o.source === "string"
    ? o.source
    : "profile") as DietarySource;
  const row = addGuestDietaryRestriction({
    guestId: id,
    restrictionCode: code,
    subjectWho,
    recordedBy: staffLabelFromSession(auth.session),
    source,
  });
  return Response.json({ restriction: row }, { status: 201 });
}