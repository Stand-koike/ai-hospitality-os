import { getFacilityToday } from "../../src/lib/brief/timezone";
import { importCanonicalRows } from "../../src/lib/import/run-import";
import { validateCanonicalFields } from "../../src/lib/import/validate";
import {
  resolveWithNewGuest,
} from "../../src/lib/resolution/resolve";
import { verifyStaffLink } from "./verify-link";
import { getReservationByExternalId } from "../../src/lib/repositories/reservations";
import { createGuestMoment } from "../../src/lib/repositories/moments";
import { createHandoffNote } from "../../src/lib/repositories/handoff";
import { upsertParty } from "../../src/lib/repositories/party";
import { createGuest } from "../../src/lib/repositories/guests";

function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

export type ShimodaSeed = {
  today: string;
  familyGuestId: string;
  familyReservationId: string;
  repeatGuestId: string;
  walkInGuestId: string;
};

/** Realistic mix for handoff simulation (下田・伊豆 small inn). */
export function seedShimodaPilot(): ShimodaSeed {
  const today = getFacilityToday();
  const rows = [
    {
      external_reservation_id: `SHIM-FAM-${Date.now()}`,
      guest_name: "家族 海香",
      check_in: today,
      check_out: addDays(today, 2),
      email: "kaori.family@example.com",
      phone: "055-000-0001",
      guest_name_kana: "カゾク カオリ",
      guest_count: "4",
      room: "海側201",
      source: "公式",
      booked_at: "",
      notes: "子供2名。甲殻類アレルギー（旦那）。結婚記念日旅行",
    },
    {
      external_reservation_id: `SHIM-REP-${Date.now() + 1}`,
      guest_name: "藤原 修",
      check_in: addDays(today, -90),
      check_out: addDays(today, -88),
      email: "fujiwara@example.com",
      phone: "090-1111-2222",
      guest_name_kana: "フジワラ オサム",
      guest_count: "2",
      room: "305",
      source: "楽天",
      booked_at: "",
      notes: "",
    },
    {
      external_reservation_id: `SHIM-REP2-${Date.now() + 2}`,
      guest_name: "藤原 修",
      check_in: today,
      check_out: addDays(today, 1),
      email: "fujiwara@example.com",
      phone: "090-1111-2222",
      guest_name_kana: "フジワラ オサム",
      guest_count: "2",
      room: "305",
      source: "リピート",
      booked_at: "",
      notes: "展望風呂を希望",
    },
  ];

  for (const raw of rows) {
    assert(validateCanonicalFields(raw).ok, "import validate");
    importCanonicalRows([raw], "manual");
  }

  const famRes = getReservationByExternalId(rows[0].external_reservation_id)!;
  const { guestId: familyGuestId } = resolveWithNewGuest(famRes.id);

  const pastRes = getReservationByExternalId(rows[1].external_reservation_id)!;
  const { guestId: repeatGuestId } = resolveWithNewGuest(pastRes.id);
  createGuestMoment({
    guestId: repeatGuestId,
    categoryId: "food_drink",
    summary: "日本酒より焼酎。魚介は好き",
    createdBy: "昼番 佐藤",
  });
  createGuestMoment({
    guestId: repeatGuestId,
    categoryId: "avoid_dislikes",
    summary: "蒸し蟹は苦手",
    createdBy: "昼番 佐藤",
  });
  createGuestMoment({
    guestId: repeatGuestId,
    categoryId: "food_drink",
    summary: "朝食は和食コース",
    createdBy: "昼番 佐藤",
  });

  const repRes = getReservationByExternalId(rows[2].external_reservation_id)!;
  verifyStaffLink(repRes.id, repeatGuestId, "seed");

  createGuestMoment({
    guestId: familyGuestId,
    categoryId: "avoid_dislikes",
    summary: "甲殻類アレルギー（要エプロン・別盛）",
    createdBy: "昼番 鈴木",
  });
  createHandoffNote({
    guestId: familyGuestId,
    reservationId: famRes.id,
    body: "夕食コースで甲殻類の出汁NG。キッチン共有済みだが、朝食ビュッフェの再確認を",
    priority: "action_required",
    createdBy: "昼番 鈴木",
  });

  upsertParty(famRes.id, familyGuestId, {
    adultsCount: 2,
    childrenCount: 2,
    relationshipLabel: "家族",
    memberNames: "海香・子ども2名",
  });

  const walkIn = createGuest({
    displayName: "鈴木 太郎",
    contactEmail: null,
    contactPhone: "080-3333-4444",
  });
  createGuest({
    displayName: "鈴木 太郎",
    contactEmail: "other@example.com",
    contactPhone: null,
  });

  return {
    today,
    familyGuestId,
    familyReservationId: famRes.id,
    repeatGuestId,
    walkInGuestId: walkIn.id,
  };
}

function assert(cond: boolean, msg: string) {
  if (!cond) throw new Error(msg);
}