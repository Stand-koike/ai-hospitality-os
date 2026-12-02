/**
 * Smoke: mobile capture route compiles; quick-capture categories count.
 * Full UI is manual; this script only checks data path.
 */
import { prepareIsolatedVerifyDb } from "./verify-isolated-db";

prepareIsolatedVerifyDb("gamma4");

import { closeDb } from "../src/db/client";
import { GAP_TARGET_CATEGORIES } from "../src/lib/moments/categories";
import { getFacilityToday } from "../src/lib/brief/timezone";
import { importCanonicalRows } from "../src/lib/import/run-import";
import { validateCanonicalFields } from "../src/lib/import/validate";
import { resolveWithNewGuest } from "../src/lib/resolution/resolve";
import { getReservationByExternalId } from "../src/lib/repositories/reservations";
import { createGuestMoment } from "../src/lib/repositories/moments";

function assert(cond: boolean, msg: string) {
  if (!cond) throw new Error(msg);
}

function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

function main() {
  assert(GAP_TARGET_CATEGORIES.length >= 7, "categories");
  const today = getFacilityToday();
  const ext = `BK-G4-${Date.now()}`;
  const raw = {
    external_reservation_id: ext,
    guest_name: "モバイル 花子",
    check_in: today,
    check_out: addDays(today, 1),
    email: `g4-${Date.now()}@example.com`,
    phone: "",
    guest_name_kana: "",
    guest_count: "",
    room: "",
    source: "",
    booked_at: "",
    notes: "",
  };
  assert(validateCanonicalFields(raw).ok, "v");
  importCanonicalRows([raw], "manual");
  const res = getReservationByExternalId(ext)!;
  const { guestId } = resolveWithNewGuest(res.id);
  createGuestMoment({
    guestId,
    categoryId: "food_drink",
    summary: "モバイルテスト",
    presetKey: "fd_japanese_sake",
    relatedReservationId: res.id,
  });
  console.log("verify-gamma4: ok");
}

main();
closeDb();