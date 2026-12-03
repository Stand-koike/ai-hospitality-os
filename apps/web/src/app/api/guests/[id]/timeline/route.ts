import { getSessionFromCookies } from "@/lib/auth/request-session";
import { getGuestById } from "@/lib/repositories/guests";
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