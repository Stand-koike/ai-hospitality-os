import { getCategoryDef } from "@/lib/moments/categories";
import { listGuests } from "@/lib/repositories/guests";
import { listMomentsForGuest } from "@/lib/repositories/moments";
import { getPartyByReservationId } from "@/lib/repositories/party";
import { listReservations } from "@/lib/repositories/reservations";
import { getStayByReservationId, listStaysForGuest } from "@/lib/repositories/stays";
import { listTimelineForGuest } from "@/lib/repositories/timeline";

export type GuestSearchHit = {
  /** なぜその人が出たか（例: 「好きなもの」） */
  label: string;
  /** 当たった記録そのもの（例: 「卵料理が好き」） */
  text: string;
};

export type GuestSearchResult = {
  id: string;
  displayName: string;
  contactEmail: string | null;
  contactPhone: string | null;
  linkedReservationCount: number;
  completedStayCount: number;
  hits: GuestSearchHit[];
};

type SearchField = {
  label: string;
  /** 検索対象の文字列 */
  value: string;
  /** 結果に添える表示（value と同じでよい） */
  display: string;
  /** 電話・メールなど数字だけでも当てる対象か */
  isPhone?: boolean;
};

function normalize(text: string): string {
  return text.normalize("NFKC").toLowerCase();
}

function digits(text: string): string {
  return text.replace(/\D/g, "");
}

function excerpt(text: string, max = 60): string {
  const t = text.replace(/\s+/g, " ").trim();
  return t.length > max ? `${t.slice(0, max)}…` : t;
}

function buildFields(guestId: string): SearchField[] {
  const fields: SearchField[] = [];
  const push = (
    label: string,
    value: string | null | undefined,
    opts?: { isPhone?: boolean },
  ) => {
    const v = value?.trim();
    if (!v) return;
    fields.push({
      label,
      value: v,
      display: excerpt(v),
      isPhone: opts?.isPhone,
    });
  };

  const reservations = listReservations().filter(
    (r) => r.guestId === guestId && r.guestResolutionStatus === "linked",
  );
  for (const r of reservations) {
    push("予約名", r.bookerName);
    push("電話", r.contactPhone, { isPhone: true });
    push("メール", r.contactEmail);
    push("滞在", `${r.checkInDate} – ${r.checkOutDate}`);
    push("部屋", r.roomLabel);
    push("予約メモ", r.notes);
    const stay = getStayByReservationId(r.id);
    if (stay?.purpose?.trim()) push("目的", stay.purpose);
    const party = getPartyByReservationId(r.id);
    if (party) {
      push("同行", party.memberNames);
      push("同行", party.relationshipLabel);
    }
  }

  for (const m of listMomentsForGuest(guestId)) {
    if (m.unlinkReview === 1) continue;
    const label = getCategoryDef(m.categoryId)?.label ?? m.categoryId;
    push(label, m.summary);
    if (m.detail?.trim()) push(label, m.detail);
  }

  for (const note of listTimelineForGuest(guestId)) {
    if (note.unlinkReview === 1) continue;
    push("メモ", note.body);
  }

  return fields;
}

function fieldMatches(field: SearchField, token: string): boolean {
  if (normalize(field.value).includes(token)) return true;
  if (field.isPhone) {
    const tokenDigits = digits(token);
    if (tokenDigits.length >= 3 && digits(field.value).includes(tokenDigits)) {
      return true;
    }
  }
  return false;
}

/**
 * 「あのお客さん誰だっけ？」のための検索。
 * すでに記録されている言葉との文字列一致だけで探す。
 * 言葉が違っても近い記録を拾う仕組み（類似・AI）は入れない。
 */
export function searchGuests(query: string): GuestSearchResult[] {
  const guests = listGuests();
  const reservations = listReservations();
  const tokens = normalize(query).split(/\s+/).filter(Boolean);

  return guests
    .map((g): GuestSearchResult | null => {
      const base: GuestSearchResult = {
        id: g.id,
        displayName: g.preferredCallName?.trim() || g.displayName,
        contactEmail: g.contactEmail,
        contactPhone: g.contactPhone,
        linkedReservationCount: reservations.filter(
          (r) => r.guestId === g.id && r.guestResolutionStatus === "linked",
        ).length,
        completedStayCount: listStaysForGuest(g.id).filter(
          (s) => s.status === "completed",
        ).length,
        hits: [],
      };
      if (tokens.length === 0) return base;

      const identityFields: SearchField[] = [];
      const pushIdentity = (
        label: string,
        value: string | null | undefined,
        opts?: { isPhone?: boolean },
      ) => {
        const v = value?.trim();
        if (v) {
          identityFields.push({
            label,
            value: v,
            display: excerpt(v),
            isPhone: opts?.isPhone,
          });
        }
      };
      pushIdentity("名前", g.displayName);
      pushIdentity("名前", g.preferredCallName);
      pushIdentity("名前", g.nameKana);
      pushIdentity("名前", g.nameAliases);
      pushIdentity("電話", g.contactPhone, { isPhone: true });
      pushIdentity("メール", g.contactEmail);

      const fields = [...identityFields, ...buildFields(g.id)];
      const hits: GuestSearchHit[] = [];
      const seenHit = new Set<string>();

      for (const token of tokens) {
        const matched = fields.find((f) => fieldMatches(f, token));
        if (!matched) return null;
        const key = `${matched.label}:${matched.display}`;
        if (!seenHit.has(key)) {
          seenHit.add(key);
          hits.push({ label: matched.label, text: matched.display });
        }
      }

      return { ...base, hits: hits.slice(0, 6) };
    })
    .filter((r): r is GuestSearchResult => r !== null)
    .sort((a, b) => a.displayName.localeCompare(b.displayName, "ja"));
}
