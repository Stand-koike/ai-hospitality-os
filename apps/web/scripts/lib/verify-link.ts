if (!process.env.AUTH_SESSION_SECRET) {
  process.env.AUTH_SESSION_SECRET = "verify-test-secret-key-32chars";
}

import { issueLinkRiskToken } from "../../src/lib/resolution/risk-token";
import { resolveToExistingGuest } from "../../src/lib/resolution/resolve";
import { getReservationById } from "../../src/lib/repositories/reservations";

const VERIFY_SID = "verify-session-sid";

export function verifyStaffLink(
  reservationId: string,
  guestId: string,
  staff = "テスト担当",
) {
  process.env.VERIFY_SESSION_STAFF = staff;
  process.env.VERIFY_SESSION_SID = VERIFY_SID;
  const reservation = getReservationById(reservationId);
  if (!reservation) throw new Error("reservation missing");
  const issued = issueLinkRiskToken(reservation, guestId, staff, VERIFY_SID);
  if (!issued.riskId) {
    throw new Error("risk token missing");
  }
  return resolveToExistingGuest(reservationId, guestId, {
    decidedBy: staff,
    recognition: "confirmed_same",
    riskToken: issued.riskId,
    sessionSid: VERIFY_SID,
  });
}