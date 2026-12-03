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
  const [categoryId, setCategoryId] = useState<string | null>(
    categories[0]?.id ?? null,
  );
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
    router.refresh();
  }

  return (
    <div className="mt-6 space-y-4">
      <div className="grid grid-cols-2 gap-2">
        {categories.map((c) => (
          <button
            key={c.id}
            type="button"
            disabled={loading}
            onClick={() => setCategoryId(c.id)}
            className={`min-h-12 rounded-md border px-3 py-2 text-left text-sm font-medium touch-manipulation ${
              categoryId === c.id
                ? "border-zinc-900 bg-zinc-900 text-white"
                : "border-zinc-300 bg-white text-zinc-900"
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
              className="w-full min-h-12 touch-manipulation rounded-md border border-zinc-300 bg-white px-4 py-3 text-left text-base text-zinc-900"
            >
              {p.summary}
            </button>
          ))}
        </div>
      )}

      {message && (
        <p className="text-center text-sm text-zinc-700">{message}</p>
      )}
    </div>
  );
}