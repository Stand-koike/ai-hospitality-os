import Link from "next/link";
import type { ReactNode } from "react";
import type { GuestAttention } from "@/lib/guests/attention";

export function GuestAttentionSection({
  guestId,
  attention,
}: {
  guestId: string;
  attention: GuestAttention;
}) {
  return (
    <section className="mt-4 rounded-xl border-2 border-red-200 bg-red-50/60 p-4">
      <AttentionHeader guestId={guestId} hasAny={attention.hasAny} />
      {!attention.hasAny ? (
        <p className="mt-2 text-sm text-zinc-700">
          食べられない・避けたいものはまだ確認できていません（NG
          がないと決まったわけではありません）。食事以外の注意・NG
          の記録もまだありません。
        </p>
      ) : (
        <div className="mt-3 space-y-4 text-sm">
          {attention.avoidUnconfirmed && (
            <p className="text-sm text-zinc-700">
              食べられない・避けたいもの: 未確認（まだ登録がありません。NG
              がないと決まったわけではありません）
            </p>
          )}
          {attention.food.length > 0 && (
            <AttentionSubsection title="食べられない・避けたいもの">
              <ul className="space-y-2">
                {attention.food.map((item) => (
                  <li
                    key={item.id}
                    className="rounded-md border border-red-100 bg-white px-3 py-2 text-red-950"
                  >
                    <span className="font-medium">
                      {item.allergyConfirmed ? "確認済" : "未確認"}
                    </span>
                    <span className="ml-2">{item.label}</span>
                    {item.subjectWho && item.subjectWho !== "本人" && (
                      <span className="ml-1 text-zinc-600">
                        （{item.subjectWho}）
                      </span>
                    )}
                    {item.sourceCategoryLabel && (
                      <span className="ml-1 text-xs text-zinc-600">
                        （「{item.sourceCategoryLabel}」の記録）
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </AttentionSubsection>
          )}
          {attention.caution.length > 0 && (
            <AttentionSubsection title="その他の注意・NG">
              <ul className="space-y-2">
                {attention.caution.map((item) => (
                  <li
                    key={item.id}
                    className="rounded-md border border-red-100 bg-white px-3 py-2 text-red-950"
                  >
                    <p className="font-medium">{item.summary}</p>
                    <p className="mt-0.5 text-[11px] text-zinc-500">
                      {item.recordedOn}
                      {item.createdBy ? ` · ${item.createdBy}` : ""}
                    </p>
                  </li>
                ))}
              </ul>
            </AttentionSubsection>
          )}
          {attention.meta.length > 0 && (
            <ul className="space-y-1 text-xs text-amber-950">
              {attention.meta.map((m) => (
                <li key={m.id}>{m.text}</li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}

function AttentionHeader({
  guestId,
  hasAny,
}: {
  guestId: string;
  hasAny: boolean;
}) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-2">
      <h2 className="font-semibold text-red-950">
        配慮・注意（認識しておくこと）
      </h2>
      <Link
        href={`/guests/${guestId}/record`}
        className="text-xs font-medium text-red-900 underline"
      >
        {hasAny ? "更新する" : "登録する"}
      </Link>
    </div>
  );
}

function AttentionSubsection({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <div>
      <h3 className="text-xs font-semibold tracking-wide text-red-900/80">
        {title}
      </h3>
      <div className="mt-1.5">{children}</div>
    </div>
  );
}