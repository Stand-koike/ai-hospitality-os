import type { reservations } from "@/db/schema";
import { listGuests } from "@/lib/repositories/guests";
import { listPastPartiesForGuest } from "@/lib/repositories/party";
import { listStaysForGuest } from "@/lib/repositories/stays";
import {
  namesLikelySame,
  namesMatchNormalized,
  normalizeEmail,
  normalizePersonName,
  normalizePhone,
} from "@/lib/resolution/name-normalize";
import {
  isPlaceholderEmail,
  isPlaceholderPhone,
} from "@/lib/resolution/contact-placeholders";
import { isSubstantivePersonName } from "@/lib/resolution/person-name";
import type { RepeatMatchReason } from "./match-reasons";
import { duplicatePeerGuests } from "@/lib/resolution/duplicate-guest-hints";
import {
  assessMatchRisk,
  type MatchRiskKind,
} from "./match-risk";

type Reservation = typeof reservations.$inferSelect;

export type RepeatMatchCandidate = {
  guestId: string;
  displayName: string;
  nameKana: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  completedStayCount: number;
  lastStayCheckOut: string | null;
  score: number;
  reasons: RepeatMatchReason[];
  hasPastStays: boolean;
  requireDeliberateConfirm: boolean;
  riskKind: MatchRiskKind;
  riskLine: string | null;
};

const MIN_SCORE_TO_SUGGEST = 50;
const MIN_SCORE_CAUTION = 40;

function partyNameHit(reservation: Reservation, guestId: string): boolean {
  const resNames = [
    reservation.bookerName,
    reservation.guestNameKana ?? "",
  ].filter(Boolean);
  const parties = listPastPartiesForGuest(guestId);
  for (const p of parties) {
    const members = p.memberNames ?? "";
    for (const resName of resNames) {
      if (namesLikelySame(resName, members)) return true;
      for (const token of members.split(/[・、,\s]+/)) {
        if (token.length >= 2 && namesLikelySame(resName, token)) return true;
      }
    }
  }
  return false;
}

function addStrongReason(
  reasons: RepeatMatchReason[],
  reason: RepeatMatchReason,
  score: number,
  delta: number,
) {
  if (!reasons.includes(reason)) reasons.push(reason);
  return score + delta;
}

export function scoreRepeatMatchCandidates(
  reservation: Reservation,
  limit = 5,
): RepeatMatchCandidate[] {
  if (
    isPlaceholderEmail(reservation.contactEmail) &&
    isPlaceholderPhone(reservation.contactPhone)
  ) {
    return [];
  }
  const resEmail = normalizeEmail(reservation.contactEmail);
  const resPhone = normalizePhone(reservation.contactPhone);

  const scored: RepeatMatchCandidate[] = [];

  for (const guest of listGuests()) {
    const reasons: RepeatMatchReason[] = [];
    let score = 0;

    const gEmail = normalizeEmail(guest.contactEmail);
    const gPhone = normalizePhone(guest.contactPhone);

    if (
      resEmail &&
      gEmail &&
      resEmail === gEmail &&
      !isPlaceholderEmail(reservation.contactEmail) &&
      !isPlaceholderEmail(guest.contactEmail)
    ) {
      score = addStrongReason(reasons, "email_match", score, 100);
    }
    if (
      resPhone &&
      gPhone &&
      resPhone === gPhone &&
      !isPlaceholderPhone(reservation.contactPhone) &&
      !isPlaceholderPhone(guest.contactPhone)
    ) {
      score = addStrongReason(reasons, "phone_match", score, 90);
    }

    if (
      isSubstantivePersonName(reservation.bookerName) &&
      isSubstantivePersonName(guest.displayName) &&
      reservation.bookerName.trim() === guest.displayName.trim()
    ) {
      score = addStrongReason(reasons, "name_exact", score, 50);
    }

    if (
      reservation.guestNameKana &&
      guest.nameKana &&
      reservation.guestNameKana.trim() === guest.nameKana.trim()
    ) {
      score = addStrongReason(reasons, "kana_exact", score, 45);
    }

    if (
      isSubstantivePersonName(reservation.bookerName) &&
      isSubstantivePersonName(guest.displayName) &&
      namesMatchNormalized(reservation.bookerName, guest.displayName)
    ) {
      if (!reasons.includes("name_exact")) {
        score = addStrongReason(reasons, "name_normalized", score, 45);
      }
    }

    const resKana = normalizePersonName(reservation.guestNameKana ?? "");
    const gKana = normalizePersonName(guest.nameKana ?? "");
    const gName = normalizePersonName(guest.displayName);
    if (resKana && gKana && resKana === gKana) {
      score = addStrongReason(reasons, "kana_normalized", score, 40);
    }
    if (resKana && gName && resKana === gName) {
      score = addStrongReason(reasons, "kana_normalized", score, 35);
    }

    if (partyNameHit(reservation, guest.id)) {
      score = addStrongReason(reasons, "party_member", score, 55);
    }

    const stays = listStaysForGuest(guest.id);
    const completed = stays.filter((s) => s.status === "completed");
    const hasPastStays = completed.length > 0;

    const hasStrongIdentity = reasons.some((r) =>
      [
        "email_match",
        "phone_match",
        "name_exact",
        "name_normalized",
        "kana_exact",
        "kana_normalized",
        "party_member",
      ].includes(r),
    );

    if (!hasStrongIdentity || score < MIN_SCORE_CAUTION) continue;

    if (hasPastStays) {
      reasons.push("past_stay");
    }

    const lastCompleted = completed
      .map((s) => s.checkOutDate)
      .sort()
      .at(-1);

    const risk = assessMatchRisk(reservation, guest, reasons);
    const hasEmail = reasons.includes("email_match");
    const hasKana = reasons.some((r) =>
      ["kana_exact", "kana_normalized"].includes(r),
    );
    const { dupes } = duplicatePeerGuests(guest.id);
    const sameNameDupe =
      dupes.some(
        (d) =>
          normalizePersonName(d.displayName) ===
          normalizePersonName(guest.displayName),
      ) && dupes.length > 0;

    const requireDeliberateConfirm =
      sameNameDupe ||
      !(
        hasEmail &&
        hasKana &&
        score >= MIN_SCORE_TO_SUGGEST
      ) ||
      risk.requireDeliberateConfirm;

    scored.push({
      guestId: guest.id,
      displayName: guest.displayName,
      nameKana: guest.nameKana,
      contactEmail: guest.contactEmail,
      contactPhone: guest.contactPhone,
      completedStayCount: completed.length,
      lastStayCheckOut: lastCompleted ?? null,
      score,
      reasons,
      hasPastStays,
      requireDeliberateConfirm,
      riskKind: risk.kind,
      riskLine: risk.line,
    });
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit);
}

export function bestRepeatMatchCandidate(
  reservation: Reservation,
): RepeatMatchCandidate | null {
  const top = scoreRepeatMatchCandidates(reservation, 1)[0];
  if (!top || top.score < MIN_SCORE_CAUTION) return null;
  return top;
}

export { MIN_SCORE_TO_SUGGEST };