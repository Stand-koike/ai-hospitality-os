"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

const UNDO_MS = 6000;

export function GuestUndoToast() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const linked = searchParams.get("linked") === "1";
  const different = searchParams.get("different") === "1";
  const reservationId = searchParams.get("reservationId");
  const [visible, setVisible] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if ((linked || different) && reservationId) {
      setVisible(true);
      const t = setTimeout(() => setVisible(false), UNDO_MS);
      return () => clearTimeout(t);
    }
    setVisible(false);
  }, [linked, different, reservationId]);

  if (!visible || !reservationId) return null;

  async function undo() {
    setLoading(true);
    const action = different ? "undo_different" : "unlink";
    await fetch(`/api/reservations/${reservationId}/resolve`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    setLoading(false);
    setVisible(false);
    router.replace(pathname);
    router.refresh();
  }

  return (
    <div
      role="status"
      className="fixed bottom-4 left-1/2 z-50 w-[min(24rem,calc(100%-2rem))] -translate-x-1/2 rounded-xl border border-zinc-300 bg-zinc-900 px-4 py-3 text-sm text-white shadow-lg"
    >
      <p>
        {different
          ? "「別の方」の判断を取り消しますか？"
          : "紐付けを取り消しますか？"}
      </p>
      <button
        type="button"
        disabled={loading}
        onClick={() => void undo()}
        className="mt-2 min-h-11 rounded-lg bg-white px-4 py-2 text-zinc-900 disabled:opacity-50"
      >
        {loading ? "処理中…" : "取り消す（Undo）"}
      </button>
    </div>
  );
}