import { getGuestById } from "@/lib/repositories/guests";
import {
  createHandoffNote,
  listHandoffForGuest,
} from "@/lib/repositories/handoff";
import type { HandoffPriority } from "@/db/schema";
import { enforceApiSession } from "@/lib/auth/enforce-api-session";
import { staffLabelFromSession } from "@/lib/auth/request-session";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Props) {
  const auth = await enforceApiSession();
  if (auth instanceof Response) return auth;
  const { id } = await params;
  if (!getGuestById(id)) {
    return Response.json({ error: "お客様が見つかりません" }, { status: 404 });
  }
  return Response.json({ notes: listHandoffForGuest(id) });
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
  const text = typeof o.body === "string" ? o.body.trim() : "";
  const priority =
    o.priority === "action_required" || o.priority === "info"
      ? (o.priority as HandoffPriority)
      : "info";
  const reservationId =
    typeof o.reservationId === "string" ? o.reservationId : null;
  if (!text) {
    return Response.json({ error: "内容を入力してください" }, { status: 400 });
  }
  const createdBy = staffLabelFromSession(auth.session);
  const note = createHandoffNote({
    guestId: id,
    reservationId,
    body: text,
    priority,
    createdBy,
  });
  return Response.json({ note }, { status: 201 });
}