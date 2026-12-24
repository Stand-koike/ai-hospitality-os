import { enforceApiSession } from "@/lib/auth/enforce-api-session";
import { staffLabelFromSession } from "@/lib/auth/request-session";
import {
  promoteGuestAvoidanceConfirmed,
  softDeleteGuestAvoidance,
  unconfirmGuestAvoidanceConfirmed,
} from "@/lib/repositories/guest-avoid";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string; itemId: string }> };

export async function DELETE(_request: Request, { params }: Props) {
  const auth = await enforceApiSession();
  if (auth instanceof Response) return auth;
  const { id, itemId } = await params;
  const actor = staffLabelFromSession(auth.session);
  try {
    softDeleteGuestAvoidance(itemId, actor, { guestId: id });
    return Response.json({ ok: true });
  } catch (e) {
    if (e instanceof Error && e.message === "admin_required") {
      return Response.json(
        { error: "削除は管理者のみ可能です" },
        { status: 403 },
      );
    }
    if (e instanceof Error && e.message === "guest_mismatch") {
      return Response.json({ error: "記録が見つかりません" }, { status: 404 });
    }
    return Response.json({ error: "削除に失敗しました" }, { status: 400 });
  }
}

export async function PATCH(request: Request, { params }: Props) {
  const auth = await enforceApiSession();
  if (auth instanceof Response) return auth;
  const { id, itemId } = await params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "JSON が不正です" }, { status: 400 });
  }
  const action = (body as { action?: string }).action;
  if (action !== "promote_confirmed" && action !== "unconfirm_confirmed") {
    return Response.json({ error: "不明な操作です" }, { status: 400 });
  }
  try {
    const actor = staffLabelFromSession(auth.session);
    const row =
      action === "promote_confirmed"
        ? promoteGuestAvoidanceConfirmed(itemId, actor, { guestId: id })
        : unconfirmGuestAvoidanceConfirmed(itemId, actor, { guestId: id });
    return Response.json({ avoidance: row });
  } catch (e) {
    if (e instanceof Error && e.message === "guest_mismatch") {
      return Response.json({ error: "記録が見つかりません" }, { status: 404 });
    }
    if (e instanceof Error && e.message === "not_found") {
      return Response.json({ error: "記録が見つかりません" }, { status: 404 });
    }
    return Response.json({ error: "更新に失敗しました" }, { status: 400 });
  }
}