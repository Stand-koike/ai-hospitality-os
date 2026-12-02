import type { RepeatMatchReason } from "./match-reasons";

const CONTACT_REASONS = new Set<RepeatMatchReason>([
  "email_match",
  "phone_match",
]);

export function repeatMatchBannerHeadline(input: {
  candidateName: string;
  reasons: RepeatMatchReason[];
  factsHeadline: "repeat_return" | "same_name_register";
  proxyStayGuestName?: string | null;
  bookerName: string;
}): string {
  const contactOnly =
    input.reasons.length > 0 &&
    input.reasons.every(
      (r) => CONTACT_REASONS.has(r) || r === "past_stay" || r === "party_member",
    ) &&
    input.reasons.some((r) => CONTACT_REASONS.has(r));

  if (contactOnly) {
    return `前回の記録と連絡先が一致（${input.candidateName}様）`;
  }

  if (input.proxyStayGuestName) {
    return `代理予約です。泊まる方は ${input.proxyStayGuestName}様か確認してください`;
  }

  if (input.factsHeadline === "repeat_return") {
    return `前回いらした　${input.candidateName}様かもしれません`;
  }

  return `登録済みのお名前と一致する可能性があります（${input.candidateName}様）`;
}