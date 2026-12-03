import { prepareIsolatedVerifyDb } from "./verify-isolated-db";

prepareIsolatedVerifyDb("brief");

import { closeDb } from "../src/db/client";
import { buildTodaysBrief } from "../src/lib/brief/today";
import { compareBriefRows, splitRepeatRows } from "../src/lib/brief/sort-rows";
import {
  buildCaptureDraftItems,
  togglePresetKey,
} from "../src/lib/moments/capture-draft";
import { getFacilityToday } from "../src/lib/brief/timezone";
import { importCanonicalRows } from "../src/lib/import/run-import";
import { validateCanonicalFields } from "../src/lib/import/validate";
import { resolveWithNewGuest } from "../src/lib/resolution/resolve";
import { getReservationByExternalId } from "../src/lib/repositories/reservations";

function addDays(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

function main() {
  const today = getFacilityToday();
  const ext = `BK-BRIEF-${Date.now()}`;
  const raw = {
    external_reservation_id: ext,
    guest_name: "Brief テスト",
    check_in: today,
    check_out: addDays(today, 2),
    email: `brief-${Date.now()}@example.com`,
    phone: "",
    guest_name_kana: "",
    guest_count: "",
    room: "101",
    source: "",
    booked_at: "",
    notes: "",
  };
  const v = validateCanonicalFields(raw);
  if (!v.ok) throw new Error(v.message);
  importCanonicalRows([raw], "manual");
  const reservation = getReservationByExternalId(ext);
  if (!reservation) throw new Error("no reservation");

  let brief = buildTodaysBrief(today);
  const foundUnresolved = brief.arrivals.some(
    (a) => a.reservationId === reservation.id,
  );
  if (!foundUnresolved) throw new Error("arrival not on brief");

  resolveWithNewGuest(reservation.id);
  brief = buildTodaysBrief(today);
  const foundLinked = brief.arrivals.find((a) => a.reservationId === reservation.id);
  if (!foundLinked?.guestId) throw new Error("linked arrival missing guest");
  if (foundLinked.guestResolutionStatus !== "linked") {
    throw new Error("should be linked");
  }

  const first = compareBriefRows(
    { isRepeatGuest: true, guestResolutionStatus: "linked", displayName: "B" },
    { isRepeatGuest: false, guestResolutionStatus: "linked", displayName: "A" },
  );
  if (first >= 0) throw new Error("repeat rows must sort first");
  const split = splitRepeatRows([
    { isRepeatGuest: false, displayName: "新規" },
    { isRepeatGuest: true, displayName: "再来" },
  ]);
  if (split.repeats.length !== 1 || split.others.length !== 1) {
    throw new Error("splitRepeatRows");
  }
  const items = buildCaptureDraftItems({
    presets: [{ key: "fav_sake", summary: "日本酒が好き" }],
    selectedPresetKeys: ["fav_sake"],
    freeText: "梅酒も好き",
  });
  if (items.length !== 2) throw new Error("free text keeps category draft items");
  if (items[1]?.summary !== "梅酒も好き" || items[1]?.presetKey) {
    throw new Error("free text item should have no preset key");
  }
  const toggled = togglePresetKey(["fav_sake"], "fav_sake");
  if (toggled.length !== 0) throw new Error("toggle off");

  console.log("verify-brief: ok");
  closeDb();
}

main();
