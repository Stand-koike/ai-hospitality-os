import { buildRepeatPrepBrief } from "@/lib/profiling/repeat-prep";
import { getGuestById } from "@/lib/repositories/guests";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: Props) {
  const { id } = await params;
  const guest = getGuestById(id);
  if (!guest) {
    return Response.json({ error: "Guest が見つかりません" }, { status: 404 });
  }
  const url = new URL(request.url);
  const reservationId = url.searchParams.get("reservationId");
  return Response.json(buildRepeatPrepBrief(id, reservationId));
}