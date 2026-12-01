import { createTimelineEntry, listTimelineForGuest } from "@/lib/repositories/timeline";
import { getGuestById } from "@/lib/repositories/guests";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Props) {
  const { id } = await params;
  const guest = getGuestById(id);
  if (!guest) {
    return Response.json({ error: "Guest が見つかりません" }, { status: 404 });
  }
  const entries = listTimelineForGuest(id).sort((a, b) =>
    a.occurredAt.localeCompare(b.occurredAt),
  );
  return Response.json({ entries });
}

export async function POST(request: Request, { params }: Props) {
  const { id } = await params;
  const guest = getGuestById(id);
  if (!guest) {
    return Response.json({ error: "Guest が見つかりません" }, { status: 404 });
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

  const entry = createTimelineEntry({
    guestId: id,
    body: text,
    relatedReservationId,
  });

  return Response.json({ entry }, { status: 201 });
}