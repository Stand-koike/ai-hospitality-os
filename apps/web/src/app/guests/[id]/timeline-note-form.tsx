"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

type Props = {
  guestId: string;
  relatedReservationId?: string | null;
};

export function TimelineNoteForm({ guestId, relatedReservationId }: Props) {
  const router = useRouter();
  const [body, setBody] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    const trimmed = body.trim();
    if (!trimmed) return;
    setLoading(true);
    setError(null);
    const res = await fetch(`/api/guests/${guestId}/timeline`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        body: trimmed,
        relatedReservationId: relatedReservationId ?? undefined,
      }),
    });
    const data = (await res.json()) as { error?: string };
    setLoading(false);
    if (!res.ok) {
      setError(data.error ?? "保存に失敗しました");
      return;
    }
    setBody("");
    router.refresh();
  }

  return (
    <div className="mt-4">
      <label className="block text-sm font-medium text-zinc-700">
        気づきを残す
      </label>
      <p className="mt-1 text-xs text-zinc-500">
        滞在中の短いメモ専用です。食べられないもの・アレルギー・注意は、メモではなく上の「注意・NG」と「食べられない・避けたいもの」に先に記録してください。メモはお客様情報の「すべてのメモ・記録」や滞在の記録から開いて読めます。
      </p>
      <textarea
        className="mt-2 w-full rounded-lg border border-zinc-300 p-3 text-sm"
        rows={3}
        maxLength={2000}
        placeholder="短いメモ（接客の気づきなど。食材の推測はしません）"
        value={body}
        onChange={(e) => setBody(e.target.value)}
      />
      <button
        type="button"
        disabled={loading || !body.trim()}
        onClick={submit}
        className="mt-2 rounded-lg bg-zinc-900 px-4 py-2 text-sm text-white disabled:opacity-50"
      >
        保存
      </button>
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
    </div>
  );
}