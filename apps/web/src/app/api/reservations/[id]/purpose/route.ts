import { enforceApiSession } from "@/lib/auth/enforce-api-session";
import { getReservationById } from "@/lib/repositories/reservations";
import { upsertStayPurpose } from "@/lib/repositories/stays";
import {
  normalizeStayPurpose,
  STAY_PURPOSE_MAX,
} from "@/lib/stays/purpose-presets";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };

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
  const raw = typeof (body as { purpose?: unknown }).purpose === "string"
    ? (body as { purpose: string }).purpose
    : "";
  if (raw.trim().length > STAY_PURPOSE_MAX) {
    return Response.json(
      { error: `滞在目的は${STAY_PURPOSE_MAX}字以内にしてください` },
      { status: 400 },
    );
  }
  const purpose = normalizeStayPurpose(raw);
  const stay = upsertStayPurpose({
    guestId: reservation.guestId,
    reservationId: reservation.id,
    checkInDate: reservation.checkInDate,
    checkOutDate: reservation.checkOutDate,
    purpose,
  });
  return Response.json({ stay });
}
