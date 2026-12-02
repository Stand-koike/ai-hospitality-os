import { enforceApiSession } from "@/lib/auth/enforce-api-session";
import { syncCompanionMomentFromParty } from "@/lib/profiling/party-companion-moment";
import { getPartyByReservationId, upsertParty } from "@/lib/repositories/party";
import { getReservationById } from "@/lib/repositories/reservations";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Props) {
  const auth = await enforceApiSession();
  if (auth instanceof Response) return auth;
  const { id } = await params;
  const reservation = getReservationById(id);
  if (!reservation) {
    return Response.json({ error: "予約が見つかりません" }, { status: 404 });
  }
  const party = getPartyByReservationId(id);
  return Response.json({ party, reservationId: id, guestId: reservation.guestId });
}

export async function PUT(request: Request, { params }: Props) {
  const auth = await enforceApiSession();
  if (auth instanceof Response) return auth;
  const { id } = await params;
  const reservation = getReservationById(id);
  if (!reservation?.guestId || reservation.guestResolutionStatus !== "linked") {
    return Response.json({ error: "お客様に紐付いていません" }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "JSON が不正です" }, { status: 400 });
  }
  const o = body as Record<string, unknown>;
  const adultsCount =
    typeof o.adultsCount === "number" ? o.adultsCount : Number(o.adultsCount);
  const childrenCount =
    typeof o.childrenCount === "number"
      ? o.childrenCount
      : Number(o.childrenCount);

  if (!Number.isFinite(adultsCount) || adultsCount < 0) {
    return Response.json({ error: "adultsCount が不正です" }, { status: 400 });
  }
  if (!Number.isFinite(childrenCount) || childrenCount < 0) {
    return Response.json({ error: "childrenCount が不正です" }, { status: 400 });
  }

  const input = {
    adultsCount,
    childrenCount,
    relationshipLabel:
      typeof o.relationshipLabel === "string" ? o.relationshipLabel : null,
    memberNames: typeof o.memberNames === "string" ? o.memberNames : null,
  };
  const party = upsertParty(id, reservation.guestId, input);
  const companionMoment = syncCompanionMomentFromParty(
    reservation.guestId,
    id,
    input,
  );

  return Response.json({ party, companionMoment });
}