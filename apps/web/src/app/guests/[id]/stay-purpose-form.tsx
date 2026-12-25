"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  STAY_PURPOSE_MAX,
  STAY_PURPOSE_PRESETS,
} from "@/lib/stays/purpose-presets";

export function StayPurposeForm({
  reservationId,
  reservationLabel,
  initialPurpose,
}: {
  reservationId: string;
  /** どの予約の目的を入れているかを示す表示（任意） */
  reservationLabel?: string;
  initialPurpose: string | null;
}) {
  const router = useRouter();
  const [purpose, setPurpose] = useState(initialPurpose ?? "");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(Boolean(initialPurpose));

  async function save(next = purpose) {
    setLoading(true);
    setError(null);
    const res = await fetch(`/api/reservations/${reservationId}/purpose`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ purpose: next }),
    });
    const data = (await res.json()) as { error?: string };
    setLoading(false);
    if (!res.ok) {
      setError(data.error ?? "保存に失敗しました");
      return;
    }
    setSaved(true);
    router.refresh();
  }

  return (
    <div className="mt-4">
      <h3 className="text-sm font-medium text-zinc-800">滞在目的</h3>
      {reservationLabel && (
        <p className="mt-1 text-xs font-medium text-zinc-700">
          対象の予約: {reservationLabel}
        </p>
      )}
      <p className="mt-1 text-xs text-zinc-500">
        タップで選ぶか、短い言葉を入力します。お客様情報の「今回の滞在」に出ます。
      </p>
      <div className="mt-2 flex flex-wrap gap-2">
        {STAY_PURPOSE_PRESETS.map((preset) => {
          const selected = purpose === preset;
          return (
            <button
              key={preset}
              type="button"
              disabled={loading}
              aria-pressed={selected}
              onClick={() => {
                setPurpose(preset);
                void save(preset);
              }}
              className={`min-h-10 rounded-md border px-3 py-1.5 text-sm ${
                selected
                  ? "border-zinc-900 bg-zinc-900 text-white"
                  : "border-zinc-300 bg-white text-zinc-800"
              }`}
            >
              {selected && (
                <span className="mb-0.5 block text-[10px] font-semibold">
                  選択中
                </span>
              )}
              {preset}
            </button>
          );
        })}
      </div>
      <form
        className="mt-3 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <input
          type="text"
          maxLength={STAY_PURPOSE_MAX}
          value={purpose}
          onChange={(e) => setPurpose(e.target.value)}
          placeholder="例: 子どもの誕生日"
          className="min-h-10 flex-1 rounded-md border border-zinc-300 px-3 text-sm"
        />
        <button
          type="submit"
          disabled={loading}
          className="min-h-10 rounded-md bg-zinc-900 px-4 text-sm text-white disabled:opacity-40"
        >
          {saved ? "更新" : "保存"}
        </button>
      </form>
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  );
}
