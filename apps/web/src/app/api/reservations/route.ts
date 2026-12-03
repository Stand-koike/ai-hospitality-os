import { enforceApiSession } from "@/lib/auth/enforce-api-session";
import { listReservations } from "@/lib/repositories/reservations";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const auth = await enforceApiSession(request);
  if (auth instanceof Response) return auth;
  const rows = listReservations().map((r) => ({
    id: r.id,
    externalReservationId: r.externalReservationId,
    bookerName: r.bookerName,
    checkInDate: r.checkInDate,
    checkOutDate: r.checkOutDate,
    guestResolutionStatus: r.guestResolutionStatus,
    importSource: r.importSource,
    importedAt: r.importedAt,
  }));
  return Response.json({ reservations: rows });
}
