"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { MomentCategoryDef } from "@/lib/moments/categories";

type Props = {
  guestId: string;
  relatedReservationId: string | null;
  categories: MomentCategoryDef[];
  initialCategoryId?: string | null;
};

export function QuickCapture({
  guestId,
  relatedReservationId,
  categories,
  initialCategoryId,
}: Props) {
  const router = useRouter();
  const [categoryId, setCategoryId] = useState<string | null>(
    initialCategoryId ?? null,
  );
  const [draftSummary, setDraftSummary] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const active = categories.find((c) => c.id === categoryId);

  async function saveMoment(summary: string, presetKey?: string) {
    if (!categoryId) return;
    setLoading(true);
    setError(null);
    const res = await fetch(`/api/guests/${guestId}/moments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        categoryId,
        summary,
        presetKey,
        relatedReservationId: relatedReservationId ?? undefined,
      }),
    });
    const data = (await res.json()) as { error?: string };
    setLoading(false);
    if (!res.ok) {
      setError(data.error ?? "保存に失敗しました");
      return;
    }
    setCategoryId(null);
    setDraftSummary("");
    router.refresh();
  }

  return (
    <div className="mt-3">
      <p className="text-xs text-zinc-500">
        クイックメモ（カテゴリ → プリセットで素早く記録）
      </p>
      <div className="mt-2 flex flex-wrap gap-2">
        {categories.map((c) => (
          <button
            key={c.id}
            type="button"
            disabled={loading}
            onClick={() => setCategoryId(c.id === categoryId ? null : c.id)}
            className={`min-h-10 touch-manipulation rounded-full px-4 py-2 text-sm ${
              categoryId === c.id
                ? "bg-zinc-900 text-white"
                : "border border-zinc-300 bg-white text-zinc-800"
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>
      {active && (
        <>
          <input
            type="text"
            value={draftSummary}
            onChange={(e) => setDraftSummary(e.target.value)}
            placeholder="自由入力（メモのみ・食材推測はしません）"
            className="mt-3 w-full min-h-11 rounded-lg border border-zinc-300 px-3 text-sm"
          />
          <div className="mt-3 flex flex-wrap gap-2">
            {active.presets.map((p) => (
              <button
                key={p.key}
                type="button"
                disabled={loading}
                onMouseEnter={() => setDraftSummary(p.summary)}
                onFocus={() => setDraftSummary(p.summary)}
                onClick={() => saveMoment(p.summary, p.key)}
                className="min-h-11 touch-manipulation rounded-lg border border-violet-200 bg-violet-50 px-3 py-2 text-left text-sm text-violet-950 hover:bg-violet-100"
              >
                {p.summary}
              </button>
            ))}
          </div>
          {draftSummary.trim().length >= 4 && (
            <button
              type="button"
              disabled={loading}
              className="mt-2 min-h-11 rounded-lg border border-violet-400 px-3 py-2 text-sm text-violet-900"
              onClick={() => saveMoment(draftSummary.trim())}
            >
              この内容で保存
            </button>
          )}
        </>
      )}
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
    </div>
  );
}