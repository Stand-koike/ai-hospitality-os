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
  const [saveHint, setSaveHint] = useState<string | null>(null);

  async function submit() {
    const trimmed = body.trim();
    if (!trimmed) return;
    setLoading(true);
    setError(null);
    setSaveHint(null);
    const res = await fetch(`/api/guests/${guestId}/timeline`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        body: trimmed,
        relatedReservationId: relatedReservationId ?? undefined,
      }),
    });
    const data = (await res.json()) as { error?: string; saveHint?: string | null };
    setLoading(false);
    if (!res.ok) {
      setError(data.error ?? "保存に失敗しました");
      return;
    }
    if (data.saveHint) setSaveHint(data.saveHint);
    setBody("");
    router.refresh();
  }

  return (
    <div className="mt-4">
      <label className="block text-sm font-medium text-zinc-700">
        気づきを残す
      </label>
      <textarea
        className="mt-2 w-full rounded-lg border border-zinc-300 p-3 text-sm"
        rows={3}
        maxLength={2000}
        placeholder="短いメモ（接客の気づき、好み、注意点など）"
        value={body}
        onChange={(e) => setBody(e.target.value)}
      />
      <button
        type="button"
        disabled={loading || !body.trim()}
        onClick={submit}
        className="mt-2 rounded-lg bg-zinc-900 px-4 py-2 text-sm text-white disabled:opacity-40"
      >
        {loading ? "保存中…" : "記録タイムラインに追記"}
      </button>
      {saveHint && (
        <p className="mt-2 text-sm text-amber-900" role="status">
          {saveHint}
        </p>
      )}
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
    </div>
  );
}