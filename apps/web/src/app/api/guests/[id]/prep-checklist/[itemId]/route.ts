import {
  getSessionFromCookies,
  staffLabelFromSession,
} from "@/lib/auth/request-session";
import { togglePrepChecklistItem } from "@/lib/repositories/prep-checklist";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string; itemId: string }> };

export async function POST(request: Request, { params }: Props) {
  const { itemId } = await params;
  const session = await getSessionFromCookies();
  const staff = staffLabelFromSession(session);
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "JSON が不正です" }, { status: 400 });
  }
  const checked = (body as { checked?: boolean }).checked === true;
  togglePrepChecklistItem(itemId, staff, checked);
  return Response.json({ ok: true });
}