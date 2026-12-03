export type RepeatMatchReason =
  | "email_match"
  | "phone_match"
  | "name_exact"
  | "kana_exact"
  | "name_normalized"
  | "kana_normalized"
  | "party_member"
  | "past_stay"
  | "name_similar";

export const REPEAT_MATCH_REASON_LABELS: Record<RepeatMatchReason, string> = {
  email_match: "メール一致",
  phone_match: "電話一致",
  name_exact: "氏名一致",
  kana_exact: "かな一致",
  name_normalized: "氏名（正規化）一致",
  kana_normalized: "かな（正規化）一致",
  party_member: "同行者名が一致",
  past_stay: "過去の滞在あり",
  name_similar: "氏名が近い",
};

export function matchReasonLabel(reason: RepeatMatchReason): string {
  return REPEAT_MATCH_REASON_LABELS[reason];
}