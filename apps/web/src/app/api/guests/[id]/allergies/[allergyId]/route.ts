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
  const { id, allergyId } = await params;
  const actor = staffLabelFromSession(auth.session);
  try {
    softDeleteGuestAllergy(allergyId, actor, { guestId: id });
    return Response.json({ ok: true });
  } catch (e) {
    if (e instanceof Error && e.message === "admin_required") {
      return Response.json(
        { error: "アレルギー記録の削除は管理者のみ可能です" },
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
  const { id, allergyId } = await params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "JSON が不正です" }, { status: 400 });
  }
  if ((body as { action?: string }).action === "restore") {
    try {
      restoreGuestAllergy(allergyId, staffLabelFromSession(auth.session), {
        guestId: id,
      });
      return Response.json({ ok: true });
    } catch (e) {
      if (e instanceof Error && e.message === "guest_mismatch") {
        return Response.json({ error: "記録が見つかりません" }, { status: 404 });
      }
      if (e instanceof Error && e.message === "none_confirmed_conflict") {
        return Response.json(
          { error: "「アレルギーなし」が確認済みのため復元できません" },
          { status: 409 },
        );
      }
      if (e instanceof Error && e.message === "duplicate_allergy") {
        return Response.json(
          { error: "同じ内容が既に登録されています" },
          { status: 409 },
        );
      }
      return Response.json({ error: "復元に失敗しました" }, { status: 400 });
    }
  }
  return Response.json({ error: "不明な操作です" }, { status: 400 });
}