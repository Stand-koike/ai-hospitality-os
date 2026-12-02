"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { MomentCategoryDef } from "@/lib/moments/categories";
import { formatFacilityDateTime } from "@/lib/time/format-facility";

type Props = {
  guestId: string;
  relatedReservationId: string | null;
  categories: MomentCategoryDef[];
};

export function MobileQuickCapture({
  guestId,
  relatedReservationId,
  categories,
}: Props) {
  const router = useRouter();
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const active = categories.find((c) => c.id === categoryId);

  async function save(summary: string, presetKey?: string) {
    if (!categoryId) return;
    setLoading(true);
    setMessage(null);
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
    setLoading(false);
    if (!res.ok) {
      setMessage("保存に失敗しました");
      return;
    }
    const data = (await res.json()) as {
      moment?: { occurredAt?: string };
    };
    const at = data.moment?.occurredAt;
    setMessage(
      at
        ? `保存しました（${formatFacilityDateTime(at)}）`
        : "保存しました",
    );
    setCategoryId(null);
    router.refresh();
  }

  return (
    <div className="mt-6 space-y-4">
      <div className="grid grid-cols-2 gap-3">
        {categories.map((c) => (
          <button
            key={c.id}
            type="button"
            disabled={loading}
            onClick={() => setCategoryId(c.id === categoryId ? null : c.id)}
            className={`min-h-14 rounded-xl px-3 py-3 text-left text-base font-medium touch-manipulation ${
              categoryId === c.id
                ? "bg-zinc-900 text-white"
                : "border-2 border-zinc-300 bg-white text-zinc-900"
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>

      {active && (
        <div className="space-y-2">
          {active.presets.map((p) => (
            <button
              key={p.key}
              type="button"
              disabled={loading}
              onClick={() => save(p.summary, p.key)}
              className="w-full min-h-14 touch-manipulation rounded-xl border-2 border-violet-300 bg-violet-50 px-4 py-3 text-left text-base text-violet-950"
            >
              {p.summary}
            </button>
          ))}
        </div>
      )}

      {message && (
        <p className="text-center text-sm font-medium text-emerald-800">{message}</p>
      )}
    </div>
  );
}