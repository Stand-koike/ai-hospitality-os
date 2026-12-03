import { prepareIsolatedVerifyDb } from "./verify-isolated-db";

prepareIsolatedVerifyDb("foundation");

import { closeDb } from "../src/db/client";
import { createGuest } from "../src/lib/repositories/guests";
import { createReservation } from "../src/lib/repositories/reservations";
import { createStay } from "../src/lib/repositories/stays";
import { createGuestMoment } from "../src/lib/repositories/moments";

async function main() {
  const guest = createGuest({
    displayName: "山田 太郎",
    contactEmail: "guest@example.com",
  });
  const reservation = createReservation({
    externalReservationId: `verify-${Date.now()}`,
    bookerName: "山田 太郎",
    checkInDate: "2026-10-01",
    checkOutDate: "2026-10-03",
    contactEmail: "guest@example.com",
    importSource: "manual",
    guestResolutionStatus: "linked",
    guestId: guest.id,
  });
  const stay = createStay({
    guestId: guest.id,
    reservationId: reservation.id,
    checkInDate: reservation.checkInDate,
    checkOutDate: reservation.checkOutDate,
  });
  const moment = createGuestMoment({
    guestId: guest.id,
    categoryId: "other",
    summary: "Foundation verify: 記録テスト",
    relatedReservationId: reservation.id,
    createdBy: "verify",
  });
  console.log(
    JSON.stringify({
      guest: guest.id,
      reservation: reservation.id,
      stay: stay.id,
      moment: moment.id,
    }),
  );
  closeDb();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});