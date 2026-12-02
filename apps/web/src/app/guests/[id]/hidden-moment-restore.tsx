"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

type Props = {
  guestId: string;
  momentId: string;
  summary: string;
};

export function HiddenMomentRestore({ guestId, momentId, summary }: Props) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function restore() {
    setLoading(true);
    const res = await fetch(
      `/api/guests/${guestId}/moments/${momentId}/unlink-review`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "restore" }),
      },
    );
    setLoading(false);
    if (res.ok) router.refresh();
  }

  return (
    <p className="mt-2 text-xs text-zinc-600">
      記録を非表示にしました: {summary.slice(0, 48)}
      <button
        type="button"
        disabled={loading}
        onClick={() => void restore()}
        className="ml-2 min-h-11 text-amber-900 underline disabled:opacity-50"
      >
        元に戻す
      </button>
    </p>
  );
}