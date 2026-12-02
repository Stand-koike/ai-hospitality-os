"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

type Props = { reservationId: string };

export function UnlinkReservationButton({ reservationId }: Props) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function unlink() {
    const actorName = prompt(
      "紐付けを外す判断者名（共有 PIN の場合は必須）",
    )?.trim();
    if (!actorName) return;
    if (!confirm("この予約の紐付けを外しますか？")) return;
    setLoading(true);
    await fetch(`/api/reservations/${reservationId}/resolve`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "unlink", actorName }),
    });
    setLoading(false);
    router.refresh();
  }

  return (
    <button
      type="button"
      disabled={loading}
      onClick={() => void unlink()}
      className="mt-2 min-h-11 rounded-lg border border-amber-400 px-4 py-2 text-sm text-amber-950"
    >
      {loading ? "処理中…" : "紐付けを外す"}
    </button>
  );
}