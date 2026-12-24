"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

type Props = { reservationId: string; reservationLabel?: string };

export function UnlinkReservationButton({
  reservationId,
  reservationLabel,
}: Props) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function unlink() {
    if (
      !confirm(
        reservationLabel
          ? `この予約（${reservationLabel}）の紐付けを外しますか？`
          : "この予約の紐付けを外しますか？",
      )
    )
      return;
    setLoading(true);
    setError(null);
    const res = await fetch(`/api/reservations/${reservationId}/resolve`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "unlink" }),
    });
    const data = (await res.json()) as { error?: string };
    setLoading(false);
    if (!res.ok) {
      setError(data.error ?? "紐付けを外せませんでした");
      return;
    }
    router.push("/?notice=unlinked");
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
      {reservationLabel && (
        <span className="mt-1 block text-xs text-zinc-600">
          対象: {reservationLabel}
        </span>
      )}
      {error && (
        <span className="mt-1 block text-xs text-red-700">{error}</span>
      )}
    </p>
  );
}