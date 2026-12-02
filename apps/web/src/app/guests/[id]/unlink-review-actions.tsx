"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

type Props = {
  guestId: string;
  recordId: string;
  summary: string;
  kind: "moment" | "timeline";
};

export function UnlinkReviewActions({ guestId, recordId, summary, kind }: Props) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function act(action: "keep" | "discard") {
    setLoading(true);
    setError(null);
    const path =
      kind === "timeline"
        ? `/api/guests/${guestId}/timeline/${recordId}/unlink-review`
        : `/api/guests/${guestId}/moments/${recordId}/unlink-review`;
    const res = await fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    const data = (await res.json()) as { error?: string };
    setLoading(false);
    if (!res.ok) {
      setError(data.error ?? "操作できませんでした");
      return;
    }
    router.refresh();
  }

  return (
    <hgroup className="mt-1 space-y-1">
      <p className="text-xs text-amber-950">
        「{summary.slice(0, 48)}
        {summary.length > 48 ? "…" : ""}」
      </p>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={loading}
          className="min-h-10 rounded-lg border border-amber-600 bg-white px-3 py-1 text-xs text-amber-950 underline disabled:opacity-50"
          onClick={() => void act("keep")}
        >
          この方の記録として残す
        </button>
        <button
          type="button"
          disabled={loading}
          className="min-h-10 rounded-lg border border-zinc-400 bg-zinc-50 px-3 py-1 text-xs text-zinc-800 disabled:opacity-50"
          onClick={() => void act("discard")}
        >
          外す
        </button>
      </div>
      {error && <p className="text-xs text-red-700">{error}</p>}
    </hgroup>
  );
}