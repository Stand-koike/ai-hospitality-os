import { listDecisionLogForReservation } from "@/lib/repositories/decision-log";
import { parseStaffAdminNames } from "@/lib/auth/staff-admin";
import { ResolutionError } from "./errors";

function linkerForReservation(reservationId: string): string | null {
  const row = listDecisionLogForReservation(reservationId).find(
    (r) => r.action === "confirmed_same" || r.action === "created_new",
  );
  return row?.decidedBy ?? null;
}

function isAdmin(actor: string): boolean {
  const actorN = actor.trim().normalize("NFKC");
  return parseStaffAdminNames().some((n) => n.normalize("NFKC") === actorN);
}

function isUnnamedLinker(name: string | null): boolean {
  if (!name?.trim()) return true;
  const n = name.trim();
  return n === "スタッフ" || n === "（未入力）";
}

export function assertCanUnlinkReservation(
  reservationId: string,
  sessionStaff: string,
) {
  const actor = sessionStaff.trim();
  if (!actor || actor === "スタッフ") {
    throw new ResolutionError(
      "ログイン時に表示名を入力してから解除してください。",
      "invalid",
    );
  }
  const linker = linkerForReservation(reservationId);
  if (isUnnamedLinker(linker)) {
    return;
  }
  if (linker && linker !== actor && !isAdmin(actor)) {
    throw new ResolutionError(
      `${linker} さんが紐付けを確定済みです。解除するには本人または管理者のみ可能です。`,
      "forbidden",
    );
  }
}

export function linkerLabelForReservation(reservationId: string): string | null {
  return linkerForReservation(reservationId);
}