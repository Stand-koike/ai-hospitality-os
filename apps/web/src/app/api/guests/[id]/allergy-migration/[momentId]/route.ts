import { enforceApiSession } from "@/lib/auth/enforce-api-session";
import { staffLabelFromSession } from "@/lib/auth/request-session";
import { getGuestById } from "@/lib/repositories/guests";
import { dismissAllergyMomentMigration } from "@/lib/repositories/guest-allergies";
import { listMomentsForGuest } from "@/lib/repositories/moments";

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
  if (!moment || moment.categoryId !== "health_allergy") {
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
    dismissAllergyMomentMigration(momentId, actor);
    return Response.json({ ok: true });
  }
  return Response.json({ error: "action が必要です" }, { status: 400 });
}