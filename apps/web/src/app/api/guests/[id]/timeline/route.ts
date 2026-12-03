import {
  getSessionFromCookies,
  staffLabelFromSession,
} from "@/lib/auth/request-session";
import { getGuestById } from "@/lib/repositories/guests";
import { createTimelineEntry } from "@/lib/repositories/timeline";
import { listMergedTimelineForGuest } from "@/lib/timeline/merged";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Props) {
  const session = await getSessionFromCookies();
  if (!session) {
    return Response.json({ error: "認証が必要です" }, { status: 401 });
  }
  const { id } = await params;
  const guest = getGuestById(id);
  if (!guest) {
    return Response.json({ error: "お客様が見つかりません" }, { status: 404 });
  }
  const entries = listMergedTimelineForGuest(id);
  return Response.json({ entries });
}

export async function POST(request: Request, { params }: Props) {
  const { id } = await params;
  const guest = getGuestById(id);
  if (!guest) {
    return Response.json({ error: "お客様が見つかりません" }, { status: 404 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "JSON が不正です" }, { status: 400 });
  }

  const text =
    typeof body === "object" &&
    body !== null &&
    "body" in body &&
    typeof (body as { body: unknown }).body === "string"
      ? (body as { body: string }).body.trim()
      : "";

  if (!text) {
    return Response.json({ error: "メモ本文を入力してください" }, { status: 400 });
  }
  if (text.length > 2000) {
    return Response.json({ error: "メモは 2000 文字以内です" }, { status: 400 });
  }

  const relatedReservationId =
    typeof body === "object" &&
    body !== null &&
    "relatedReservationId" in body &&
    typeof (body as { relatedReservationId: unknown }).relatedReservationId ===
      "string"
      ? ((body as { relatedReservationId: string }).relatedReservationId ||
        null)
      : null;

  const session = await getSessionFromCookies();
  if (!session) {
    return Response.json({ error: "認証が必要です" }, { status: 401 });
  }
  const entry = createTimelineEntry({
    guestId: id,
    body: text,
    relatedReservationId,
    createdBy: staffLabelFromSession(session),
  });

  const { memoCaptureHints } = await import("@/lib/dietary/registration-hint");
  const captureHints = memoCaptureHints(text);
  const saveHint = captureHints.allergy?.message ?? captureHints.dietary?.message ?? null;
  return Response.json({ entry, saveHint, captureHints }, { status: 201 });
}