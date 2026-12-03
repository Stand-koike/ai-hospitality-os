"use client";

import { useState } from "react";
import {
  commonDietaryDefs,
  dietaryLabel,
  moreDietaryDefs,
  type DietaryCode,
} from "@/lib/dietary/catalog";
import type { GuestDietaryRow } from "@/lib/repositories/guest-dietary";

type Props = {
  guestId: string;
  initialRestrictions: GuestDietaryRow[];
  openPrefill?: DietaryCode | null;
};

export function GuestDietarySection({
  guestId,
  initialRestrictions,
  openPrefill,
}: Props) {
  const [rows, setRows] = useState(initialRestrictions);
  const [selected, setSelected] = useState<Set<string>>(
    () => new Set(openPrefill ? [openPrefill] : []),
  );
  const [subjectWho, setSubjectWho] = useState("本人");
  const [showMore, setShowMore] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const defs = [...commonDietaryDefs(), ...(showMore ? moreDietaryDefs() : [])];

  async function refresh() {
    const res = await fetch(`/api/guests/${guestId}/dietary`);
    const data = (await res.json()) as { restrictions: GuestDietaryRow[] };
    setRows(data.restrictions);
  }

  async function save() {
    setBusy(true);
    setError(null);
    try {
      for (const code of selected) {
        const res = await fetch(`/api/guests/${guestId}/dietary`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            restrictionCode: code,
            subjectWho,
            source: "profile",
          }),
        });
        if (!res.ok) throw new Error("保存失敗");
      }
      setSelected(new Set());
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "保存に失敗しました");
    } finally {
      setBusy(false);
    }
  }

  function toggle(code: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(code)) next.delete(code);
      else next.add(code);
      return next;
    });
  }

  return (
    <section
      id="guest-dietary"
      className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50/50 p-4"
    >
      <h2 className="text-lg font-semibold text-emerald-950">食事の制限</h2>
      <p className="mt-1 text-sm text-emerald-900">
        豚肉NG・ハラール等はこちら。【安全】（アレルギー）とは別です。
      </p>
      {rows.length > 0 && (
        <ul className="mt-2 space-y-1 text-sm text-emerald-950">
          {rows.map((r) => (
            <li key={r.id}>
              制限: {dietaryLabel(r.restrictionCode)}（{r.subjectWho ?? "本人"}）
            </li>
          ))}
        </ul>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        {defs.map((d) => (
          <button
            key={d.code}
            type="button"
            disabled={busy}
            onClick={() => toggle(d.code)}
            className={`min-h-11 min-w-[44px] touch-manipulation rounded-lg border px-3 py-2 text-sm ${
              selected.has(d.code)
                ? "border-emerald-700 bg-emerald-100 font-medium"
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
      <label className="mt-2 block text-sm">
        対象
        <input
          className="mt-1 w-full min-h-11 rounded-lg border border-zinc-300 px-3"
          value={subjectWho}
          onChange={(e) => setSubjectWho(e.target.value)}
        />
      </label>
      <button
        type="button"
        disabled={busy || selected.size === 0}
        onClick={() => void save()}
        className="mt-3 min-h-11 w-full rounded-lg bg-emerald-800 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
      >
        制限を登録する
      </button>
      {error && <p className="mt-2 text-sm text-red-700">{error}</p>}
    </section>
  );
}