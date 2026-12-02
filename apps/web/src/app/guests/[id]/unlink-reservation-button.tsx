"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

type Props = { reservationId: string };

export function UnlinkReservationButton({ reservationId }: Props) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function unlink() {
    if (!confirm("この予約の紐付けを外しますか？")) return;
    setLoading(true);
    setError(null);
    const res = await fetch(`/api/reservations/${reservationId}/resolve`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "unlink" }),
    });
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    setLoading(false);
    if (!res.ok) {
      setError(data.error ?? "解除できませんでした");
      return;
    }
    router.push(`/?notice=unlinked`);
    router.refresh();
  }

  return (
    <div className="mt-2">
      <button
        type="button"
        disabled={loading}
        onClick={() => void unlink()}
        className="min-h-11 rounded-lg border border-amber-400 px-4 py-2 text-sm text-amber-950 disabled:opacity-50"
      >
        {loading ? "処理中…" : "紐付けを外す"}
      </button>
      {error && (
        <p className="mt-2 text-sm text-red-700" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}