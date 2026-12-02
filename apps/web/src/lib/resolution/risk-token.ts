import { createHmac } from "node:crypto";
import type { reservations } from "@/db/schema";
import { getAuthSecret } from "@/lib/auth/config";
import { assessMatchRisk, type MatchRiskKind } from "@/lib/recognition/match-risk";
import { getGuestById } from "@/lib/repositories/guests";
import { buildLinkReasons } from "./link-reasons";

type Reservation = typeof reservations.$inferSelect;

export function issueLinkRiskToken(
  reservation: Reservation,
  guestId: string,
): { required: boolean; riskId: string | null; line: string | null } {
  const guest = getGuestById(guestId);
  if (!guest) return { required: false, riskId: null, line: null };
  const reasons = buildLinkReasons(reservation, guest);
  const risk = assessMatchRisk(reservation, guest, reasons);
  if (!risk.requireDeliberateConfirm) {
    return { required: false, riskId: null, line: null };
  }
  const riskId = computeRiskId(reservation.id, guestId, risk.kind);
  return { required: true, riskId, line: risk.line };
}

export function computeRiskId(
  reservationId: string,
  guestId: string,
  kind: MatchRiskKind,
): string {
  return createHmac("sha256", getAuthSecret())
    .update(`${reservationId}:${guestId}:${kind}`)
    .digest("hex")
    .slice(0, 24);
}
