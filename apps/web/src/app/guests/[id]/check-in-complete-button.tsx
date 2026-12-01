"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function CheckInCompleteButton({
  reservationId,
}: {
  reservationId: string;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function complete() {
    setLoading(true);
    setError(null);
    const res = await fetch(`/api/reservations/${reservationId}/check-in-complete`, {
      method: "POST",
    });
    const data = await res.json();
    setLoading(false);
    if (!res.ok) {
      setError(data.error ?? "処理に失敗しました");
      return;
    }
    router.refresh();
  }

  return (
    <div className="mt-3">
      <button
        type="button"
        disabled={loading}
        onClick={complete}
        className="rounded-lg bg-emerald-800 px-4 py-2 text-sm text-white disabled:opacity-50"
      >
        {loading ? "処理中…" : "チェックイン完了"}
      </button>
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  );
}