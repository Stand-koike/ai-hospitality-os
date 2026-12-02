import { getSessionFromCookies, staffLabelFromSession } from "@/lib/auth/request-session";
import { issueLinkRiskToken } from "@/lib/resolution/risk-token";
import { getReservationById } from "@/lib/repositories/reservations";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: Params) {
  const { id } = await params;
  const reservation = getReservationById(id);
  if (!reservation) {
    return Response.json({ error: "予約が見つかりません" }, { status: 404 });
  }
  const url = new URL(request.url);
  const guestId = url.searchParams.get("guestId")?.trim();
  if (!guestId) {
    return Response.json({ error: "guestId が必要です" }, { status: 400 });
  }
  const session = await getSessionFromCookies();
  const staff = staffLabelFromSession(session);
  const issued = issueLinkRiskToken(reservation, guestId, staff);
  return Response.json({
    required: issued.required,
    riskId: issued.riskId,
    line: issued.line,
  });
}