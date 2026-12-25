import { and, eq, isNull } from "drizzle-orm";
import { guestAvoidAudit, guestFoodAvoidances } from "@/db/schema";
import { getDb, withTransaction } from "@/db/client";
import { newId } from "@/lib/ids";
import { nowIso } from "@/lib/time";
import { isStaffAdmin } from "@/lib/auth/staff-admin";
import {
  avoidItemLabel,
  isValidAvoidItemCode,
  type AvoidItemCode,
} from "@/lib/avoid/catalog";
import {
  isClearNegationAvoidText,
  validateAvoidOtherText,
  validateAvoidSubjectWho,
} from "@/lib/avoid/validate-input";
import { DETACHED_GUEST_ID } from "@/lib/guests/detached-guest";

export type GuestAvoidanceRow = typeof guestFoodAvoidances.$inferSelect;

function audit(
  guestId: string,
  action: string,
  actor: string,
  avoidanceId?: string | null,
  detail?: Record<string, unknown>,
) {
  getDb()
    .insert(guestAvoidAudit)
    .values({
      id: newId(),
      guestId,
      avoidanceId: avoidanceId ?? null,
      action,
      actor,
      at: nowIso(),
      detailJson: detail ? JSON.stringify(detail) : null,
    })
    .run();
}

function dupKey(
  itemCode: string | null,
  otherText: string | null,
  subjectWho: string | null,
): string {
  const who = subjectWho?.trim() || "本人";
  const code = itemCode ?? "other";
  const other = code === "other" ? (otherText?.trim().toLowerCase() ?? "") : "";
  return `${code}\0${who}\0${other}`;
}

export function listGuestAvoidances(
  guestId: string,
  opts?: { includeDeleted?: boolean },
): GuestAvoidanceRow[] {
  const rows = getDb()
    .select()
    .from(guestFoodAvoidances)
    .where(eq(guestFoodAvoidances.guestId, guestId))
    .all();
  return rows.filter((r) => opts?.includeDeleted || !r.deletedAt);
}

export type AddAvoidanceInput = {
  guestId: string;
  itemCode?: AvoidItemCode | null;
  otherText?: string | null;
  subjectWho?: string | null;
  allergyConfirmed?: boolean;
  relatedReservationId?: string | null;
  recordedBy: string;
};

/** 明確な否定文（「アレルギーなし」等）として登録された行かどうか */
export function isNegationAvoidance(row: GuestAvoidanceRow): boolean {
  return (
    (row.itemCode ?? "other") === "other" &&
    isClearNegationAvoidText(row.otherText)
  );
}

/** 安全表示（赤枠・一覧・ブリーフ）に出す行。否定文の行は出さない */
export function listDisplayAvoidances(guestId: string): GuestAvoidanceRow[] {
  return listGuestAvoidances(guestId).filter((r) => !isNegationAvoidance(r));
}

export function addGuestAvoidance(input: AddAvoidanceInput): GuestAvoidanceRow {
  let code = input.itemCode ?? null;
  const other = input.otherText?.trim() || null;
  if (!code && other) code = "other";
  if (code === "other") {
    const v = validateAvoidOtherText(other);
    if (!v.ok) throw new Error(v.message);
  }
  const whoCheck = validateAvoidSubjectWho(input.subjectWho);
  if (!whoCheck.ok) throw new Error(whoCheck.message);
  if (code === "other" && !other) throw new Error("invalid_avoid_item");
  if (code && code !== "other" && !isValidAvoidItemCode(code)) {
    throw new Error("invalid_avoid_item");
  }
  if (!code && !other) throw new Error("invalid_avoid_item");

  const who = input.subjectWho?.trim() || "本人";
  const key = dupKey(code, other, who);
  const existing = listGuestAvoidances(input.guestId).find(
    (r) => dupKey(r.itemCode, r.otherText, r.subjectWho) === key,
  );
  if (existing) throw new Error("duplicate_avoidance");

  const id = newId();
  const at = nowIso();
  const row: GuestAvoidanceRow = {
    id,
    guestId: input.guestId,
    itemCode: code,
    otherText: code === "other" ? other : null,
    subjectWho: who,
    allergyConfirmed: input.allergyConfirmed ? 1 : 0,
    relatedReservationId: input.relatedReservationId ?? null,
    recordedBy: input.recordedBy,
    recordedAt: at,
    deletedAt: null,
  };
  withTransaction(() => {
    getDb().insert(guestFoodAvoidances).values(row).run();
    audit(input.guestId, "add", input.recordedBy, id, {
      itemCode: code,
      otherText: other,
      subjectWho: who,
      allergyConfirmed: row.allergyConfirmed,
    });
  });
  return row;
}

export function promoteGuestAvoidanceConfirmed(
  avoidanceId: string,
  actor: string,
  opts?: { guestId?: string },
): GuestAvoidanceRow {
  const db = getDb();
  const row = db
    .select()
    .from(guestFoodAvoidances)
    .where(eq(guestFoodAvoidances.id, avoidanceId))
    .get();
  if (!row || row.deletedAt) throw new Error("not_found");
  if (opts?.guestId && row.guestId !== opts.guestId) throw new Error("guest_mismatch");
  if (row.allergyConfirmed === 1) return row;
  withTransaction(() => {
    db.update(guestFoodAvoidances)
      .set({ allergyConfirmed: 1 })
      .where(eq(guestFoodAvoidances.id, avoidanceId))
      .run();
    audit(row.guestId, "promote_confirmed", actor, avoidanceId);
  });
  return { ...row, allergyConfirmed: 1 };
}

export function unconfirmGuestAvoidanceConfirmed(
  avoidanceId: string,
  actor: string,
  opts?: { guestId?: string },
): GuestAvoidanceRow {
  const db = getDb();
  const row = db
    .select()
    .from(guestFoodAvoidances)
    .where(eq(guestFoodAvoidances.id, avoidanceId))
    .get();
  if (!row || row.deletedAt) throw new Error("not_found");
  if (opts?.guestId && row.guestId !== opts.guestId) throw new Error("guest_mismatch");
  if (row.allergyConfirmed === 0) return row;
  withTransaction(() => {
    db.update(guestFoodAvoidances)
      .set({ allergyConfirmed: 0 })
      .where(eq(guestFoodAvoidances.id, avoidanceId))
      .run();
    audit(row.guestId, "unconfirm_confirmed", actor, avoidanceId);
  });
  return { ...row, allergyConfirmed: 0 };
}

/**
 * 紐付け解除: その予約の間に登録された避けたいものを退避記録へ移す。
 * 予約に紐付けて保持し、正しいお客様へ再紐付けしたときに引き継ぐ（破壊しない）。
 */
export function moveAvoidancesToDetachedOnUnlink(input: {
  guestId: string;
  reservationId: string;
  linkedSince: string | null;
  unlinkedAt: string;
  actor: string;
}): number {
  const rows = listGuestAvoidances(input.guestId);
  const db = getDb();
  let moved = 0;
  for (const r of rows) {
    // 別の予約に明示的に紐づく行は動かさない（予約未指定の行のみ時間帯で判定する）
    const tied =
      r.relatedReservationId === input.reservationId ||
      (!r.relatedReservationId &&
        input.linkedSince &&
        r.recordedAt >= input.linkedSince &&
        r.recordedAt <= input.unlinkedAt);
    if (!tied) continue;
    db.update(guestFoodAvoidances)
      .set({
        guestId: DETACHED_GUEST_ID,
        relatedReservationId: input.reservationId,
      })
      .where(eq(guestFoodAvoidances.id, r.id))
      .run();
    audit(input.guestId, "move_on_unlink", input.actor, r.id, {
      reservationId: input.reservationId,
    });
    moved += 1;
  }
  return moved;
}

/**
 * 再紐付け: 退避しておいた避けたいものを新しいお客様へ引き継ぐ。
 * 同じ内容が既にある場合は二重にせず、確認済みかどうかは強い方を残す。
 */
export function claimDetachedAvoidancesForGuest(input: {
  reservationId: string;
  guestId: string;
  actor: string;
}): number {
  const db = getDb();
  const detached = db
    .select()
    .from(guestFoodAvoidances)
    .where(eq(guestFoodAvoidances.guestId, DETACHED_GUEST_ID))
    .all()
    .filter(
      (r) => r.relatedReservationId === input.reservationId && !r.deletedAt,
    );
  let claimed = 0;
  for (const row of detached) {
    const key = dupKey(row.itemCode, row.otherText, row.subjectWho);
    const existing = listGuestAvoidances(input.guestId).find(
      (r) => dupKey(r.itemCode, r.otherText, r.subjectWho) === key,
    );
    if (existing) {
      if (row.allergyConfirmed === 1 && existing.allergyConfirmed === 0) {
        db.update(guestFoodAvoidances)
          .set({ allergyConfirmed: 1 })
          .where(eq(guestFoodAvoidances.id, existing.id))
          .run();
        audit(input.guestId, "promote_confirmed", input.actor, existing.id, {
          reason: "claim_on_link",
          reservationId: input.reservationId,
        });
      }
      db.update(guestFoodAvoidances)
        .set({ guestId: input.guestId, deletedAt: nowIso() })
        .where(eq(guestFoodAvoidances.id, row.id))
        .run();
      audit(input.guestId, "claim_on_link_merged", input.actor, row.id, {
        reservationId: input.reservationId,
        mergedInto: existing.id,
      });
    } else {
      db.update(guestFoodAvoidances)
        .set({ guestId: input.guestId })
        .where(eq(guestFoodAvoidances.id, row.id))
        .run();
      audit(input.guestId, "claim_on_link", input.actor, row.id, {
        reservationId: input.reservationId,
      });
    }
    claimed += 1;
  }
  return claimed;
}

export function softDeleteGuestAvoidance(
  avoidanceId: string,
  actor: string,
  opts?: { guestId?: string },
) {
  if (!isStaffAdmin(actor)) throw new Error("admin_required");
  const db = getDb();
  const row = db
    .select()
    .from(guestFoodAvoidances)
    .where(
      and(
        eq(guestFoodAvoidances.id, avoidanceId),
        isNull(guestFoodAvoidances.deletedAt),
      ),
    )
    .get();
  if (!row) throw new Error("not_found");
  if (opts?.guestId && row.guestId !== opts.guestId) throw new Error("guest_mismatch");
  withTransaction(() => {
    db.update(guestFoodAvoidances)
      .set({ deletedAt: nowIso() })
      .where(eq(guestFoodAvoidances.id, avoidanceId))
      .run();
    audit(row.guestId, "soft_delete", actor, avoidanceId);
  });
}

/** Compact safety lines for brief / prep — confirmed first, one line per item. */
/** 確認済みを先に、1行にまとめた表示（準備リスト先頭用） */
export function buildCompactAvoidLine(guestId: string): string | null {
  const lines = buildAvoidSafetyLines(guestId);
  if (lines.length === 0) return null;
  const plain = lines.map((l) =>
    l
      .replace(/^【安全・確認済】/, "確認済·")
      .replace(/^【避けたい】/, ""),
  );
  return `食べられない・避けたいもの: ${plain.join(" / ")}`;
}

export function buildAvoidSafetyLines(guestId: string): string[] {
  const rows = listDisplayAvoidances(guestId);
  const sorted = [...rows].sort(
    (a, b) => (b.allergyConfirmed - a.allergyConfirmed) || a.recordedAt.localeCompare(b.recordedAt),
  );
  return sorted.map((r) => {
    const label = avoidItemLabel(r.itemCode ?? "other", r.otherText);
    const who = r.subjectWho && r.subjectWho !== "本人" ? `（${r.subjectWho}）` : "";
    const prefix = r.allergyConfirmed ? "【安全・確認済】" : "【避けたい】";
    return `${prefix}${label}${who}`;
  });
}