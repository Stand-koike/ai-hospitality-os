/**
 * Playwright 用: verify:recognition が書く /tmp/wave16-screenshot-paths.json を
 * 本番 DB に流し込み、藤原（既定 seed）とヘッダ dedupe ゲストを開けるようにする。
 */
import { readFileSync, writeFileSync } from "node:fs";
import { execSync } from "node:child_process";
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

const rawPaths = readFileSync("/tmp/wave16-screenshot-paths.json", "utf8");
const paths = JSON.parse(rawPaths) as { fuji: string; header: string };

const pilot = seedRecognitionPilot();
const today = getFacilityToday();
const ext = `REC-W16-SCREEN-${Date.now()}`;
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
      notes: "wave16 screenshot stay",
    },
  ],
  "manual",
);
const res = getReservationByExternalId(ext)!;
verifyStaffLink(res.id, pilot.repeatGuestId, "スクショ担当");
buildPrepChecklistForReservation(pilot.repeatGuestId, res.id);

writeFileSync(
  "/tmp/wave16-screenshot-paths.json",
  JSON.stringify(
    {
      fuji: `/guests/${pilot.repeatGuestId}#repeat-prep`,
      header: paths.header,
    },
    null,
    2,
  ),
);

console.log("wave16 seed ok", pilot.repeatGuestId, paths.header);