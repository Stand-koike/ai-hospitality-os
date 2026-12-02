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

  const confirmLabel =
    props.mode === "create"
      ? `「${props.bookerName}」を新規 Guest として作成し、この予約に紐付けます。よろしいですか？`
      : `予約「${props.bookerName}」を既存 Guest「${props.guestDisplayName}」に紐付けます。同じお客様であることを確認しましたか？`;

  async function execute() {
    setLoading(true);
    setError(null);
    const body =
      props.mode === "create"
        ? { action: "create" }
        : {
            action: "link",
            guestId: props.guestId,
            confirmedRisk:
              props.mode === "link" && props.requireDeliberateConfirm
                ? riskAck
                : undefined,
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
            : "この Guest に紐付け…"}
        </button>
      ) : (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950">
          <p className="font-medium">確認</p>
          <p className="mt-1">{confirmLabel}</p>
          {props.mode === "link" && props.requireDeliberateConfirm && (
            <label className="mt-2 flex min-h-11 items-center gap-2">
              <input
                type="checkbox"
                className="h-6 w-6"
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
                loading ||
                (props.mode === "link" &&
                  props.requireDeliberateConfirm &&
                  !riskAck)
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