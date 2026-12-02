import { eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { reservations, stays } from "@/db/schema";
import { appendRepeatMatchDecisionLog } from "@/lib/repositories/decision-log";
import { createGuest, getGuestById, updateGuest } from "@/lib/repositories/guests";
import { syncPrepChecklistRows } from "@/lib/repositories/prep-checklist";
import { recordRepeatMatchDecision } from "@/lib/repositories/repeat-match";
import { getReservationById } from "@/lib/repositories/reservations";
import { createStay, getStayByReservationId } from "@/lib/repositories/stays";
import { namesLikelySame, namesMatchNormalized } from "@/lib/resolution/name-normalize";
import {
  assertCanCreateNewGuest,
  assertCanLinkExistingGuest,
  assertCanMarkDifferent,
} from "./resolve-guards";
import {
  captureGuestState,
  reservationIdentityFromRow,
  serializeLinkSnapshot,
} from "./link-snapshot";

import { ResolutionError } from "./errors";
export { ResolutionError } from "./errors";

function ensureStayForReservation(
  reservationId: string,
  guestId: string,
  checkIn: string,
  checkOut: string,
) {
  const existing = getStayByReservationId(reservationId);
  if (existing) {
    if (existing.guestId !== guestId) {
      const db = getDb();
      db.update(stays)
        .set({ guestId, updatedAt: new Date().toISOString() })
        .where(eq(stays.id, existing.id))
        .run();
    }
    return existing;
  }
  return createStay({
    guestId,
    reservationId,
    checkInDate: checkIn,
    checkOutDate: checkOut,
    status: "planned",
  });
}

function parseAliases(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const v = JSON.parse(raw) as unknown;
    return Array.isArray(v) ? v.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}

function applyGuestCallNameOnLink(
  guestId: string,
  bookerName: string,
  guestDisplayName: string,
  isProxy: boolean,
) {
  const guest = getGuestById(guestId);
  if (!guest) return;
  if (guest.nameKana && namesMatchNormalized(bookerName, guest.nameKana)) {
    updateGuest(guestId, { preferredCallName: guestDisplayName.trim() });
    return;
  }
  const aliases = parseAliases(guest.nameAliases);
  if (isProxy) {
    if (!aliases.includes(bookerName.trim())) {
      aliases.push(bookerName.trim());
    }
    updateGuest(guestId, {
      preferredCallName: guestDisplayName.trim(),
      nameAliases: JSON.stringify(aliases),
    });
    return;
  }
  if (
    namesLikelySame(bookerName, guestDisplayName) ||
    namesMatchNormalized(bookerName, guestDisplayName)
  ) {
    updateGuest(guestId, { preferredCallName: guestDisplayName.trim() });
    return;
  }
  if (!aliases.includes(guestDisplayName.trim())) {
    aliases.push(guestDisplayName.trim());
  }
  updateGuest(guestId, {
    preferredCallName: bookerName.trim(),
    nameAliases: JSON.stringify(aliases),
  });
}

function persistKanaFromReservation(
  guestId: string,
  kana: string | null,
): { backfilled: boolean; value: string | null } {
  if (!kana?.trim()) return { backfilled: false, value: null };
  const guest = getGuestById(guestId);
  if (guest && !guest.nameKana?.trim()) {
    updateGuest(guestId, { nameKana: kana.trim() });
    return { backfilled: true, value: kana.trim() };
  }
  return { backfilled: false, value: guest?.nameKana ?? null };
}

function markReservationLinked(reservationId: string, guestId: string) {
  const reservation = getReservationById(reservationId);
  const guest = getGuestById(guestId);
  if (!reservation || !guest) return;
  const snapshot = serializeLinkSnapshot({
    reservation: reservationIdentityFromRow(reservation),
    guest: captureGuestState(guest),
  });
  const db = getDb();
  db.update(reservations)
    .set({
      guestId,
      guestResolutionStatus: "linked",
      identitySnapshotAtLink: snapshot,
    })
    .where(eq(reservations.id, reservationId))
    .run();
}

export function resolveToExistingGuest(
  reservationId: string,
  guestId: string,
  options?: {
    decidedBy?: string;
    recognition?: "confirmed_same" | "confirmed_different";
    confirmedRisk?: boolean;
  },
) {
  const reservation = getReservationById(reservationId);
  if (!reservation) {
    throw new ResolutionError("予約が見つかりません", "not_found");
  }

  assertCanLinkExistingGuest(reservation, guestId, options?.confirmedRisk);

  const guest = getGuestById(guestId);
  if (!guest) {
    throw new ResolutionError("Guest が見つかりません", "not_found");
  }

  const isProxy = /代理|母|父|ご家族|秘書/.test(reservation.notes ?? "");

  markReservationLinked(reservationId, guestId);
  const kana = persistKanaFromReservation(guestId, reservation.guestNameKana);
  applyGuestCallNameOnLink(
    guestId,
    reservation.bookerName,
    guest.displayName,
    isProxy,
  );

  if (options?.decidedBy && options.recognition) {
    recordRepeatMatchDecision({
      reservationId,
      status: options.recognition,
      decidedBy: options.decidedBy,
      candidateGuestId: guestId,
    });
    appendRepeatMatchDecisionLog({
      reservationId,
      candidateGuestId: guestId,
      action: options.recognition,
      decidedBy: options.decidedBy,
      detail: { kanaBackfill: kana, confirmedRisk: options.confirmedRisk },
    });
  }

  const stay = ensureStayForReservation(
    reservationId,
    guestId,
    reservation.checkInDate,
    reservation.checkOutDate,
  );
  syncPrepChecklistRows(guestId, reservationId);

  return { guestId, stayId: stay.id };
}

export function resolveWithNewGuest(
  reservationId: string,
  options?: { decidedBy?: string },
) {
  const reservation = getReservationById(reservationId);
  if (!reservation) {
    throw new ResolutionError("予約が見つかりません", "not_found");
  }
  assertCanCreateNewGuest(reservation);

  const guest = createGuest({
    displayName: reservation.bookerName,
    nameKana: reservation.guestNameKana,
    preferredCallName: reservation.bookerName,
    contactEmail: reservation.contactEmail,
    contactPhone: reservation.contactPhone,
  });

  if (options?.decidedBy) {
    recordRepeatMatchDecision({
      reservationId,
      status: "confirmed_different",
      decidedBy: options.decidedBy,
    });
    appendRepeatMatchDecisionLog({
      reservationId,
      action: "confirmed_different",
      decidedBy: options.decidedBy,
    });
  }

  markReservationLinked(reservationId, guest.id);
  const stay = ensureStayForReservation(
    reservationId,
    guest.id,
    reservation.checkInDate,
    reservation.checkOutDate,
  );

  return { guestId: guest.id, stayId: stay.id };
}

export function markDifferentOnly(reservationId: string) {
  const reservation = getReservationById(reservationId);
  if (!reservation) {
    throw new ResolutionError("予約が見つかりません", "not_found");
  }
  assertCanMarkDifferent(reservation);
}

export function deferRecognition(
  reservationId: string,
  decidedBy: string,
) {
  const reservation = getReservationById(reservationId);
  if (!reservation) {
    throw new ResolutionError("予約が見つかりません", "not_found");
  }
  appendRepeatMatchDecisionLog({
    reservationId,
    action: "deferred",
    decidedBy,
    detail: { label: "あとで（先輩に確認）" },
  });
}