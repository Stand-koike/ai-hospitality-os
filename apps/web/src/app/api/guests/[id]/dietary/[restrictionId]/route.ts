import { enforceApiSession } from "@/lib/auth/enforce-api-session";
import { staffLabelFromSession } from "@/lib/auth/request-session";
import { softDeleteGuestDietary } from "@/lib/repositories/guest-dietary";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string; restrictionId: string }> };

export async function DELETE(_request: Request, { params }: Props) {
  const auth = await enforceApiSession();
  if (auth instanceof Response) return auth;
  const { id, restrictionId } = await params;
  const actor = staffLabelFromSession(auth.session);
  try {
    softDeleteGuestDietary(restrictionId, actor, { guestId: id });
    return Response.json({ ok: true });
  } catch (e) {
    if (e instanceof Error && e.message === "guest_mismatch") {
      return Response.json({ error: "記録が見つかりません" }, { status: 404 });
    }
    return Response.json({ error: "削除に失敗しました" }, { status: 400 });
  }
}