/**
 * Seeds demo DB paths for Round 9 screenshot capture (not used in verify).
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
import { createGuestMoment, listMomentsForGuest } from "../src/lib/repositories/moments";
import {
  getReservationByExternalId,
  listReservations,
} from "../src/lib/repositories/reservations";
import { listGuests } from "../src/lib/repositories/guests";
import { unlinkReservationFromGuest } from "../src/lib/resolution/unlink";
import { seedRecognitionPilot } from "./lib/seed-recognition-pilot";
import { verifyStaffLink } from "./lib/verify-link";

function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

const pilot = seedRecognitionPilot();
const today = getFacilityToday();
const umikao = listGuests().find((g) => g.displayName === "海香")!;

const reviewGuest = createGuest({
  displayName: "解除レビュー 例",
  contactEmail: "unlink-review@example.com",
  contactPhone: "090-5555-6666",
});
const ext = `REC-W9-UNLINK-${Date.now()}`;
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
  summary: "リンク期間中に記録した甲殻類アレルギー",
  createdBy: "スクショ担当",
  relatedReservationId: res.id,
});
unlinkReservationFromGuest(res.id, "スクショ担当");
const flagged = listMomentsForGuest(reviewGuest.id).some(
  (m) => m.unlinkReview === 1,
);
if (!flagged) throw new Error("unlink review moment missing");

const paths = {
  brief: "/",
  guestSafety: `/guests/${umikao.id}`,
  resolutionDup: `/resolution/${pilot.sameNameFalseReservationId}`,
  unlinkReview: `/guests/${reviewGuest.id}`,
  checkIn: listReservations().find((r) => r.id === pilot.sameNameFalseReservationId)
    ?.checkInDate,
};

const out = "/tmp/wave9-screenshot-paths.json";
writeFileSync(out, JSON.stringify(paths, null, 2));
console.log(out);
console.log(JSON.stringify(paths, null, 2));