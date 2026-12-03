"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
type Props =
  | {
      reservationId: string;
      mode: "link";
      guestId: string;
      guestDisplayName: string;
      bookerName: string;
      requireDeliberateConfirm?: boolean;
      duplicateHint?: string | null;
      safetyPeerWarning?: string | null;
    }
  | {
      reservationId: string;
      mode: "create";
      bookerName: string;
    };

export function ResolutionActions(props: Props) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [riskAck, setRiskAck] = useState(false);

  const duplicateHint =
    props.mode === "link" ? props.duplicateHint : null;

  const confirmLabel =
    props.mode === "create"
      ? `「${props.bookerName}」を新規のお客様として作成し、この予約に紐付けます。よろしいですか？`
      : `予約「${props.bookerName}」を既存のお客様「${props.guestDisplayName}」に紐付けます。同じ方であることを確認しましたか？`;

  async function execute() {
    setLoading(true);
    setError(null);
    let token: string | undefined;
    if (props.mode === "link") {
      const riskRes = await fetch(
        `/api/reservations/${props.reservationId}/link-risk?guestId=${props.guestId}`,
      );
      const riskData = (await riskRes.json()) as { riskId?: string; error?: string };
      if (!riskRes.ok) {
        setError(riskData.error ?? "確認トークンを取得できませんでした");
        setLoading(false);
        setPending(false);
        return;
      }
      token = riskData.riskId;
    }
    const body =
      props.mode === "create"
        ? { action: "create" }
        : {
            action: "link",
            guestId: props.guestId,
            riskToken: token,
          };
    const res = await fetch(`/api/reservations/${props.reservationId}/resolve`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    setLoading(false);
    setPending(false);
    if (!res.ok) {
      setError(data.error ?? "失敗しました");
      return;
    }
    router.push(
      `/guests/${data.guestId}?linked=1&reservationId=${props.reservationId}`,
    );
    router.refresh();
  }

  return (
    <div className="mt-2">
      {!pending ? (
        <button
          type="button"
          disabled={loading}
          onClick={() => setPending(true)}
          className="rounded-lg bg-zinc-900 px-3 py-1.5 text-xs text-white disabled:opacity-40"
        >
          {props.mode === "create"
            ? "新規作成して紐付け…"
            : "このお客様に紐付け…"}
        </button>
      ) : (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950">
          <p className="font-medium">確認</p>
          <p className="mt-1">{confirmLabel}</p>
          {props.mode === "link" && props.safetyPeerWarning && (
            <p className="mt-2 text-red-900">{props.safetyPeerWarning}</p>
          )}
          {duplicateHint && (
            <p className="mt-2 rounded border border-red-200 bg-red-50 px-2 py-1 text-red-900">
              {duplicateHint}
            </p>
          )}
          {props.mode === "link" && (
            <label className="mt-2 flex min-h-11 items-center gap-2">
              <input
                type="checkbox"
                className="size-11 shrink-0"
                checked={riskAck}
                onChange={(e) => setRiskAck(e.target.checked)}
              />
              同一人物であると確認した
            </label>
          )}
          <div className="mt-2 flex flex-wrap gap-2">
            <button
              type="button"
              disabled={
                loading || (props.mode === "link" && !riskAck)
              }
              onClick={execute}
              className="rounded bg-zinc-900 px-3 py-1 text-white disabled:opacity-40"
            >
              {loading ? "処理中…" : "はい、紐付けする"}
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={() => setPending(false)}
              className="rounded border border-zinc-300 px-3 py-1"
            >
              キャンセル
            </button>
          </div>
        </div>
      )}
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  );
}