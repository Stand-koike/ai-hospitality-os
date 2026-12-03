/**
 * Default recognition pilot seed + 藤原 linked reservation (screenshots).
 */
import { writeFileSync } from "node:fs";
import { seedRecognitionPilot } from "./lib/seed-recognition-pilot";
import { getFacilityToday } from "../src/lib/brief/timezone";
import { importCanonicalRows } from "../src/lib/import/run-import";
import { getReservationByExternalId } from "../src/lib/repositories/reservations";
import { verifyStaffLink } from "./lib/verify-link";
import { syncPrepChecklistRows } from "../src/lib/repositories/prep-checklist";
import { unlinkReservationFromGuest } from "../src/lib/resolution/unlink";
import { addGuestAllergy } from "../src/lib/repositories/guest-allergies";

function addDays(iso: string, d: number) {
  const [y, m, day] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, day + d)).toISOString().slice(0, 10);
}

const pilot = seedRecognitionPilot();
const today = getFacilityToday();
const ext = `REC-W18-SCREEN-${Date.now()}`;
importCanonicalRows(
  [
    {
      external_reservation_id: ext,
      guest_name: "藤原 修",
      check_in: today,
      check_out: addDays(today, 2),
      email: "fujiwara@example.com",
      phone: "090-1111-2222",
      guest_count: "2",
      room: "305",
      source: "直接",
      booked_at: "",
      notes: "",
    },
  ],
  "manual",
);
const res = getReservationByExternalId(ext)!;
verifyStaffLink(res.id, pilot.repeatGuestId, "支配人");
syncPrepChecklistRows(pilot.repeatGuestId, res.id);

const extUnlink = `REC-W18-UNLINK-${Date.now()}`;
importCanonicalRows(
  [
    {
      external_reservation_id: extUnlink,
      guest_name: "藤原 修",
      check_in: today,
      check_out: addDays(today, 1),
      email: "fujiwara@example.com",
      phone: "090-1111-2222",
      guest_count: "1",
      room: "306",
      source: "直接",
      booked_at: "",
      notes: "",
    },
  ],
  "manual",
);
const resUnlink = getReservationByExternalId(extUnlink)!;
verifyStaffLink(resUnlink.id, pilot.repeatGuestId, "支配人");
addGuestAllergy({
  guestId: pilot.repeatGuestId,
  allergenCode: "nyuu",
  severity: "symptoms",
  subjectWho: "本人",
  recordedBy: "支配人",
  source: "profile",
});
process.env.STAFF_ADMIN_NAMES = "支配人";
unlinkReservationFromGuest(resUnlink.id, "支配人");

const paths = {
  fujiPrep: `/guests/${pilot.repeatGuestId}?reservationId=${res.id}#repeat-prep`,
  fujiUnlink: `/guests/${pilot.repeatGuestId}#repeat-prep`,
  fujiHint: `/guests/${pilot.repeatGuestId}#profile-capture`,
  fujiCollapsed: `/guests/${pilot.repeatGuestId}#guest-allergies`,
  brief: "/",
};
writeFileSync("/tmp/wave18-screenshot-paths.json", JSON.stringify(paths, null, 2));
console.log(JSON.stringify({ repeatGuestId: pilot.repeatGuestId, ...paths }));