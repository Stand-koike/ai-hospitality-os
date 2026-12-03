/**
 * Playwright 用: 構造化アレルギー・移し替え・prep を本番 DB に流し込む。
 */
import { writeFileSync } from "node:fs";
import { getFacilityToday } from "../src/lib/brief/timezone";
import { importCanonicalRows } from "../src/lib/import/run-import";
import { getReservationByExternalId } from "../src/lib/repositories/reservations";
import { verifyStaffLink } from "./lib/verify-link";
import { seedRecognitionPilot } from "./lib/seed-recognition-pilot";
import { buildPrepChecklistForReservation } from "../src/lib/profiling/prep-checklist";

function addDays(iso: string, d: number) {
  const [y, m, day] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, day + d)).toISOString().slice(0, 10);
}

const pilot = seedRecognitionPilot();
const today = getFacilityToday();
const ext = `REC-W17-SCREEN-${Date.now()}`;
importCanonicalRows(
  [
    {
      external_reservation_id: ext,
      guest_name: "藤原 修",
      check_in: today,
      check_out: addDays(today, 2),
      email: "fujiwara@example.com",
      phone: "090-1111-2222",
      guest_name_kana: "フジワラ オサム",
      guest_count: "2",
      room: "305",
      source: "直接",
      booked_at: "",
      notes: "wave17 structured allergy demo",
    },
  ],
  "manual",
);
const res = getReservationByExternalId(ext)!;
verifyStaffLink(res.id, pilot.repeatGuestId, "スクショ担当");
buildPrepChecklistForReservation(pilot.repeatGuestId, res.id);

writeFileSync(
  "/tmp/wave17-screenshot-paths.json",
  JSON.stringify(
    {
      allergyForm: `/guests/${pilot.repeatGuestId}#guest-allergies`,
      fujiPrep: `/guests/${pilot.repeatGuestId}#repeat-prep`,
      migration: `/guests/${pilot.repeatGuestId}`,
      capture: `/guests/${pilot.repeatGuestId}/capture`,
    },
    null,
    2,
  ),
);

console.log("wave17 seed ok", pilot.repeatGuestId);