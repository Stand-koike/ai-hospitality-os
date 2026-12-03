/**
 * Round 12 screenshot seed: non-admin unlink UI + prep after discard.
 */
import { execSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { eq } from "drizzle-orm";
import { getDb } from "../src/db/client";
import { timelineEntries } from "../src/db/schema";

if (!process.env.SKIP_ISOLATED) {
  process.env.DATABASE_URL = process.env.DATABASE_URL ?? "file:./data/app.db";
  execSync("npm run db:migrate", { stdio: "inherit", cwd: process.cwd() });
}

import { getFacilityToday } from "../src/lib/brief/timezone";
import { importCanonicalRows } from "../src/lib/import/run-import";
import { createGuest } from "../src/lib/repositories/guests";
import {
  createGuestMoment,
  setMomentUnlinkReview,
} from "../src/lib/repositories/moments";
import { getReservationByExternalId } from "../src/lib/repositories/reservations";
import { createStay } from "../src/lib/repositories/stays";
import { verifyStaffLink } from "./lib/verify-link";
import { buildPrepChecklistForReservation } from "../src/lib/profiling/prep-checklist";
import { syncPrepAfterGuestRecordChange } from "../src/lib/profiling/sync-prep-after-record";
import { createTimelineEntry } from "../src/lib/repositories/timeline";

function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

const today = getFacilityToday();

const guest = createGuest({
  displayName: "Round12 解除例",
  contactPhone: "090-6000-7000",
});

const pastExt = `REC-W12-PAST-${Date.now()}`;
importCanonicalRows(
  [
    {
      external_reservation_id: pastExt,
      guest_name: "Round12 解除例",
      check_in: addDays(today, -20),
      check_out: addDays(today, -18),
      phone: "090-6000-7000",
      guest_count: "2",
      room: "210",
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

const ext = `REC-W12-STAY-${Date.now()}`;
importCanonicalRows(
  [
    {
      external_reservation_id: ext,
      guest_name: "Round12 解除例",
      check_in: today,
      check_out: addDays(today, 2),
      phone: "090-6000-7000",
      guest_count: "2",
      room: "512",
      source: "直接",
      booked_at: "",
      notes: "",
    },
  ],
  "manual",
);
const res = getReservationByExternalId(ext)!;
verifyStaffLink(res.id, guest.id, "スクショ担当");

const severe = createGuestMoment({
  guestId: guest.id,
  categoryId: "health_allergy",
  summary: "甲殻類NG（重症）",
  createdBy: "スクショ担当",
  relatedReservationId: res.id,
});
setMomentUnlinkReview(severe.id, true);

const pref = createGuestMoment({
  guestId: guest.id,
  categoryId: "food_drink",
  summary: "記念日。ケーキ希望",
  createdBy: "スクショ担当",
  relatedReservationId: res.id,
});
setMomentUnlinkReview(pref.id, true);

const nuts = createGuestMoment({
  guestId: guest.id,
  categoryId: "avoid_dislikes",
  summary: "ナッツ不可",
  createdBy: "スクショ担当",
  relatedReservationId: res.id,
});
setMomentUnlinkReview(nuts.id, true);

const tl = createTimelineEntry({
  guestId: guest.id,
  body: "甲殻類ダメ",
  createdBy: "スクショ担当",
  relatedReservationId: res.id,
});
getDb()
  .update(timelineEntries)
  .set({ unlinkReview: 1 })
  .where(eq(timelineEntries.id, tl.id))
  .run();

buildPrepChecklistForReservation(guest.id, res.id);

const tlHidden = createTimelineEntry({
  guestId: guest.id,
  body: "記念日。ケーキ希望",
  createdBy: "スクショ担当",
  relatedReservationId: res.id,
});
getDb()
  .update(timelineEntries)
  .set({ unlinkReview: 1, visibility: "hidden" })
  .where(eq(timelineEntries.id, tlHidden.id))
  .run();

getDb()
  .update(timelineEntries)
  .set({ unlinkReview: 0, visibility: "hidden" })
  .where(eq(timelineEntries.id, tl.id))
  .run();
setMomentUnlinkReview(nuts.id, false);
getDb()
  .update(timelineEntries)
  .set({ visibility: "hidden", unlinkReview: 0 })
  .where(eq(timelineEntries.id, tlHidden.id))
  .run();

syncPrepAfterGuestRecordChange(guest.id);

const paths = {
  guestNonAdmin: `/guests/${guest.id}#profile-capture`,
  prepAfterDiscard: `/guests/${guest.id}#repeat-prep`,
};

writeFileSync("/tmp/wave12-screenshot-paths.json", JSON.stringify(paths, null, 2));
console.log(JSON.stringify(paths, null, 2));