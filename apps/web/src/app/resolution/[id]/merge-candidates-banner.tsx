"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

type Props = {
  reservationId: string;
  keepGuestId: string;
  mergeGuestId: string;
  keepName: string;
  mergeName: string;
};

export function MergeCandidatesBanner(props: Props) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function merge() {
    if (
      !confirm(
        `「${props.mergeName}」を「${props.keepName}」にまとめます。履歴に残ります。よろしいですか？`,
      )
    ) {
      return;
    }
    setLoading(true);
    setError(null);
    const res = await fetch("/api/guests/merge", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        keepGuestId: props.keepGuestId,
        mergeGuestId: props.mergeGuestId,
        reservationId: props.reservationId,
      }),
    });
    const data = await res.json();
    setLoading(false);
    if (!res.ok) {
      setError(data.error ?? "統合に失敗しました");
      return;
    }
    router.refresh();
  }

  return (
    <div className="mt-4 rounded-xl border border-violet-200 bg-violet-50 px-4 py-3 text-sm">
      <p className="font-medium text-violet-950">
        この2件を同じ方としてまとめる
      </p>
      <p className="mt-1 text-xs text-violet-900">
        {props.mergeName} → {props.keepName}（判断履歴に記録されます）
      </p>
      <button
        type="button"
        disabled={loading}
        onClick={() => void merge()}
        className="mt-2 min-h-11 rounded-lg bg-violet-900 px-4 py-2 text-white disabled:opacity-50"
      >
        {loading ? "処理中…" : "まとめる"}
      </button>
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  );
}