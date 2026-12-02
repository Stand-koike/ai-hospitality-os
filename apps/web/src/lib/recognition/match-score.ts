import type { reservations } from "@/db/schema";
import { listGuests } from "@/lib/repositories/guests";
import { listPastPartiesForGuest } from "@/lib/repositories/party";
import { listStaysForGuest } from "@/lib/repositories/stays";
import { levenshtein } from "@/lib/resolution/levenshtein";
import {
  namesLikelySame,
  normalizeEmail,
  normalizePersonName,
  normalizePhone,
} from "@/lib/resolution/name-normalize";
import type { RepeatMatchReason } from "./match-reasons";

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
};

const MIN_SCORE_TO_SUGGEST = 40;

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

export function scoreRepeatMatchCandidates(
  reservation: Reservation,
  limit = 5,
): RepeatMatchCandidate[] {
  const resEmail = normalizeEmail(reservation.contactEmail);
  const resPhone = normalizePhone(reservation.contactPhone);
  const resNameNorm = normalizePersonName(reservation.bookerName);
  const resKanaNorm = normalizePersonName(reservation.guestNameKana ?? "");

  const scored: RepeatMatchCandidate[] = [];

  for (const guest of listGuests()) {
    const reasons: RepeatMatchReason[] = [];
    let score = 0;

    const gEmail = normalizeEmail(guest.contactEmail);
    const gPhone = normalizePhone(guest.contactPhone);
    const gNameNorm = normalizePersonName(guest.displayName);
    const gKanaNorm = normalizePersonName(guest.nameKana ?? "");

    if (resEmail && gEmail && resEmail === gEmail) {
      reasons.push("email_match");
      score += 100;
    }
    if (resPhone && gPhone && resPhone === gPhone) {
      reasons.push("phone_match");
      score += 90;
    } else if (resPhone && gPhone && resPhone.slice(-4) === gPhone.slice(-4) && resPhone.length >= 4) {
      reasons.push("phone_match");
      score += 25;
    }

    if (reservation.bookerName.trim() === guest.displayName.trim()) {
      reasons.push("name_exact");
      score += 50;
    }
    if (reservation.guestNameKana && guest.nameKana && reservation.guestNameKana.trim() === guest.nameKana.trim()) {
      reasons.push("kana_exact");
      score += 45;
    }

    if (resNameNorm && gNameNorm && resNameNorm === gNameNorm) {
      if (!reasons.includes("name_exact")) {
        reasons.push("name_normalized");
        score += 45;
      }
    }
    if (resKanaNorm && gKanaNorm && resKanaNorm === gKanaNorm) {
      reasons.push("kana_normalized");
      score += 40;
    }
    if (resKanaNorm && gNameNorm && resKanaNorm === gNameNorm) {
      reasons.push("kana_normalized");
      score += 35;
    }

    if (namesLikelySame(reservation.bookerName, guest.displayName)) {
      if (!reasons.some((r) => r.startsWith("name"))) {
        reasons.push("name_normalized");
        score += 35;
      }
    }

    if (resNameNorm && gNameNorm && resNameNorm !== gNameNorm) {
      const dist = levenshtein(resNameNorm, gNameNorm);
      if (dist > 0 && dist <= 2 && resNameNorm.length >= 2) {
        reasons.push("name_similar");
        score += 20 - dist * 5;
      }
    }

    if (partyNameHit(reservation, guest.id)) {
      reasons.push("party_member");
      score += 30;
    }

    const stays = listStaysForGuest(guest.id);
    const completed = stays.filter((s) => s.status === "completed");
    if (completed.length > 0 && score > 0) {
      reasons.push("past_stay");
      score += 15;
    }

    if (score <= 0) continue;

    const lastCompleted = completed
      .map((s) => s.checkOutDate)
      .sort()
      .at(-1);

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
    });
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit);
}

export function bestRepeatMatchCandidate(
  reservation: Reservation,
): RepeatMatchCandidate | null {
  const top = scoreRepeatMatchCandidates(reservation, 1)[0];
  if (!top || top.score < MIN_SCORE_TO_SUGGEST) return null;
  return top;
}

export { MIN_SCORE_TO_SUGGEST };