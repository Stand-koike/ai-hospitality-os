import { enforceApiSession } from "@/lib/auth/enforce-api-session";
import { staffLabelFromSession } from "@/lib/auth/request-session";
import {
  restoreGuestAllergy,
  softDeleteGuestAllergy,
} from "@/lib/repositories/guest-allergies";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string; allergyId: string }> };

export async function DELETE(_request: Request, { params }: Props) {
  const auth = await enforceApiSession();
  if (auth instanceof Response) return auth;
  const { allergyId } = await params;
  const actor = staffLabelFromSession(auth.session);
  try {
    softDeleteGuestAllergy(allergyId, actor);
    return Response.json({ ok: true });
  } catch (e) {
    if (e instanceof Error && e.message === "admin_required") {
      return Response.json(
        { error: "命に関わる記録の削除には管理者のみ可能です" },
        { status: 403 },
      );
    }
    return Response.json({ error: "削除に失敗しました" }, { status: 400 });
  }
}

export async function PATCH(request: Request, { params }: Props) {
  const auth = await enforceApiSession();
  if (auth instanceof Response) return auth;
  const { allergyId } = await params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "JSON が不正です" }, { status: 400 });
  }
  if ((body as { action?: string }).action === "restore") {
    restoreGuestAllergy(allergyId, staffLabelFromSession(auth.session));
    return Response.json({ ok: true });
  }
  return Response.json({ error: "不明な操作です" }, { status: 400 });
}