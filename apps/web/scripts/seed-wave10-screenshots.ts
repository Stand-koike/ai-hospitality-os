/**
 * Seeds demo DB paths for Round 10 screenshot capture (not used in verify).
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
import {
  getReservationByExternalId,
  listReservations,
} from "../src/lib/repositories/reservations";
import { unlinkReservationFromGuest } from "../src/lib/resolution/unlink";
import { getGuestById } from "../src/lib/repositories/guests";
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
const ext = `REC-W10-UNLINK-${Date.now()}`;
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
const flagged = listMomentsForGuest(reviewGuest.id).some(
  (m) => m.unlinkReview === 1,
);
if (!flagged) throw new Error("unlink review moment missing");
const reviewCount = countUnlinkReviewItems(reviewGuest.id);
if (reviewCount < 1) throw new Error("unlink review count missing");

const ext2 = `REC-W10-PREP-${Date.now()}`;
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

const kanaResId = pilot.kanaOtaReservationId;
const kanaRes = listReservations().find((r) => r.id === kanaResId);
if (!kanaRes) throw new Error("kana reservation missing");

const prepGuest = getGuestById(pilot.repeatGuestId);
if (!prepGuest) throw new Error("prep guest missing");
let prepRes = listReservations().find(
  (r) =>
    r.guestId === prepGuest.id &&
    r.guestResolutionStatus === "linked" &&
    r.checkInDate <= today &&
    r.checkOutDate >= today,
);
if (!prepRes) {
  const prepExt = `REC-W10-PREP-${Date.now()}`;
  importCanonicalRows(
    [
      {
        external_reservation_id: prepExt,
        guest_name: prepGuest.displayName,
        guest_name_kana: prepGuest.nameKana ?? "",
        check_in: today,
        check_out: addDays(today, 2),
        email: prepGuest.contactEmail ?? "",
        phone: prepGuest.contactPhone ?? "",
        guest_count: "2",
        room: "305",
        source: "直接",
        booked_at: "",
        notes: "",
      },
    ],
    "manual",
  );
  const imported = getReservationByExternalId(prepExt)!;
  verifyStaffLink(imported.id, prepGuest.id, "スクショ担当");
  prepRes = imported;
}
const prepSev = createGuestMoment({
  guestId: prepGuest.id,
  categoryId: "health_allergy",
  summary: "エビ。食べると重症になる",
  createdBy: "スクショ担当",
  relatedReservationId: prepRes.id,
});
setMomentUnlinkReview(prepSev.id, true);
const prepNeutral = createGuestMoment({
  guestId: prepGuest.id,
  categoryId: "food_drink",
  summary: "日本酒が好き",
  createdBy: "スクショ担当",
  relatedReservationId: prepRes.id,
});
setMomentUnlinkReview(prepNeutral.id, true);

const paths = {
  briefAfterUnlink: `/?notice=unlinked&review=${reviewCount}&guestId=${reviewGuest.id}`,
  guestSafetyAfterUnlink: `/guests/${reviewGuest.id}`,
  resolutionDupKana: `/resolution/${kanaResId}`,
  prepList: `/guests/${prepGuest.id}?res=${prepRes.id}#repeat-prep`,
};

const out = "/tmp/wave10-screenshot-paths.json";
writeFileSync(out, JSON.stringify(paths, null, 2));
console.log(out);
console.log(JSON.stringify(paths, null, 2));