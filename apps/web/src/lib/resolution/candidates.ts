import type { reservations } from "@/db/schema";
import {
  scoreRepeatMatchCandidates,
  type RepeatMatchCandidate,
} from "@/lib/recognition/match-score";
import { matchReasonLabel, type RepeatMatchReason } from "@/lib/recognition/match-reasons";

type Reservation = typeof reservations.$inferSelect;

/** @deprecated use RepeatMatchReason — kept for API compat */
export type CandidateReason =
  | "email_match"
  | "phone_match"
  | "name_exact"
  | "kana_exact"
  | "name_similar";

export type ResolutionCandidate = {
  guestId: string;
  displayName: string;
  contactEmail: string | null;
  contactPhone: string | null;
  completedStayCount: number;
  lastStayCheckOut: string | null;
  score: number;
  reasons: CandidateReason[];
};

const LEGACY_REASONS: Record<string, CandidateReason> = {
  email_match: "email_match",
  phone_match: "phone_match",
  name_exact: "name_exact",
  kana_exact: "kana_exact",
  name_similar: "name_similar",
  name_normalized: "name_exact",
  kana_normalized: "kana_exact",
  party_member: "name_similar",
  past_stay: "name_similar",
};

function toLegacyReasons(reasons: RepeatMatchReason[]): CandidateReason[] {
  const out = new Set<CandidateReason>();
  for (const r of reasons) {
    const mapped = LEGACY_REASONS[r];
    if (mapped) out.add(mapped);
  }
  return [...out];
}

function mapRow(c: RepeatMatchCandidate): ResolutionCandidate {
  return {
    guestId: c.guestId,
    displayName: c.displayName,
    contactEmail: c.contactEmail,
    contactPhone: c.contactPhone,
    completedStayCount: c.completedStayCount,
    lastStayCheckOut: c.lastStayCheckOut,
    score: c.score,
    reasons: toLegacyReasons(c.reasons),
  };
}

export function reasonLabel(reason: CandidateReason | RepeatMatchReason): string {
  if (reason in LEGACY_REASONS || reason === "name_similar") {
    const legacy: Record<CandidateReason, string> = {
      email_match: "メール一致",
      phone_match: "電話一致",
      name_exact: "氏名一致",
      kana_exact: "かな一致",
      name_similar: "氏名類似",
    };
    return legacy[reason as CandidateReason] ?? reason;
  }
  return matchReasonLabel(reason as RepeatMatchReason);
}

export function findCandidates(
  reservation: Reservation,
  limit = 10,
): ResolutionCandidate[] {
  return scoreRepeatMatchCandidates(reservation, limit).map(mapRow);
}

export function findRichCandidates(
  reservation: Reservation,
  limit = 10,
): RepeatMatchCandidate[] {
  return scoreRepeatMatchCandidates(reservation, limit);
}