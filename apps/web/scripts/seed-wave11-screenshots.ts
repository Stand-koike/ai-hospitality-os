/**
 * Seeds demo DB paths for Round 11 screenshot capture.
 */
import { execSync } from "node:child_process";
import { writeFileSync } from "node:fs";

if (!process.env.SKIP_ISOLATED) {
  process.env.DATABASE_URL = process.env.DATABASE_URL ?? "file:./data/app.db";
  execSync("npm run db:migrate", { stdio: "inherit", cwd: process.cwd() });
}

import { getFacilityToday } from "../src/lib/brief/timezone";
import { importCanonicalRows } from "../src/lib/import/run-import";
import { createGuest } from "../src/lib/repositories/guests";
import {
  createGuestMoment,
  listMomentsForGuest,
  setMomentUnlinkReview,
} from "../src/lib/repositories/moments";
import { getReservationByExternalId } from "../src/lib/repositories/reservations";
import { createStay } from "../src/lib/repositories/stays";
import { unlinkReservationFromGuest } from "../src/lib/resolution/unlink";
import { countUnlinkReviewItems } from "../src/lib/guests/unlink-review-count";
import { seedRecognitionPilot } from "./lib/seed-recognition-pilot";
import { verifyStaffLink } from "./lib/verify-link";

function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

const pilot = seedRecognitionPilot();
const today = getFacilityToday();

const reviewGuest = createGuest({
  displayName: "解除レビュー 例",
  contactEmail: "unlink-review@example.com",
  contactPhone: "090-5555-6666",
});
const ext = `REC-W11-UNLINK-${Date.now()}`;
importCanonicalRows(
  [
    {
      external_reservation_id: ext,
      guest_name: "解除レビュー 例",
      check_in: today,
      check_out: addDays(today, 2),
      email: "unlink-review@example.com",
      phone: "090-5555-6666",
      guest_count: "2",
      room: "402",
      source: "直接",
      booked_at: "",
      notes: "",
    },
  ],
  "manual",
);
const res = getReservationByExternalId(ext)!;
verifyStaffLink(res.id, reviewGuest.id, "スクショ担当");
createGuestMoment({
  guestId: reviewGuest.id,
  categoryId: "health_allergy",
  summary: "エビ。食べると重症になる",
  createdBy: "スクショ担当",
  relatedReservationId: res.id,
});
createGuestMoment({
  guestId: reviewGuest.id,
  categoryId: "food_drink",
  summary: "日本酒が好き",
  createdBy: "スクショ担当",
  relatedReservationId: res.id,
});
unlinkReservationFromGuest(res.id, "スクショ担当");
if (!listMomentsForGuest(reviewGuest.id).some((m) => m.unlinkReview === 1)) {
  throw new Error("unlink review missing");
}
countUnlinkReviewItems(reviewGuest.id);

const ext2 = `REC-W11-PREP-${Date.now()}`;
importCanonicalRows(
  [
    {
      external_reservation_id: ext2,
      guest_name: "解除レビュー 例",
      check_in: today,
      check_out: addDays(today, 2),
      email: "unlink-review@example.com",
      phone: "090-5555-6666",
      guest_count: "2",
      room: "403",
      source: "直接",
      booked_at: "",
      notes: "",
    },
  ],
  "manual",
);
const res2 = getReservationByExternalId(ext2)!;
verifyStaffLink(res2.id, reviewGuest.id, "スクショ担当");

const pastExt = `REC-W11-PAST-${Date.now()}`;
importCanonicalRows(
  [
    {
      external_reservation_id: pastExt,
      guest_name: "解除レビュー 例",
      check_in: addDays(today, -30),
      check_out: addDays(today, -28),
      email: "unlink-review@example.com",
      phone: "090-5555-6666",
      guest_count: "2",
      room: "401",
      source: "直接",
      booked_at: "",
      notes: "",
    },
  ],
  "manual",
);
const pastRes = getReservationByExternalId(pastExt)!;
verifyStaffLink(pastRes.id, reviewGuest.id, "スクショ担当");
createStay({
  guestId: reviewGuest.id,
  reservationId: pastRes.id,
  checkInDate: pastRes.checkInDate,
  checkOutDate: pastRes.checkOutDate,
  status: "completed",
});
const prepSev = createGuestMoment({
  guestId: reviewGuest.id,
  categoryId: "health_allergy",
  summary: "甲殻類NG（重症）",
  createdBy: "スクショ担当",
  relatedReservationId: res2.id,
});
setMomentUnlinkReview(prepSev.id, true);

const paths = {
  guestAfterUnlink: `/guests/${reviewGuest.id}`,
  prepAfterUnlink: `/guests/${reviewGuest.id}#repeat-prep`,
  briefAfterReload: "/",
  guestList: "/guests",
};

writeFileSync("/tmp/wave11-screenshot-paths.json", JSON.stringify(paths, null, 2));
console.log(JSON.stringify(paths, null, 2));