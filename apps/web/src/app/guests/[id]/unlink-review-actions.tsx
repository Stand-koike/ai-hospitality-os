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
    <hgroup className="mt-1">
      <button
        type="button"
        disabled={loading}
        className="text-xs text-amber-900 underline disabled:opacity-50"
        onClick={() => {
          const keep = confirm(
            `「${summary.slice(0, 40)}」\nこの方の記録として残しますか？\n「OK」=残す（管理者のみ） /「キャンセル」=外す`,
          );
          void act(keep ? "keep" : "discard");
        }}
      >
        この方の記録として残す / 外す
      </button>
      {error && <p className="mt-1 text-xs text-red-700">{error}</p>}
    </hgroup>
  );
}