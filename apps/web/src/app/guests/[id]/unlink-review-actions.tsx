"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

type Props = {
  guestId: string;
  momentId: string;
  summary: string;
};

export function UnlinkReviewActions({ guestId, momentId, summary }: Props) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function act(action: "keep" | "discard") {
    setLoading(true);
    await fetch(`/api/guests/${guestId}/moments/${momentId}/unlink-review`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    setLoading(false);
    router.refresh();
  }

  return (
    <button
      type="button"
      disabled={loading}
      className="mt-1 text-xs text-amber-900 underline disabled:opacity-50"
      onClick={() => {
        const keep = confirm(
          `「${summary.slice(0, 40)}」\nこの方の記録として残しますか？\n「OK」=残す /「キャンセル」=外す`,
        );
        void act(keep ? "keep" : "discard");
      }}
    >
      この方の記録として残す / 外す
    </button>
  );
}