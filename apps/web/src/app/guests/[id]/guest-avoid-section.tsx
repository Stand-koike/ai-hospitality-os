"use client";

import { useMemo, useState } from "react";
import {
  avoidItemLabel,
  commonAvoidItemDefs,
  moreAvoidItemDefs,
  type AvoidItemCode,
} from "@/lib/avoid/catalog";
import type { GuestAvoidanceRow } from "@/lib/repositories/guest-avoid";
import {
  validateAvoidOtherText,
  validateAvoidSubjectWho,
} from "@/lib/avoid/validate-input";

type Props = {
  guestId: string;
  initialAvoidances: GuestAvoidanceRow[];
  viewerIsAdmin?: boolean;
  partyMemberNames?: string[];
  allowEdit?: boolean;
  relatedReservationId?: string | null;
};

export function GuestAvoidSection({
  guestId,
  initialAvoidances,
  viewerIsAdmin = false,
  partyMemberNames = [],
  allowEdit = true,
  relatedReservationId = null,
}: Props) {
  const [avoidances, setAvoidances] = useState(initialAvoidances);
  const [showMore, setShowMore] = useState(false);
  const [subjectMode, setSubjectMode] = useState<"self" | "named" | "member">("self");
  const [subjectMember, setSubjectMember] = useState("");
  const [companionName, setCompanionName] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [otherText, setOtherText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(
    () => allowEdit && avoidances.length === 0,
  );

  const subjectWho = useMemo(() => {
    if (subjectMode === "named") {
      return companionName.trim() || "同行者（名前未記入）";
    }
    if (subjectMode === "member") {
      return subjectMember.trim() || "本人";
    }
    return "本人";
  }, [subjectMode, companionName, subjectMember]);

  const defs = useMemo(
    () => [...commonAvoidItemDefs(), ...(showMore ? moreAvoidItemDefs() : [])],
    [showMore],
  );

  async function submitSelection(confirmed: boolean) {
    if (
      confirmed &&
      !confirm(
        "アレルギー確認済として登録しますか？\n本人がアレルギーであると確かに言った場合だけ、確認済として登録してください。",
      )
    ) {
      return;
    }
    const codes = [...selected];
    const wantsOther = selected.has("other");
    if (codes.length === 0 && !wantsOther) {
      setError("食材を選ぶか「その他」を入力してください");
      return;
    }
    if (wantsOther) {
      const v = validateAvoidOtherText(otherText);
      if (!v.ok) {
        setError(v.message);
        return;
      }
    }
    const whoV = validateAvoidSubjectWho(subjectWho);
    if (!whoV.ok) {
      setError(whoV.message);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const created: GuestAvoidanceRow[] = [];
      for (const code of codes.filter((c) => c !== "other")) {
        const res = await fetch(`/api/guests/${guestId}/avoid`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            itemCode: code as AvoidItemCode,
            subjectWho,
            allergyConfirmed: confirmed,
            relatedReservationId: relatedReservationId ?? undefined,
          }),
        });
        if (!res.ok) {
          const j = await res.json().catch(() => ({}));
          throw new Error(j.error ?? "保存に失敗しました");
        }
        const j = await res.json();
        created.push(j.avoidance);
      }
      if (wantsOther) {
        const res = await fetch(`/api/guests/${guestId}/avoid`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            itemCode: "other",
            otherText: otherText.trim(),
            subjectWho,
            allergyConfirmed: confirmed,
            relatedReservationId: relatedReservationId ?? undefined,
          }),
        });
        if (!res.ok) {
          const j = await res.json().catch(() => ({}));
          throw new Error(j.error ?? "保存に失敗しました");
        }
        const j = await res.json();
        created.push(j.avoidance);
      }
      setAvoidances((prev) => [...created, ...prev]);
      setSelected(new Set());
      setOtherText("");
      setFormOpen(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "保存に失敗しました");
    } finally {
      setBusy(false);
    }
  }

  async function promote(id: string, label: string) {
    if (
      !confirm(
        `「${label}」をアレルギー確認済にしますか？\n本人がアレルギーであると確かに言った場合だけ、確認済にしてください。`,
      )
    ) {
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/guests/${guestId}/avoid/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "promote_confirmed" }),
      });
      if (!res.ok) throw new Error("確認に失敗しました");
      const j = await res.json();
      setAvoidances((prev) =>
        prev.map((a) => (a.id === id ? j.avoidance : a)),
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "確認に失敗しました");
    } finally {
      setBusy(false);
    }
  }

  async function unconfirm(id: string, label: string) {
    if (!confirm(`「${label}」を確認済から未確認に戻しますか？`)) {
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/guests/${guestId}/avoid/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "unconfirm_confirmed" }),
      });
      if (!res.ok) throw new Error("未確認に戻せませんでした");
      const j = await res.json();
      setAvoidances((prev) =>
        prev.map((a) => (a.id === id ? j.avoidance : a)),
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "未確認に戻せませんでした");
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/guests/${guestId}/avoid/${id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j.error ?? "削除に失敗しました");
      }
      setAvoidances((prev) => prev.filter((a) => a.id !== id));
    } catch (e) {
      setError(e instanceof Error ? e.message : "削除に失敗しました");
    } finally {
      setBusy(false);
    }
  }

  function toggleCode(code: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(code)) next.delete(code);
      else next.add(code);
      return next;
    });
  }

  return (
    <section
      id="guest-avoid"
      className="mt-4 rounded-lg border border-stone-200 bg-white p-4 shadow-sm"
    >
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-sm font-semibold text-stone-800">食べられない・避けたいもの</h2>
        {allowEdit && !formOpen && (
          <button
            type="button"
            className="text-sm text-teal-700 underline"
            onClick={() => setFormOpen(true)}
          >
            追加
          </button>
        )}
      </div>

      <p className="mb-3 text-xs text-zinc-500">
        アレルギーや食べられないものは、時系列メモではなくまずここに登録してください。
      </p>

      {avoidances.length === 0 && (
        <p className="mb-3 text-sm text-zinc-500">まだ登録がありません。</p>
      )}
      <ul className="mb-3 space-y-2">
        {avoidances.map((a) => (
          <li
            key={a.id}
            className="flex flex-wrap items-center justify-between gap-2 rounded border border-stone-100 bg-stone-50 px-3 py-2 text-sm"
          >
            <span>
              {a.allergyConfirmed ? (
                <span className="mr-1 font-medium text-red-700">確認済</span>
              ) : (
                <span className="mr-1 text-stone-500">未確認</span>
              )}
              {avoidItemLabel(a.itemCode ?? "other", a.otherText)}
              {a.subjectWho && a.subjectWho !== "本人" ? `（${a.subjectWho}）` : ""}
            </span>
            <span className="flex gap-2">
              {allowEdit && a.allergyConfirmed === 0 && (
                <button
                  type="button"
                  disabled={busy}
                  className="text-teal-700 underline"
                  onClick={() =>
                    promote(
                      a.id,
                      avoidItemLabel(a.itemCode ?? "other", a.otherText),
                    )
                  }
                >
                  アレルギー確認済にする
                </button>
              )}
              {allowEdit && a.allergyConfirmed === 1 && (
                <button
                  type="button"
                  disabled={busy}
                  className="text-stone-500 underline"
                  onClick={() =>
                    unconfirm(
                      a.id,
                      avoidItemLabel(a.itemCode ?? "other", a.otherText),
                    )
                  }
                >
                  未確認に戻す
                </button>
              )}
              {allowEdit && viewerIsAdmin && (
                <button
                  type="button"
                  disabled={busy}
                  className="text-stone-500 underline"
                  onClick={() => remove(a.id)}
                >
                  削除
                </button>
              )}
            </span>
          </li>
        ))}
      </ul>

      {allowEdit && formOpen && (
        <div className="space-y-3 border-t border-stone-100 pt-3">
          <p className="text-xs text-stone-500">チップから選ぶ（自由文からの推測はしません）</p>
          <div className="flex flex-wrap gap-2">
            {defs.map((d) => (
              <button
                key={d.code}
                type="button"
                disabled={busy}
                onClick={() => toggleCode(d.code)}
                className={`rounded-full border px-3 py-1 text-sm ${
                  selected.has(d.code)
                    ? "border-teal-600 bg-teal-50 text-teal-900"
                    : "border-stone-200 bg-white text-stone-700"
                }`}
              >
                {d.labelJa}
              </button>
            ))}
            <button
              type="button"
              className="text-sm text-teal-700 underline"
              onClick={() => setShowMore((v) => !v)}
            >
              {showMore ? "閉じる" : "もっと見る"}
            </button>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() => toggleCode("other")}
            className={`rounded-full border px-3 py-1 text-sm ${
              selected.has("other")
                ? "border-teal-600 bg-teal-50"
                : "border-stone-200"
            }`}
          >
            その他
          </button>
          {selected.has("other") && (
            <input
              className="w-full rounded border border-stone-200 px-3 py-2 text-sm"
              placeholder="その他（40字まで）"
              maxLength={40}
              value={otherText}
              onChange={(e) => setOtherText(e.target.value)}
            />
          )}
          <div className="flex flex-wrap gap-2 text-sm">
            <label className="flex items-center gap-1">
              <input
                type="radio"
                checked={subjectMode === "self"}
                onChange={() => setSubjectMode("self")}
              />
              本人
            </label>
            {partyMemberNames.length > 0 && (
              <label className="flex items-center gap-1">
                <input
                  type="radio"
                  checked={subjectMode === "member"}
                  onChange={() => setSubjectMode("member")}
                />
                同行者
              </label>
            )}
            {subjectMode === "member" && (
              <select
                className="rounded border px-2 py-1"
                value={subjectMember}
                onChange={(e) => setSubjectMember(e.target.value)}
              >
                <option value="">選択</option>
                {partyMemberNames.map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            )}
            <label className="flex items-center gap-1">
              <input
                type="radio"
                checked={subjectMode === "named"}
                onChange={() => setSubjectMode("named")}
              />
              名前を入力
            </label>
            {subjectMode === "named" && (
              <input
                className="rounded border px-2 py-1"
                value={companionName}
                onChange={(e) => setCompanionName(e.target.value)}
              />
            )}
          </div>
          {error && <p className="text-sm text-red-600">{error}</p>}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy}
              className="rounded bg-teal-700 px-4 py-2 text-sm text-white"
              onClick={() => submitSelection(false)}
            >
              避けたいとして登録
            </button>
            <button
              type="button"
              disabled={busy}
              className="rounded border border-red-300 bg-red-50 px-4 py-2 text-sm text-red-800"
              onClick={() => submitSelection(true)}
            >
              アレルギー確認済として登録
            </button>
            <button
              type="button"
              className="text-sm text-stone-500 underline"
              onClick={() => setFormOpen(false)}
            >
              キャンセル
            </button>
          </div>
        </div>
      )}
    </section>
  );
}