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
    initialCategoryId ?? categories[0]?.id ?? null,
  );
  const [draftSummary, setDraftSummary] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const active = categories.find((c) => c.id === categoryId);

  async function saveMoment(summary: string, presetKey?: string) {
    if (!categoryId) return;
    const trimmed = summary.trim();
    if (!trimmed) return;
    setLoading(true);
    setError(null);
    const res = await fetch(`/api/guests/${guestId}/moments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        categoryId,
        summary: trimmed,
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
    setDraftSummary("");
    router.refresh();
  }

  return (
    <div className="mt-3">
      <p className="text-sm text-zinc-700">記録を追加</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {categories.map((c) => (
          <button
            key={c.id}
            type="button"
            disabled={loading}
            onClick={() => setCategoryId(c.id)}
            className={`min-h-10 touch-manipulation rounded-md border px-3 py-2 text-sm ${
              categoryId === c.id
                ? "border-zinc-900 bg-zinc-900 text-white"
                : "border-zinc-300 bg-white text-zinc-800"
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>
      {active && (
        <>
          {active.presets.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {active.presets.map((p) => (
                <button
                  key={p.key}
                  type="button"
                  disabled={loading}
                  onClick={() => saveMoment(p.summary, p.key)}
                  className="min-h-10 touch-manipulation rounded-md border border-zinc-300 bg-white px-3 py-2 text-left text-sm text-zinc-800 hover:bg-zinc-50"
                >
                  {p.summary}
                </button>
              ))}
            </div>
          )}
          <form
            className="mt-3 flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              void saveMoment(draftSummary);
            }}
          >
            <input
              type="text"
              value={draftSummary}
              onChange={(e) => setDraftSummary(e.target.value)}
              placeholder="短いメモ"
              className="min-h-10 flex-1 rounded-md border border-zinc-300 px-3 text-sm"
            />
            <button
              type="submit"
              disabled={loading || !draftSummary.trim()}
              className="min-h-10 rounded-md border border-zinc-900 px-4 text-sm text-zinc-900 disabled:opacity-40"
            >
              保存
            </button>
          </form>
        </>
      )}
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
    </div>
  );
}