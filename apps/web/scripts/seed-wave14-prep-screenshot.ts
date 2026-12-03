import { execSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { getFacilityToday } from "../src/lib/brief/timezone";
import { importCanonicalRows } from "../src/lib/import/run-import";
import { createGuest } from "../src/lib/repositories/guests";
import { createGuestMoment } from "../src/lib/repositories/moments";
import { getReservationByExternalId } from "../src/lib/repositories/reservations";
import { createStay } from "../src/lib/repositories/stays";
import { verifyStaffLink } from "./lib/verify-link";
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
  displayName: "藤原 修",
  contactEmail: "fujiwara-r14@example.com",
  contactPhone: "090-1111-2222",
});

const pastExt = `REC-W14-PAST-${Date.now()}`;
importCanonicalRows(
  [
    {
      external_reservation_id: pastExt,
      guest_name: "藤原 修",
      check_in: addDays(today, -30),
      check_out: addDays(today, -28),
      email: "fujiwara-r14@example.com",
      phone: "090-1111-2222",
      guest_count: "2",
      room: "205",
      source: "直接",
      booked_at: "",
      notes: "",
    },
  ],
  "manual",
);
const pastRes = getReservationByExternalId(pastExt)!;
verifyStaffLink(pastRes.id, fuji.id, "スクショ担当");
createStay({
  guestId: fuji.id,
  reservationId: pastRes.id,
  checkInDate: pastRes.checkInDate,
  checkOutDate: pastRes.checkOutDate,
  status: "completed",
});

const ext = `REC-W14-STAY-${Date.now()}`;
importCanonicalRows(
  [
    {
      external_reservation_id: ext,
      guest_name: "藤原 修",
      check_in: today,
      check_out: addDays(today, 2),
      email: "fujiwara-r14@example.com",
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
verifyStaffLink(res.id, fuji.id, "スクショ担当");

createGuestMoment({
  guestId: fuji.id,
  categoryId: "health_allergy",
  summary: "そば重度",
  createdBy: "スクショ担当",
  relatedReservationId: res.id,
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
  summary: "焼酎好き",
  createdBy: "スクショ担当",
});

const sato = createGuest({
  displayName: "佐藤 健",
  contactEmail: "sato-r14-a@example.com",
  contactPhone: "090-1000-0001",
});
const peerB = createGuest({
  displayName: "佐藤 健",
  contactEmail: "sato-r14-b@example.com",
  contactPhone: "090-2000-0002",
});
createGuestMoment({
  guestId: peerB.id,
  categoryId: "health_allergy",
  summary: "卵アレルギー",
  createdBy: "スクショ担当",
});

const satoExt = `REC-W14-SATO-${Date.now()}`;
importCanonicalRows(
  [
    {
      external_reservation_id: satoExt,
      guest_name: "佐藤 健",
      check_in: addDays(today, -20),
      check_out: addDays(today, -18),
      email: "sato-r14-a@example.com",
      phone: "090-1000-0001",
      guest_count: "2",
      room: "110",
      source: "直接",
      booked_at: "",
      notes: "",
    },
  ],
  "manual",
);
const satoPast = getReservationByExternalId(satoExt)!;
verifyStaffLink(satoPast.id, sato.id, "スクショ担当");
createStay({
  guestId: sato.id,
  reservationId: satoPast.id,
  checkInDate: satoPast.checkInDate,
  checkOutDate: satoPast.checkOutDate,
  status: "completed",
});
const satoStayExt = `REC-W14-SATO-STAY-${Date.now()}`;
importCanonicalRows(
  [
    {
      external_reservation_id: satoStayExt,
      guest_name: "佐藤 健",
      check_in: today,
      check_out: addDays(today, 1),
      email: "sato-r14-a@example.com",
      phone: "090-1000-0001",
      guest_count: "2",
      room: "111",
      source: "直接",
      booked_at: "",
      notes: "",
    },
  ],
  "manual",
);
const satoStay = getReservationByExternalId(satoStayExt)!;
verifyStaffLink(satoStay.id, sato.id, "スクショ担当");
buildPrepChecklistForReservation(sato.id, satoStay.id);

buildPrepChecklistForReservation(fuji.id, res.id);

writeFileSync(
  "/tmp/wave14-screenshot-paths.json",
  JSON.stringify(
    {
      fuji: `/guests/${fuji.id}#repeat-prep`,
      sato: `/guests/${sato.id}#repeat-prep`,
    },
    null,
    2,
  ),
);
console.log("guests", fuji.id, sato.id);