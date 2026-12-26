"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { matchReasonLabel, type RepeatMatchReason } from "@/lib/recognition/match-reasons";
import type { RepeatMatchFacts } from "@/lib/recognition/match-facts";
import { repeatMatchBannerHeadline } from "@/lib/recognition/match-headline";

type Props = {
  reservationId: string;
  bookerName: string;
  candidateGuestId: string;
  candidateName: string;
  reasons: RepeatMatchReason[];
  requireDeliberateConfirm: boolean;
  riskLine: string | null;
  facts: RepeatMatchFacts;
  isProxy: boolean;
  sameNameDuplicate?: boolean;
  /** 「あとで」で戻る先（来た場所） */
  returnTo?: string | null;
};

export function RepeatMatchBanner(props: Props) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [ackRisk, setAckRisk] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const headline = repeatMatchBannerHeadline({
    candidateName: props.candidateName,
    reasons: props.reasons,
    factsHeadline: props.facts.headline,
    bookerName: props.bookerName,
    proxyStayGuestName: props.isProxy ? props.candidateName : null,
  });

  const needsConfirm =
    props.requireDeliberateConfirm || Boolean(props.sameNameDuplicate);

  async function sameGuest() {
    if (needsConfirm && !ackRisk) return;
    setLoading(true);
    const riskRes = await fetch(
      `/api/reservations/${props.reservationId}/link-risk?guestId=${props.candidateGuestId}`,
    );
    const riskData = (await riskRes.json()) as { riskId?: string };
    const riskToken = riskData.riskId;
    const res = await fetch(`/api/reservations/${props.reservationId}/resolve`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "link",
        guestId: props.candidateGuestId,
        recognition: "confirmed_same",
        riskToken,
      }),
    });
    setLoading(false);
    if (!res.ok) return;
    const data = (await res.json()) as { guestId: string };
    router.push(
      `/guests/${data.guestId}?linked=1&reservationId=${props.reservationId}`,
    );
    router.refresh();
  }

  async function differentGuest() {
    setLoading(true);
    await fetch(`/api/reservations/${props.reservationId}/resolve`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "different" }),
    });
    setLoading(false);
    router.push(
      `/resolution/${props.reservationId}?different=1&reservationId=${props.reservationId}`,
    );
    router.refresh();
  }

  return (
    <section className="mt-4 rounded-xl border border-sky-200 bg-sky-50 p-4 text-sm text-sky-950">
      <p className="text-base font-medium">{headline}</p>
      <p className="mt-1 text-xs">
        予約名「{props.bookerName}」· {props.reasons.map(matchReasonLabel).join(" · ")}
      </p>
      {props.riskLine && (
        <p className="mt-2 rounded border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-950">
          {props.riskLine}
        </p>
      )}
      <ul className="mt-2 space-y-1 text-xs text-zinc-700">
        {props.facts.lastStayCheckOut && (
          <li>前回のご退館: {props.facts.lastStayCheckOut}</li>
        )}
        {props.facts.lastRoomLabel && <li>前回のお部屋: {props.facts.lastRoomLabel}</li>}
        {props.facts.partySize && <li>今回の人数: {props.facts.partySize}</li>}
      </ul>

      {!showConfirm ? (
        <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
          <button
            type="button"
            disabled={loading}
            onClick={() =>
              needsConfirm ? setShowConfirm(true) : void sameGuest()
            }
            className="min-h-11 rounded-lg bg-sky-900 px-5 py-2 text-sm text-white disabled:opacity-50"
          >
            同じ方
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={differentGuest}
            className="min-h-11 rounded-lg border-2 border-sky-800 bg-white px-5 py-2 text-sm text-sky-900 disabled:opacity-50"
          >
            別の方
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={async () => {
            await fetch(`/api/reservations/${props.reservationId}/resolve`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ action: "defer" }),
            });
            router.push(props.returnTo ?? "/");
          }}
            className="min-h-11 rounded-lg border border-zinc-300 px-5 py-2 text-sm"
          >
            あとで（先輩に確認）
          </button>
        </div>
      ) : (
        <div className="mt-4 rounded-lg border border-amber-300 bg-white p-3 text-xs">
          <p className="font-medium">慎重確認</p>
          <p className="mt-1">
            {props.sameNameDuplicate
              ? "同じお名前の登録が複数あります。候補カードの滞在・連絡先を見比べてから紐付けてください。"
              : (props.riskLine ??
                "念のため、候補の滞在・連絡先を見比べてから紐付けてください。")}
          </p>
          <label className="mt-2 flex gap-2">
            <input
              type="checkbox"
              className="mt-0.5 size-11 shrink-0"
              checked={ackRisk}
              onChange={(e) => setAckRisk(e.target.checked)}
            />
            同一人物であると確認した
          </label>
          <h3 className="mt-3 flex flex-wrap gap-2 text-sm">
            <button
              type="button"
              disabled={loading || !ackRisk}
              onClick={sameGuest}
              className="min-h-11 rounded-lg bg-sky-900 px-5 py-2 text-white disabled:opacity-40"
            >
              この内容で紐付ける
            </button>
            <button
              type="button"
              onClick={() => setShowConfirm(false)}
              className="min-h-11 rounded-lg border px-4 py-2"
            >
              戻る
            </button>
          </h3>
        </div>
      )}
    </section>
  );
}