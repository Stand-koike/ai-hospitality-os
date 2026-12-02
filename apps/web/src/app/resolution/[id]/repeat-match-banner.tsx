"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { matchReasonLabel, type RepeatMatchReason } from "@/lib/recognition/match-reasons";

type Props = {
  reservationId: string;
  bookerName: string;
  candidateGuestId: string;
  candidateName: string;
  reasons: RepeatMatchReason[];
};

export function RepeatMatchBanner(props: Props) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function sameGuest() {
    setLoading(true);
    const res = await fetch(`/api/reservations/${props.reservationId}/resolve`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "link",
        guestId: props.candidateGuestId,
        recognition: "confirmed_same",
      }),
    });
    setLoading(false);
    if (!res.ok) return;
    const data = (await res.json()) as { guestId: string };
    router.push(`/guests/${data.guestId}`);
    router.refresh();
  }

  async function differentGuest() {
    setLoading(true);
    const res = await fetch(`/api/reservations/${props.reservationId}/resolve`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "different" }),
    });
    setLoading(false);
    if (!res.ok) return;
    router.refresh();
  }

  return (
    <section className="mt-4 rounded-xl border border-sky-200 bg-sky-50 p-4 text-sm text-sky-950">
      <p className="font-medium">
        前回いらした　<strong>{props.candidateName}</strong>様かもしれません
      </p>
      <p className="mt-1 text-xs">
        予約名「{props.bookerName}」との一致理由:{" "}
        {props.reasons.map(matchReasonLabel).join(" · ")}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          disabled={loading}
          onClick={sameGuest}
          className="rounded-lg bg-sky-900 px-4 py-2 text-xs text-white disabled:opacity-50"
        >
          同じ方
        </button>
        <button
          type="button"
          disabled={loading}
          onClick={differentGuest}
          className="rounded-lg border border-sky-700 px-4 py-2 text-xs text-sky-900 disabled:opacity-50"
        >
          別の方
        </button>
      </div>
    </section>
  );
}