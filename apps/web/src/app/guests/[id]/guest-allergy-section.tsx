"use client";

import { useEffect, useMemo, useState } from "react";
import {
  allergenLabel,
  commonAllergenDefs,
  moreAllergenDefs,
  SEVERITY_LABELS,
  type AllergenCode,
} from "@/lib/allergies/catalog";
import type { GuestAllergyRow } from "@/lib/repositories/guest-allergies";

const UNDO_MS = 8000;

type Props = {
  guestId: string;
  initialAllergies: GuestAllergyRow[];
  noneConfirmed: boolean;
  openPrefill?: {
    code: AllergenCode | null;
    codes?: AllergenCode[];
    severity: "life" | "symptoms" | "unknown";
  };
  intentKey?: string;
  sourceMomentId?: string | null;
  viewerIsAdmin?: boolean;
  partyMemberNames?: string[];
  linkedReservationId?: string | null;
};

export function GuestAllergySection({
  guestId,
  initialAllergies,
  noneConfirmed: initialNone,
  openPrefill,
  intentKey,
  sourceMomentId,
  viewerIsAdmin = false,
  partyMemberNames = [],
  linkedReservationId = null,
}: Props) {
  const [allergies, setAllergies] = useState(initialAllergies);
  const [noneConfirmed, setNoneConfirmed] = useState(initialNone);
  const [showMore, setShowMore] = useState(false);
  const [severity, setSeverity] = useState<"life" | "symptoms" | "unknown">(
    openPrefill?.severity ?? "unknown",
  );
  const [subjectMode, setSubjectMode] = useState<"self" | "named" | "member">(
    "self",
  );
  const [subjectMember, setSubjectMember] = useState("");
  const [companionName, setCompanionName] = useState("");
  const [selected, setSelected] = useState<Set<string>>(
    () =>
      new Set(
        openPrefill?.codes?.length
          ? openPrefill.codes
          : openPrefill?.code
            ? [openPrefill.code]
            : [],
      ),
  );
  const [otherText, setOtherText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(
    () => initialAllergies.length === 0 && !initialNone,
  );
  const [undoDelete, setUndoDelete] = useState<GuestAllergyRow | null>(null);

  const subjectWho = useMemo(() => {
    if (subjectMode === "named") {
      return companionName.trim() || "同行者（名前未記入）";
    }
    if (subjectMode === "member") {
      return subjectMember.trim() || "本人";
    }
    return "本人";
  }, [subjectMode, companionName, subjectMember]);

  useEffect(() => {
    const codes = openPrefill?.codes?.length
      ? openPrefill.codes
      : openPrefill?.code
        ? [openPrefill.code]
        : [];
    if (codes.length === 0 && !openPrefill?.severity) return;
    setSelected(new Set(codes));
    setSeverity(openPrefill?.severity ?? "unknown");
    setFormOpen(true);
  }, [intentKey, openPrefill?.code, openPrefill?.severity, openPrefill?.codes]);

  useEffect(() => {
    if (!undoDelete) return;
    const t = setTimeout(() => setUndoDelete(null), UNDO_MS);
    return () => clearTimeout(t);
  }, [undoDelete]);

  const defs = useMemo(
    () => [...commonAllergenDefs(), ...(showMore ? moreAllergenDefs() : [])],
    [showMore],
  );

  async function refresh() {
    const res = await fetch(`/api/guests/${guestId}/allergies`);
    const data = (await res.json()) as {
      allergies: GuestAllergyRow[];
      noneConfirmed: boolean;
    };
    setAllergies(data.allergies);
    setNoneConfirmed(data.noneConfirmed);
  }

  function resetFormAfterSave() {
    setSelected(new Set());
    setOtherText("");
    setSeverity("unknown");
    setSubjectMode("self");
    setSubjectMember("");
    setCompanionName("");
    setFormOpen(false);
  }

  async function saveSelections() {
    if (noneConfirmed && selected.size > 0) {
      setError("アレルギーなしと併用できません");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const codes = [...selected];
      for (const code of codes) {
        const res = await fetch(`/api/guests/${guestId}/allergies`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            allergenCode: code,
            otherText: code === "other" ? otherText : undefined,
            severity,
            subjectWho,
            source: sourceMomentId ? "migration" : "profile",
            sourceMomentId: sourceMomentId ?? undefined,
            linkedReservationId: linkedReservationId ?? undefined,
          }),
        });
        if (!res.ok) {
          const d = (await res.json()) as { error?: string };
          throw new Error(d.error ?? "保存失敗");
        }
      }
      resetFormAfterSave();
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "保存に失敗しました");
    } finally {
      setBusy(false);
    }
  }

  async function setNone() {
  if (
    !window.confirm(
      "アレルギーがない旨を確認済みとして記録します。よろしいですか？",
    )
  ) {
    return;
  }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/guests/${guestId}/allergies`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ noneConfirmed: true }),
      });
      if (!res.ok) throw new Error("保存失敗");
      setSelected(new Set());
      setFormOpen(false);
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "保存に失敗しました");
    } finally {
      setBusy(false);
    }
  }

  async function clearNone() {
    if (
      !window.confirm(
        "「アレルギーなし（確認済み）」を取り消します。よろしいですか？",
      )
    ) {
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/guests/${guestId}/allergies`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "clear_none" }),
      });
      if (!res.ok) throw new Error("取り消しに失敗しました");
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "取り消しに失敗しました");
    } finally {
      setBusy(false);
    }
  }

  async function removeAllergy(allergyId: string, row: GuestAllergyRow) {
    if (!window.confirm("このアレルギー記録を削除しますか？")) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/guests/${guestId}/allergies/${allergyId}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const d = (await res.json()) as { error?: string };
        throw new Error(d.error ?? "削除失敗");
      }
      setUndoDelete(row);
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "削除に失敗しました");
    } finally {
      setBusy(false);
    }
  }

  async function undoDeleteAction() {
    if (!undoDelete) return;
    setBusy(true);
    try {
      await fetch(`/api/guests/${guestId}/allergies/${undoDelete.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "restore" }),
      });
      setUndoDelete(null);
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  function toggle(code: string) {
    setNoneConfirmed(false);
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(code)) next.delete(code);
      else next.add(code);
      return next;
    });
  }

  const canSave =
    selected.size > 0 &&
    (!selected.has("other") || otherText.trim().length > 0);

  return (
    <section
      id="guest-allergies"
      className="mt-4 rounded-xl border border-amber-200 bg-amber-50/60 p-4"
    >
      <h2 className="text-lg font-semibold text-amber-950">アレルギー（チェック欄）</h2>
      <p className="mt-1 text-sm text-amber-900">
        アレルギーは必ずこちらで登録してください。メモの言い回しでは【安全】になりません。
      </p>

      {allergies.length > 0 && (
        <ul className="mt-3 space-y-1 text-sm text-red-950">
          {allergies.map((a) => (
            <li key={a.id} className="flex flex-wrap items-center gap-2">
              <span>
                【安全】
                {allergenLabel(a.allergenCode ?? "other", a.otherText)}（
                {SEVERITY_LABELS[a.severity]}・
                {(a.subjectWho?.trim() === "代表者" ? "本人" : a.subjectWho) ??
                  "本人"}
                ）
              </span>
              {viewerIsAdmin && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void removeAllergy(a.id, a)}
                  className="min-h-11 rounded border border-zinc-400 px-2 py-1 text-xs touch-manipulation"
                >
                  削除
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      {noneConfirmed && (
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <p className="text-sm font-medium text-emerald-900">
            アレルギーなし（確認済み）
          </p>
          <button
            type="button"
            disabled={busy}
            onClick={() => void clearNone()}
            className="min-h-10 rounded border border-emerald-700 px-2 py-1 text-xs text-emerald-900"
          >
            取り消す
          </button>
        </div>
      )}
      {!noneConfirmed && allergies.length === 0 && (
        <p className="mt-2 text-sm text-zinc-700">未入力 — チェック欄で登録してください</p>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          type="button"
          className="min-h-11 rounded-lg border border-amber-700 px-3 py-2 text-sm font-medium text-amber-950"
          onClick={() => setFormOpen((v) => !v)}
        >
          {formOpen ? "入力を閉じる" : allergies.length > 0 || noneConfirmed ? "追加" : "登録する"}
        </button>
      </div>

      {formOpen && (
        <>
          <div className="mt-3 flex flex-wrap gap-2">
            {defs.map((d) => (
              <button
                key={d.code}
                type="button"
                disabled={busy || noneConfirmed}
                onClick={() => toggle(d.code)}
                className={`min-h-11 min-w-[44px] touch-manipulation rounded-lg border px-3 py-2 text-sm ${
                  selected.has(d.code)
                    ? "border-amber-700 bg-amber-100 font-medium"
                    : "border-zinc-300 bg-white"
                }`}
              >
                {d.labelJa}
              </button>
            ))}
            {!showMore && (
              <button
                type="button"
                className="min-h-11 rounded-lg border border-dashed border-zinc-400 px-3 py-2 text-sm"
                onClick={() => setShowMore(true)}
              >
                もっと見る
              </button>
            )}
          </div>

          {selected.has("other") && (
            <label className="mt-2 block text-sm">
              その他の品目名
              <input
                className="mt-1 w-full min-h-11 rounded-lg border border-zinc-300 px-3 text-base"
                placeholder="例: マンゴー"
                value={otherText}
                onChange={(e) => setOtherText(e.target.value)}
              />
            </label>
          )}

          <fieldset className="mt-3 space-y-2">
            <legend className="text-sm font-medium">重症度</legend>
            {(["unknown", "symptoms", "life"] as const).map((s) => (
              <label key={s} className="flex min-h-11 items-center gap-2 text-sm">
                <input
                  type="radio"
                  name="sev"
                  checked={severity === s}
                  onChange={() => setSeverity(s)}
                />
                {SEVERITY_LABELS[s]}
              </label>
            ))}
          </fieldset>

          <fieldset className="mt-3 space-y-2">
            <legend className="text-sm font-medium">対象</legend>
            <label className="flex min-h-11 items-center gap-2 text-sm">
              <input
                type="radio"
                name="subj"
                checked={subjectMode === "self"}
                onChange={() => setSubjectMode("self")}
              />
              本人
            </label>
            {partyMemberNames.map((name) => (
              <label
                key={name}
                className="flex min-h-11 items-center gap-2 text-sm"
              >
                <input
                  type="radio"
                  name="subj"
                  checked={subjectMode === "member" && subjectMember === name}
                  onChange={() => {
                    setSubjectMode("member");
                    setSubjectMember(name);
                  }}
                />
                {name}（同行）
              </label>
            ))}
            <label className="flex min-h-11 items-center gap-2 text-sm">
              <input
                type="radio"
                name="subj"
                checked={subjectMode === "named"}
                onChange={() => setSubjectMode("named")}
              />
              同行者（名前を入力）
            </label>
            {subjectMode === "named" && (
              <input
                className="ml-6 w-full min-h-11 rounded-lg border border-zinc-300 px-3 text-sm"
                value={companionName}
                onChange={(e) => setCompanionName(e.target.value)}
                placeholder="お名前"
              />
            )}
          </fieldset>

          <div className="mt-4 flex flex-col gap-2 sm:flex-row">
            <button
              type="button"
              disabled={busy || !canSave}
              onClick={() => void saveSelections()}
              className="min-h-11 flex-1 rounded-lg bg-amber-800 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
            >
              登録する
            </button>
            <button
              type="button"
              disabled={busy || allergies.length > 0}
              onClick={() => void setNone()}
              className="min-h-11 flex-1 rounded-lg border border-emerald-600 px-4 py-2 text-sm text-emerald-900"
            >
              アレルギーなし（確認済み）
            </button>
          </div>
        </>
      )}

      {error && <p className="mt-2 text-sm text-red-700">{error}</p>}
      {undoDelete && (
        <div className="mt-2 rounded-lg border border-zinc-400 bg-zinc-900 px-3 py-2 text-sm text-white">
          <p>削除しました</p>
          <button
            type="button"
            disabled={busy}
            onClick={() => void undoDeleteAction()}
            className="mt-1 min-h-10 rounded bg-white px-3 py-1 text-zinc-900"
          >
            取り消す
          </button>
        </div>
      )}
    </section>
  );
}