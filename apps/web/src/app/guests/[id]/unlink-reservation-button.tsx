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
    const data = (await res.json()) as {
      error?: string;
      guestId?: string;
      reviewCount?: number;
    };
    setLoading(false);
    if (!res.ok) {
      setError(data.error ?? "紐付けを外せませんでした");
      return;
    }
    const q = new URLSearchParams({ notice: "unlinked" });
    if (data.guestId) q.set("guestId", data.guestId);
    if (data.reviewCount != null && data.reviewCount > 0) {
      q.set("review", String(data.reviewCount));
    }
    router.push(`/?${q.toString()}`);
    router.refresh();
  }

  return (
    <p className="mt-2">
      <button
        type="button"
        disabled={loading}
        className="text-sm text-amber-900 underline disabled:opacity-50"
        onClick={() => void unlink()}
      >
        {loading ? "処理中…" : "紐付けを外す"}
      </button>
      {error && (
        <span className="mt-1 block text-xs text-red-700">{error}</span>
      )}
    </p>
  );
}