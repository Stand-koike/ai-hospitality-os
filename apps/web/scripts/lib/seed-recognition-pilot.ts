/**
 * Tricky recognition cases for Phase A simulation.
 */
import { getFacilityToday } from "../../src/lib/brief/timezone";
import { importCanonicalRows } from "../../src/lib/import/run-import";
import { validateCanonicalFields } from "../../src/lib/import/validate";
import { createGuestMoment } from "../../src/lib/repositories/moments";
import { createGuest } from "../../src/lib/repositories/guests";
import {
  getReservationByExternalId,
  listReservations,
} from "../../src/lib/repositories/reservations";
import { verifyStaffLink } from "./verify-link";
import { refreshCompletedStays } from "../../src/lib/brief/stay-status";
import { syncRepeatMatchSuggestion } from "../../src/lib/repositories/repeat-match";
import { scoreRepeatMatchCandidates } from "../../src/lib/recognition/match-score";
import { createStay } from "../../src/lib/repositories/stays";
import { createHandoffNote } from "../../src/lib/repositories/handoff";
import {
  seedFujiwaraStructuredAllergies,
  seedLegacyAllergyTextDemo,
  seedSameNameCaseStructuredAllergies,
  seedUmikaoStructuredAllergies,
} from "./seed-structured-allergies-pilot";

function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

export type RecognitionPilotSeed = {
  today: string;
  marriedRenameReservationId: string;
  kanaOtaReservationId: string;
  proxyReservationId: string;
  sameNameFalseReservationId: string;
  phoneChangedReservationId: string;
  repeatGuestId: string;
};

export function seedRecognitionPilot(): RecognitionPilotSeed {
  const today = getFacilityToday();

  const marriedGuest = createGuest({
    displayName: "佐藤 花子",
    nameKana: "サトウ ハナコ",
    contactEmail: "hanako.married@example.com",
    contactPhone: "090-2222-3333",
  });
  const pastResExt = `REC-PAST-MARRIED-${Date.now()}`;
  const pastRow = {
    external_reservation_id: pastResExt,
    guest_name: "佐藤 花子",
    check_in: addDays(today, -60),
    check_out: addDays(today, -58),
    email: "hanako.married@example.com",
    phone: "090-2222-3333",
    guest_name_kana: "サトウ ハナコ",
    guest_count: "2",
    room: "101",
    source: "直接",
    booked_at: "",
    notes: "",
  };
  const pastValidated = validateCanonicalFields(pastRow);
  if (!pastValidated.ok) throw new Error(pastValidated.message);
  importCanonicalRows([pastRow], "manual");
  const pastRes = getReservationByExternalId(pastResExt);
  if (!pastRes) throw new Error("past res missing");
  verifyStaffLink(pastRes.id, marriedGuest.id, "seed");
  createStay({
    guestId: marriedGuest.id,
    reservationId: pastRes.id,
    checkInDate: pastRes.checkInDate,
    checkOutDate: pastRes.checkOutDate,
    status: "completed",
  });

  const sameNameA = createGuest({
    displayName: "鈴木 太郎",
    contactEmail: "taro.a@example.com",
    contactPhone: "080-1000-0001",
  });
  void sameNameA;

  const sameNameB = createGuest({
    displayName: "鈴木 太郎",
    contactEmail: "taro.b@example.com",
    contactPhone: "080-2000-0002",
  });
  seedSameNameCaseStructuredAllergies(sameNameB.id);

  const repeatFujiwara = createGuest({
    displayName: "藤原 修",
    nameKana: "フジワラ オサム",
    contactEmail: "fujiwara@example.com",
    contactPhone: "090-1111-2222",
    preferredCallName: "藤原 修",
  });
  createGuestMoment({
    guestId: repeatFujiwara.id,
    categoryId: "avoid_dislikes",
    summary: "蒸し蟹は苦手",
    createdBy: "昼番",
  });
  seedFujiwaraStructuredAllergies(repeatFujiwara.id);
  seedLegacyAllergyTextDemo(repeatFujiwara.id);
  createGuestMoment({
    guestId: repeatFujiwara.id,
    categoryId: "food_drink",
    summary: "焼酎好き・和食朝食",
    createdBy: "昼番",
  });
  createGuestMoment({
    guestId: repeatFujiwara.id,
    categoryId: "room_bedding",
    summary: "展望風呂付き客室を希望",
    createdBy: "フロント",
  });

  const umikao = createGuest({
    displayName: "海香",
    nameKana: "ウミカ",
    contactEmail: "umikao@example.com",
    contactPhone: "080-3000-4000",
    preferredCallName: "海香",
  });
  seedUmikaoStructuredAllergies(umikao.id);

  const takahashiStay = createGuest({
    displayName: "高橋 健一",
    nameKana: "タカハシ ケンイチ",
    contactEmail: "kenichi@example.com",
    contactPhone: "090-4000-5000",
    preferredCallName: "高橋 健一",
  });
  void takahashiStay;
  const fujiPastExt = `REC-PAST-FUJI-${Date.now()}`;
  const fujiPastRow = {
    external_reservation_id: fujiPastExt,
    guest_name: "藤原 修",
    check_in: addDays(today, -120),
    check_out: addDays(today, -118),
    email: "fujiwara@example.com",
    phone: "090-1111-2222",
    guest_name_kana: "フジワラ オサム",
    guest_count: "2",
    room: "305",
    source: "直接",
    booked_at: "",
    notes: "",
  };
  importCanonicalRows([fujiPastRow], "manual");
  const fujiPastRes = getReservationByExternalId(fujiPastExt)!;
  verifyStaffLink(fujiPastRes.id, repeatFujiwara.id, "seed");
  createStay({
    guestId: repeatFujiwara.id,
    reservationId: fujiPastRes.id,
    checkInDate: fujiPastRes.checkInDate,
    checkOutDate: fujiPastRes.checkOutDate,
    status: "completed",
  });

  const cases = [
    {
      key: "married",
      row: {
        external_reservation_id: `REC-MARRIED-${Date.now()}`,
        guest_name: "田中 花子",
        check_in: today,
        check_out: addDays(today, 1),
        email: "hanako.married@example.com",
        phone: "090-9999-8888",
        guest_name_kana: "タナカ ハナコ",
        guest_count: "2",
        room: "202",
        source: "予約",
        booked_at: "",
        notes: "旧姓で登録されていた可能性",
      },
    },
    {
      key: "kana_ota",
      row: {
        external_reservation_id: `REC-KANA-${Date.now() + 1}`,
        guest_name: "フジワラ オサム",
        check_in: today,
        check_out: addDays(today, 2),
        email: "fujiwara@example.com",
        phone: "",
        guest_name_kana: "フジワラ オサム",
        guest_count: "2",
        room: "305",
        source: "楽天",
        booked_at: "",
        notes: "OTA カナのみ",
      },
    },
    {
      key: "umikao_arrival",
      row: {
        external_reservation_id: `REC-UMIKAO-${Date.now() + 10}`,
        guest_name: "海香",
        check_in: today,
        check_out: addDays(today, 2),
        email: "umikao@example.com",
        phone: "080-3000-4000",
        guest_name_kana: "ウミカ",
        guest_count: "2",
        room: "108",
        source: "直接",
        booked_at: "",
        notes: "甲殻類アレルギー申告",
      },
    },
    {
      key: "proxy",
      row: {
        external_reservation_id: `REC-PROXY-${Date.now() + 2}`,
        guest_name: "高橋 清子",
        check_in: addDays(today, 1),
        check_out: addDays(today, 3),
        email: "kenichi@example.com",
        phone: "090-4000-5000",
        guest_name_kana: "タカハシ キヨコ",
        guest_count: "2",
        room: "203",
        source: "代理",
        booked_at: "",
        notes: "母・高橋清子様が代理予約（宿泊は高橋健一様）",
      },
    },
    {
      key: "same_name",
      row: {
        external_reservation_id: `REC-SAMENAME-${Date.now() + 3}`,
        guest_name: "鈴木 太郎",
        check_in: today,
        check_out: addDays(today, 1),
        email: "taro.a@example.com",
        phone: "080-1000-0001",
        guest_name_kana: "",
        guest_count: "1",
        room: "106",
        source: "直接",
        booked_at: "",
        notes: "",
      },
    },
    {
      key: "phone",
      row: {
        external_reservation_id: `REC-PHONE-${Date.now() + 4}`,
        guest_name: "佐藤 花子",
        check_in: addDays(today, 1),
        check_out: addDays(today, 2),
        email: "hanako.married@example.com",
        phone: "090-0000-0000",
        guest_name_kana: "サトウ ハナコ",
        guest_count: "2",
        room: "204",
        source: "公式",
        booked_at: "",
        notes: "電話番号変更",
      },
    },
  ];

  const ids: Record<string, string> = {};
  for (const c of cases) {
    const v = validateCanonicalFields(c.row);
    if (!v.ok) throw new Error(v.message);
    importCanonicalRows([c.row], "manual");
    const res = getReservationByExternalId(c.row.external_reservation_id)!;
    syncRepeatMatchSuggestion(res.id);
    ids[c.key] = res.id;
  }

  refreshCompletedStays(today);

  const umikaoRes = getReservationByExternalId(
    cases.find((c) => c.key === "umikao_arrival")!.row.external_reservation_id,
  );
  if (umikaoRes) {
    verifyStaffLink(umikaoRes.id, umikao.id, "seed");
    createGuestMoment({
      guestId: umikao.id,
      categoryId: "avoid_dislikes",
      summary: "甲殻類アレルギー（代表者）",
      createdBy: "キッチン",
      subjectWho: "代表者",
    });
    createHandoffNote({
      guestId: umikao.id,
      reservationId: umikaoRes.id,
      body: "甲殻類アレルギー — 厨房・フロントへ必ず伝える",
      priority: "action_required",
      createdBy: "キッチン",
    });
    createHandoffNote({
      guestId: umikao.id,
      reservationId: umikaoRes.id,
      body: "到着時にアレルギー申告の再確認をお願いします",
      priority: "info",
      createdBy: "フロント",
    });
  }

  return {
    today,
    marriedRenameReservationId: ids.married,
    kanaOtaReservationId: ids.kana_ota,
    proxyReservationId: ids.proxy,
    sameNameFalseReservationId: ids.same_name,
    phoneChangedReservationId: ids.phone,
    repeatGuestId: repeatFujiwara.id,
  };
}

export function scoreCase(reservationId: string) {
  const res = listReservations().find((r) => r.id === reservationId);
  if (!res) throw new Error("res not found");
  return scoreRepeatMatchCandidates(res, 3);
}