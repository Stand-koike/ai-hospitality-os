import { execSync } from "node:child_process";
import { writeFileSync } from "node:fs";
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
const guest = createGuest({
  displayName: "Prep表示 R13",
  contactPhone: "090-7000-8000",
});

const pastExt = `REC-W13-PAST-${Date.now()}`;
importCanonicalRows(
  [
    {
      external_reservation_id: pastExt,
      guest_name: "Prep表示 R13",
      check_in: addDays(today, -14),
      check_out: addDays(today, -12),
      phone: "090-7000-8000",
      guest_count: "2",
      room: "118",
      source: "直接",
      booked_at: "",
      notes: "",
    },
  ],
  "manual",
);
const pastRes = getReservationByExternalId(pastExt)!;
verifyStaffLink(pastRes.id, guest.id, "スクショ担当");
createStay({
  guestId: guest.id,
  reservationId: pastRes.id,
  checkInDate: pastRes.checkInDate,
  checkOutDate: pastRes.checkOutDate,
  status: "completed",
});

const ext = `REC-W13-STAY-${Date.now()}`;
importCanonicalRows(
  [
    {
      external_reservation_id: ext,
      guest_name: "Prep表示 R13",
      check_in: today,
      check_out: addDays(today, 2),
      phone: "090-7000-8000",
      guest_count: "2",
      room: "318",
      source: "直接",
      booked_at: "",
      notes: "",
    },
  ],
  "manual",
);
const res = getReservationByExternalId(ext)!;
verifyStaffLink(res.id, guest.id, "スクショ担当");

createGuestMoment({
  guestId: guest.id,
  categoryId: "health_allergy",
  summary: "えび重度",
  createdBy: "スクショ担当",
  relatedReservationId: res.id,
});
createTimelineEntry({
  guestId: guest.id,
  body: "卵NG",
  createdBy: "スクショ担当",
  relatedReservationId: res.id,
});
createGuestMoment({
  guestId: guest.id,
  categoryId: "food_drink",
  summary: "日本酒が好き",
  createdBy: "スクショ担当",
});

buildPrepChecklistForReservation(guest.id, res.id);

writeFileSync(
  "/tmp/wave13-screenshot-paths.json",
  JSON.stringify({ prep: `/guests/${guest.id}#repeat-prep` }, null, 2),
);
console.log("guest", guest.id);