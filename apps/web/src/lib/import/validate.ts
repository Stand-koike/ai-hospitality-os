import type { ParsedReservationRow } from "./canonical";
import { parseFlexibleDate } from "./parse-date";

function trimOrNull(value: string | undefined): string | null {
  const t = (value ?? "").trim();
  return t.length > 0 ? t : null;
}

export type RowValidationResult =
  | { ok: true; data: ParsedReservationRow }
  | { ok: false; message: string; fieldErrors?: Record<string, string> };

export const FIELD_LABELS: Record<string, string> = {
  external_reservation_id: "予約 ID",
  guest_name: "宿泊者名",
  check_in: "チェックイン",
  check_out: "チェックアウト",
  email: "メール",
  phone: "電話",
};

export function validateCanonicalFields(
  raw: Record<string, string>,
): RowValidationResult {
  const fieldErrors: Record<string, string> = {};

  const externalReservationId = (raw.external_reservation_id ?? "").trim();
  const bookerName = (raw.guest_name ?? "").trim();
  const checkInRaw = (raw.check_in ?? "").trim();
  const checkOutRaw = (raw.check_out ?? "").trim();
  const contactEmail = trimOrNull(raw.email);
  const contactPhone = trimOrNull(raw.phone);

  if (!externalReservationId) {
    fieldErrors.external_reservation_id = "予約 ID を入力するか、ウォークイン自動発行を使ってください。";
  }
  if (!bookerName) {
    fieldErrors.guest_name = "宿泊者名を入力してください。";
  }

  const checkInDate = parseFlexibleDate(checkInRaw);
  if (!checkInRaw) {
    fieldErrors.check_in = "チェックイン日を入力してください。";
  } else if (!checkInDate) {
    fieldErrors.check_in =
      "日付の形式が正しくありません。例: 2026-12-02 または 12/2";
  }

  const checkOutDate = parseFlexibleDate(checkOutRaw);
  if (!checkOutRaw) {
    fieldErrors.check_out = "チェックアウト日を入力してください。";
  } else if (!checkOutDate) {
    fieldErrors.check_out =
      "日付の形式が正しくありません。例: 2026-12-03 または 12/3";
  }

  if (checkInDate && checkOutDate && checkOutDate <= checkInDate) {
    fieldErrors.check_out =
      "チェックアウトはチェックインより後の日付にしてください。";
  }

  if (!contactEmail && !contactPhone) {
    fieldErrors.contact = "メールか電話のどちらかを入力してください。";
  }

  let guestCount: number | null = null;
  const guestCountRaw = (raw.guest_count ?? "").trim();
  if (guestCountRaw) {
    const n = Number.parseInt(guestCountRaw, 10);
    if (Number.isNaN(n) || n < 1) {
      fieldErrors.guest_count = "人数は正の整数で入力してください。";
    } else {
      guestCount = n;
    }
  }

  if (Object.keys(fieldErrors).length > 0) {
    const firstKey = Object.keys(fieldErrors)[0];
    const message =
      fieldErrors[firstKey] ??
      FIELD_LABELS[firstKey] ??
      "入力内容を確認してください。";
    return { ok: false, message, fieldErrors };
  }

  return {
    ok: true,
    data: {
      externalReservationId,
      bookerName,
      checkInDate: checkInDate!,
      checkOutDate: checkOutDate!,
      contactEmail,
      contactPhone,
      guestNameKana: trimOrNull(raw.guest_name_kana),
      guestCount,
      roomLabel: trimOrNull(raw.room),
      source: trimOrNull(raw.source),
      bookedAt: trimOrNull(raw.booked_at),
      notes: trimOrNull(raw.notes),
    },
  };
}