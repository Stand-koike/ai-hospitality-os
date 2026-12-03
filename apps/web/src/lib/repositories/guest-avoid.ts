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
  validateAvoidOtherText,
  validateAvoidSubjectWho,
} from "@/lib/avoid/validate-input";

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
  recordedBy: string;
};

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
  const rows = listGuestAvoidances(guestId);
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