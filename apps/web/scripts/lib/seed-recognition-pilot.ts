/**
 * Minimal fictional pilot guests for simplified ならいの風 demo.
 */
import { getFacilityToday } from "../../src/lib/brief/timezone";
import { importCanonicalRows } from "../../src/lib/import/run-import";
import { createGuestMoment } from "../../src/lib/repositories/moments";
import { createGuest } from "../../src/lib/repositories/guests";
import {
  getReservationByExternalId,
} from "../../src/lib/repositories/reservations";
import { verifyStaffLink } from "./verify-link";
import { createStay } from "../../src/lib/repositories/stays";
import { addGuestAvoidance } from "../../src/lib/repositories/guest-avoid";

function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

export type RecognitionPilotSeed = {
  today: string;
  repeatGuestId: string;
  familyGuestId: string;
  allergyGuestId: string;
  firstTimerReservationId: string;
  sameNameGuestA: string;
  sameNameGuestB: string;
};

export function seedRecognitionPilot(): RecognitionPilotSeed {
  const today = getFacilityToday();

  const repeatCouple = createGuest({
    displayName: "藤原 夫婦",
    nameKana: "フジワラ フウフ",
    contactEmail: "fuji.couple@example.com",
    contactPhone: "090-1000-2001",
  });
  const pastExt = `REC-PAST-COUPLE-${Date.now()}`;
  importCanonicalRows(
    [
      {
        external_reservation_id: pastExt,
        guest_name: "藤原 夫婦",
        check_in: addDays(today, -90),
        check_out: addDays(today, -88),
        email: "fuji.couple@example.com",
        phone: "090-1000-2001",
        guest_count: "2",
      },
    ],
    "manual",
  );
  const pastRes = getReservationByExternalId(pastExt)!;
  verifyStaffLink(pastRes.id, repeatCouple.id, "seed");
  createStay({
    guestId: repeatCouple.id,
    reservationId: pastRes.id,
    checkInDate: pastRes.checkInDate,
    checkOutDate: pastRes.checkOutDate,
    status: "completed",
  });
  createGuestMoment({
    guestId: repeatCouple.id,
    categoryId: "favorite",
    summary: "日本酒が好き",
    createdBy: "seed",
  });
  const arrivalExt = `REC-ARRIVE-COUPLE-${Date.now()}`;
  importCanonicalRows(
    [
      {
        external_reservation_id: arrivalExt,
        guest_name: "藤原 夫婦",
        check_in: today,
        check_out: addDays(today, 2),
        email: "fuji.couple@example.com",
        phone: "090-1000-2001",
        guest_count: "2",
      },
    ],
    "manual",
  );
  verifyStaffLink(getReservationByExternalId(arrivalExt)!.id, repeatCouple.id, "seed");

  const family = createGuest({
    displayName: "海東 一家",
    nameKana: "カイトウ イッカ",
    contactEmail: "kaito.family@example.com",
  });
  const familyExt = `REC-FAMILY-${Date.now()}`;
  importCanonicalRows(
    [
      {
        external_reservation_id: familyExt,
        guest_name: "海東 一家",
        check_in: today,
        check_out: addDays(today, 1),
        email: "kaito.family@example.com",
        guest_count: "3",
        notes: "お子さま連れ",
      },
    ],
    "manual",
  );
  verifyStaffLink(getReservationByExternalId(familyExt)!.id, family.id, "seed");
  createGuestMoment({
    guestId: family.id,
    categoryId: "anniversary",
    summary: "子どもの誕生日旅行",
    createdBy: "seed",
  });

  const allergyGuest = createGuest({
    displayName: "望月 そば",
    contactEmail: "mochizuki@example.com",
  });
  const allergyExt = `REC-ALLERGY-${Date.now()}`;
  importCanonicalRows(
    [
      {
        external_reservation_id: allergyExt,
        guest_name: "望月 そば",
        check_in: today,
        check_out: addDays(today, 1),
        email: "mochizuki@example.com",
      },
    ],
    "manual",
  );
  verifyStaffLink(getReservationByExternalId(allergyExt)!.id, allergyGuest.id, "seed");
  addGuestAvoidance({
    guestId: allergyGuest.id,
    itemCode: "soba",
    recordedBy: "seed",
    allergyConfirmed: true,
  });

  const firstExt = `REC-FIRST-${Date.now()}`;
  importCanonicalRows(
    [
      {
        external_reservation_id: firstExt,
        guest_name: "初泊 ゲスト",
        check_in: today,
        check_out: addDays(today, 1),
        email: "first@example.com",
      },
    ],
    "manual",
  );
  const firstRes = getReservationByExternalId(firstExt)!;

  const sameA = createGuest({
    displayName: "田中 一郎",
    contactEmail: "tanaka.a@example.com",
    contactPhone: "090-3000-0001",
  });
  const sameB = createGuest({
    displayName: "田中 一郎",
    contactEmail: "tanaka.b@example.com",
    contactPhone: "090-3000-0002",
  });

  return {
    today,
    repeatGuestId: repeatCouple.id,
    familyGuestId: family.id,
    allergyGuestId: allergyGuest.id,
    firstTimerReservationId: firstRes.id,
    sameNameGuestA: sameA.id,
    sameNameGuestB: sameB.id,
  };
}