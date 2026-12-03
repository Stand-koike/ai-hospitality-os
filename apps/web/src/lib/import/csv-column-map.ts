import { CANONICAL_HEADERS, type CanonicalHeader } from "./canonical";

export type CsvColumnProfile = "standard" | "neppan";

/** ねっぱん系エクスポートでよく見る列名の候補（先頭一致） */
/** ねっぱん日次 CSV で最低限必要な列 */
export const REQUIRED_CANONICAL: CanonicalHeader[] = [
  "external_reservation_id",
  "guest_name",
  "check_in",
  "check_out",
];

export const NEPPAN_HEADER_ALIASES: Record<CanonicalHeader, string[]> = {
  external_reservation_id: ["予約番号", "予約No", "予約NO", "予約ＩＤ", "予約ID", "booking_id"],
  guest_name: ["宿泊者名", "宿泊者", "ゲスト名", "代表者名", "お客様名", "氏名"],
  check_in: ["チェックイン", "チェックイン日", "宿泊日", "到着日", "CI日", "check_in"],
  check_out: ["チェックアウト", "チェックアウト日", "出発日", "CO日", "check_out"],
  email: ["メール", "メールアドレス", "E-mail", "email", "連絡先メール"],
  phone: ["電話", "電話番号", "TEL", "phone", "連絡先電話"],
  guest_name_kana: ["フリガナ", "カナ", "よみがな", "guest_name_kana"],
  guest_count: ["人数", "宿泊人数", "guest_count"],
  room: ["部屋", "部屋名", "部屋番号", "room", "室名"],
  source: ["経路", "予約経路", "媒体", "source", "予約サイト"],
  booked_at: ["予約日", "受付日", "booking_date", "booked_at"],
  notes: ["備考", "メモ", "特記事項", "notes", "要望"],
};

function normalizeHeader(h: string): string {
  return h.trim().replace(/\s+/g, "");
}

function pickSourceHeader(
  canonical: CanonicalHeader,
  headers: string[],
  overrides: Partial<Record<CanonicalHeader, string>>,
): string | null {
  const override = overrides[canonical]?.trim();
  if (override && headers.includes(override)) return override;
  const aliases = NEPPAN_HEADER_ALIASES[canonical];
  const normHeaders = new Map(headers.map((h) => [normalizeHeader(h), h]));
  for (const alias of aliases) {
    const hit = normHeaders.get(normalizeHeader(alias));
    if (hit) return hit;
  }
  if (headers.includes(canonical)) return canonical;
  return null;
}

export function resolveCsvColumnMap(
  headers: string[],
  profile: CsvColumnProfile,
  overrides: Partial<Record<CanonicalHeader, string>> = {},
): { map: Record<CanonicalHeader, string> | null; missing: CanonicalHeader[] } {
  if (profile === "standard") {
    const missing = CANONICAL_HEADERS.filter((c) => !headers.includes(c));
    if (missing.length > 0) return { map: null, missing };
    const map = {} as Record<CanonicalHeader, string>;
    for (const c of CANONICAL_HEADERS) {
      map[c] = c;
    }
    return { map, missing: [] };
  }

  const map = {} as Record<CanonicalHeader, string>;
  const missing: CanonicalHeader[] = [];
  for (const c of CANONICAL_HEADERS) {
    const src = pickSourceHeader(c, headers, overrides);
    if (!src) {
      if (REQUIRED_CANONICAL.includes(c)) missing.push(c);
      continue;
    }
    map[c] = src;
  }
  return { map: missing.length ? null : map, missing };
}

export function rowsToCanonical(
  rows: Record<string, string>[],
  map: Record<CanonicalHeader, string>,
): Record<CanonicalHeader, string>[] {
  return rows.map((row) => {
    const out = {} as Record<CanonicalHeader, string>;
    for (const c of CANONICAL_HEADERS) {
      const src = map[c];
      out[c] = src ? (row[src] ?? "") : "";
    }
    return out;
  });
}

export function loadImportCsvProfileFromEnv():
  | { profile: CsvColumnProfile; overrides: Partial<Record<CanonicalHeader, string>> }
  | { error: string } {
  const rawProfile = (process.env.IMPORT_CSV_PROFILE ?? "standard").trim().toLowerCase();
  const profile: CsvColumnProfile =
    rawProfile === "neppan" ? "neppan" : "standard";
  const overrides: Partial<Record<CanonicalHeader, string>> = {};
  const json = process.env.IMPORT_CSV_MAP_JSON?.trim();
  if (json) {
    try {
      const parsed = JSON.parse(json) as Record<string, string>;
      for (const [k, v] of Object.entries(parsed)) {
        if (k in NEPPAN_HEADER_ALIASES && typeof v === "string" && v.trim()) {
          overrides[k as CanonicalHeader] = v.trim();
        }
      }
    } catch {
      return { error: "IMPORT_CSV_MAP_JSON の JSON が読めません" };
    }
  }
  return { profile, overrides };
}