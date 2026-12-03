/**
 * Playwright 用: verify:recognition が書く /tmp/wave15-screenshot-paths.json を
 * app.db に載せ替えるため、同一シナリオを手動シード。
 */
import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { getFacilityToday } from "../src/lib/brief/timezone";
import { importCanonicalRows } from "../src/lib/import/run-import";
import { createGuest } from "../src/lib/repositories/guests";
import { createGuestMoment } from "../src/lib/repositories/moments";
import { getReservationByExternalId } from "../src/lib/repositories/reservations";
import { createStay } from "../src/lib/repositories/stays";
import { verifyStaffLink } from "./lib/verify-link";
import { createTimelineEntry } from "../src/lib/repositories/timeline";
import { buildPrepChecklistForReservation } from "../src/lib/profiling/prep-checklist";

function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

if (!process.env.SKIP_ISOLATED) {
  process.env.DATABASE_URL = process.env.DATABASE_URL ?? "file:./data/app.db";
  execSync("npm run db:migrate", { stdio: "inherit", cwd: process.cwd() });
}

const today = getFacilityToday();

const fuji = createGuest({
  displayName: "藤原 R15",
  contactEmail: "fuji-r15-screen@shimoda.local",
  contactPhone: "090-1516-1516",
});
const fujiPast = `REC-W15-FUJI-P-${Date.now()}`;
importCanonicalRows(
  [
    {
      external_reservation_id: fujiPast,
      guest_name: "藤原 R15",
      check_in: addDays(today, -30),
      check_out: addDays(today, -28),
      email: "fuji-r15-screen@shimoda.local",
      phone: "090-1516-1516",
      guest_count: "2",
      room: "305",
      source: "直接",
      booked_at: "",
      notes: "",
    },
  ],
  "manual",
);
const fujiPastRes = getReservationByExternalId(fujiPast)!;
verifyStaffLink(fujiPastRes.id, fuji.id, "スクショ担当");
createStay({
  guestId: fuji.id,
  reservationId: fujiPastRes.id,
  checkInDate: fujiPastRes.checkInDate,
  checkOutDate: fujiPastRes.checkOutDate,
  status: "completed",
});
const fujiStay = `REC-W15-FUJI-S-${Date.now()}`;
importCanonicalRows(
  [
    {
      external_reservation_id: fujiStay,
      guest_name: "藤原 R15",
      check_in: today,
      check_out: addDays(today, 2),
      email: "fuji-r15-screen@shimoda.local",
      phone: "090-1516-1516",
      guest_count: "2",
      room: "306",
      source: "直接",
      booked_at: "",
      notes: "",
    },
  ],
  "manual",
);
const fujiStayRes = getReservationByExternalId(fujiStay)!;
verifyStaffLink(fujiStayRes.id, fuji.id, "スクショ担当");
createGuestMoment({
  guestId: fuji.id,
  categoryId: "health_allergy",
  summary: "卵アレルギー",
  createdBy: "スクショ担当",
});
createGuestMoment({
  guestId: fuji.id,
  categoryId: "health_allergy",
  summary: "そば重度",
  createdBy: "スクショ担当",
});
createGuestMoment({
  guestId: fuji.id,
  categoryId: "avoid_dislikes",
  summary: "提供で「蟹」を出さない",
  createdBy: "スクショ担当",
});
createGuestMoment({
  guestId: fuji.id,
  categoryId: "food_drink",
  summary: "日本酒好き",
  createdBy: "スクショ担当",
});
buildPrepChecklistForReservation(fuji.id, fujiStayRes.id);

const ebi = createGuest({
  displayName: "えび混合 R15",
  contactPhone: "090-1515-2525",
});
const ebiPast = `REC-W15-EBI-P-${Date.now()}`;
importCanonicalRows(
  [
    {
      external_reservation_id: ebiPast,
      guest_name: "えび混合 R15",
      check_in: addDays(today, -14),
      check_out: addDays(today, -12),
      phone: "090-1515-2525",
      guest_count: "2",
      room: "118",
      source: "直接",
      booked_at: "",
      notes: "",
    },
  ],
  "manual",
);
const ebiPastRes = getReservationByExternalId(ebiPast)!;
verifyStaffLink(ebiPastRes.id, ebi.id, "スクショ担当");
createStay({
  guestId: ebi.id,
  reservationId: ebiPastRes.id,
  checkInDate: ebiPastRes.checkInDate,
  checkOutDate: ebiPastRes.checkOutDate,
  status: "completed",
});
const ebiStay = `REC-W15-EBI-S-${Date.now()}`;
importCanonicalRows(
  [
    {
      external_reservation_id: ebiStay,
      guest_name: "えび混合 R15",
      check_in: today,
      check_out: addDays(today, 1),
      phone: "090-1515-2525",
      guest_count: "2",
      room: "119",
      source: "直接",
      booked_at: "",
      notes: "",
    },
  ],
  "manual",
);
const ebiStayRes = getReservationByExternalId(ebiStay)!;
verifyStaffLink(ebiStayRes.id, ebi.id, "スクショ担当");
createTimelineEntry({
  guestId: ebi.id,
  body: "アレルギーは特にないが、えびでかゆくなる",
  createdBy: "スクショ担当",
  relatedReservationId: ebiStayRes.id,
});
buildPrepChecklistForReservation(ebi.id, ebiStayRes.id);

const paths = {
  fuji: `/guests/${fuji.id}#repeat-prep`,
  ebi: `/guests/${ebi.id}#repeat-prep`,
};
require("node:fs").writeFileSync(
  "/tmp/wave15-screenshot-paths.json",
  JSON.stringify(paths, null, 2),
);
console.log(JSON.stringify(paths, null, 2));