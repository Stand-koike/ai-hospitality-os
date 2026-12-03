import { prepareIsolatedVerifyDb } from "./verify-isolated-db";

prepareIsolatedVerifyDb("ux-flow");
process.env.AUTH_SESSION_SECRET =
  process.env.AUTH_SESSION_SECRET ?? "verify-test-secret-key-32chars";

import { closeDb } from "../src/db/client";
import { buildTodaysBrief } from "../src/lib/brief/today";
import { hasSafetyKeyword } from "../src/lib/brief/safety-notes";
import { getFacilityToday } from "../src/lib/brief/timezone";
import { addFacilityDays } from "../src/lib/import/parse-date";
import { isReturningGuest } from "../src/lib/guests/repeat";
import { parseFlexibleDate } from "../src/lib/import/parse-date";
import { importCanonicalRows } from "../src/lib/import/run-import";
import { manualToCanonicalRow } from "../src/lib/import/manual-to-canonical";
import { findSimilarNameWarnings } from "../src/lib/resolution/name-warnings";
import { resolveWithNewGuest } from "../src/lib/resolution/resolve";
import { verifyStaffLink } from "./lib/verify-link";
import { getReservationByExternalId } from "../src/lib/repositories/reservations";

function assert(cond: boolean, msg: string) {
  if (!cond) throw new Error(msg);
}

function canonicalRow(
  ext: string,
  overrides: Partial<Record<string, string>> = {},
) {
  return {
    external_reservation_id: ext,
    guest_name: "名前",
    check_in: getFacilityToday(),
    check_out: addFacilityDays(getFacilityToday(), 1),
    email: "",
    phone: "090-0000-0000",
    guest_name_kana: "",
    guest_count: "",
    room: "",
    source: "",
    booked_at: "",
    notes: "",
    ...overrides,
  };
}

function main() {
  assert(!!parseFlexibleDate("12/2"), "parseFlexibleDate 12/2");

  const walkIn = manualToCanonicalRow({
    walkIn: true,
    guestName: "テスト ウォークイン",
    checkIn: "12/2",
    checkOut: "12/3",
    phone: "090-0000-1111",
  });
  assert(walkIn.external_reservation_id.startsWith("WALKIN-"), "walk-in id");

  const today = getFacilityToday();
  const tomorrow = addFacilityDays(today, 1);

  const extS = `UX-SUZUKI-${Date.now()}`;
  importCanonicalRows(
    [
      canonicalRow(extS, {
        guest_name: "鈴木 美咲",
        check_in: today,
        check_out: tomorrow,
        phone: "080-1111-2222",
        source: "楽天",
        notes: "アレルギー:エビ",
      }),
    ],
    "manual",
  );
  const suzuki = getReservationByExternalId(extS)!;
  resolveWithNewGuest(suzuki.id);
  const brief = buildTodaysBrief(today);
  const suzukiRow = brief.arrivals.find((a) => a.reservationId === suzuki.id);
  assert(!!suzukiRow?.notes?.includes("エビ"), "brief notes");
  assert(suzukiRow!.hasSafetyNote && hasSafetyKeyword(suzukiRow!.notes), "safety");

  const extY1 = `UX-Y1-${Date.now()}`;
  const extY2 = `UX-Y2-${Date.now()}`;
  importCanonicalRows(
    [canonicalRow(extY1, { guest_name: "山田太郎", email: "y@example.com", phone: "090-2222-3333", check_in: today, check_out: tomorrow })],
    "manual",
  );
  const y1 = getReservationByExternalId(extY1)!;
  const { guestId: yid } = resolveWithNewGuest(y1.id);

  importCanonicalRows(
    [
      canonicalRow(extY2, {
        guest_name: "山田 太郎",
        email: "y@example.com",
        phone: "090-2222-3333",
        check_in: tomorrow,
        check_out: addFacilityDays(tomorrow, 1),
        source: "楽天",
      }),
    ],
    "manual",
  );
  const y2 = getReservationByExternalId(extY2)!;
  verifyStaffLink(y2.id, yid);
  assert(isReturningGuest(yid), "yamada repeat");

  const extS1 = `UX-S1-${Date.now()}`;
  importCanonicalRows(
    [
      canonicalRow(extS1, {
        guest_name: "佐藤 花子",
        phone: "0558-123456",
        source: "電話",
      }),
    ],
    "manual",
  );
  resolveWithNewGuest(getReservationByExternalId(extS1)!.id);

  const extS2 = `UX-S2-${Date.now()}`;
  importCanonicalRows(
    [
      canonicalRow(extS2, {
        guest_name: "佐藤 花子",
        phone: "0558-999999",
      }),
    ],
    "manual",
  );
  const sato2 = getReservationByExternalId(extS2)!;
  const warnings = findSimilarNameWarnings(
    sato2.bookerName,
    sato2.contactEmail,
    sato2.contactPhone,
  );
  assert(warnings.length >= 1, "sato duplicate name warning");

  console.log("verify-ux-flow: ok");
}

main();
closeDb();