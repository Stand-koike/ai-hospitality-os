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
};

export function GuestAllergySection({
  guestId,
  initialAllergies,
  noneConfirmed: initialNone,
  openPrefill,
  intentKey,
  sourceMomentId,
  viewerIsAdmin = false,
}: Props) {
  const [allergies, setAllergies] = useState(initialAllergies);
  const [noneConfirmed, setNoneConfirmed] = useState(initialNone);
  const [showMore, setShowMore] = useState(false);
  const [severity, setSeverity] = useState<"life" | "symptoms" | "unknown">(
    openPrefill?.severity ?? "unknown",
  );
  const [subjectWho, setSubjectWho] = useState("本人");
  const [selected, setSelected] = useState<Set<string>>(
    () => new Set(openPrefill?.code ? [openPrefill.code] : []),
  );
  const [otherText, setOtherText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(
    () => initialAllergies.length === 0 && !initialNone,
  );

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
          }),
        });
        if (!res.ok) {
          const d = (await res.json()) as { error?: string };
          throw new Error(d.error ?? "保存失敗");
        }
      }
      setSelected(new Set());
      setOtherText("");
      setSeverity("unknown");
      setSubjectWho("本人");
      setFormOpen(false);
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "保存に失敗しました");
    } finally {
      setBusy(false);
    }
  }

  async function setNone() {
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
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "保存に失敗しました");
    } finally {
      setBusy(false);
    }
  }

  async function removeAllergy(allergyId: string) {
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
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "削除に失敗しました");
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

  return (
    <section
      id="guest-allergies"
      className="mt-6 rounded-xl border border-amber-200 bg-amber-50/60 p-4"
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
                {SEVERITY_LABELS[a.severity]}・{a.subjectWho ?? "本人"}）
              </span>
              {(a.severity !== "life" || viewerIsAdmin) && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void removeAllergy(a.id)}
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
        <p className="mt-2 text-sm font-medium text-emerald-900">
          アレルギーなし（確認済み）
        </p>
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
          {formOpen ? "入力を閉じる" : "追加"}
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
        <input
          className="mt-2 w-full min-h-11 rounded-lg border border-zinc-300 px-3 text-base"
          placeholder="その他（品目名のみ）"
          value={otherText}
          onChange={(e) => setOtherText(e.target.value)}
        />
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

      <label className="mt-2 block text-sm">
        対象
        <input
          className="mt-1 w-full min-h-11 rounded-lg border border-zinc-300 px-3"
          value={subjectWho}
          onChange={(e) => setSubjectWho(e.target.value)}
        />
      </label>

      <div className="mt-4 flex flex-col gap-2 sm:flex-row">
        <button
          type="button"
          disabled={busy || selected.size === 0}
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
    </section>
  );
}