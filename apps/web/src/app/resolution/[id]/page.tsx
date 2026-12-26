import Link from "next/link";
import { notFound } from "next/navigation";
import { matchReasonLabel } from "@/lib/recognition/match-reasons";
import { buildRepeatMatchFacts } from "@/lib/recognition/match-facts";
import { bestRepeatMatchCandidate } from "@/lib/recognition/match-score";
import { getRepeatMatchForReservation, syncRepeatMatchSuggestion } from "@/lib/repositories/repeat-match";
import { findRichCandidates } from "@/lib/resolution/candidates";
import { findSimilarNameWarnings } from "@/lib/resolution/name-warnings";
import {
  nameWarningsSectionTitle,
  partitionNameWarnings,
} from "@/lib/resolution/warning-display";
import { isProxyReservation } from "@/lib/guests/display-name";
import {
  preferPrimaryDuplicateGuestId,
  resolutionSameNameWarningLine,
  safetyPeerWarningForLink,
} from "@/lib/resolution/duplicate-guest-hints";
import { candidateCardExtras } from "@/lib/resolution/candidate-card-meta";
import { formatFacilityDateTime } from "@/lib/time/format-facility";
import { getReservationById } from "@/lib/repositories/reservations";
import { dynamic } from "@/lib/route-segment-config";
import { listDecisionLogForReservation } from "@/lib/repositories/decision-log";
import { DecisionLogFold } from "./decision-log-fold";
import { ResolutionActions } from "./resolution-actions";
import { RepeatMatchBanner } from "./repeat-match-banner";
import { ResolutionClientShell } from "./resolution-client-shell";
import {
  returnLinkLabel,
  safeReturnPath,
  withReturnPath,
} from "@/lib/return-path";

export { dynamic };

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ from?: string }>;
};

export default async function ResolutionDetailPage({
  params,
  searchParams,
}: Props) {
  const { id } = await params;
  const sp = await searchParams;
  const returnTo = safeReturnPath(sp.from);
  const reservation = getReservationById(id);
  if (!reservation) notFound();

  if (reservation.guestResolutionStatus === "linked" && reservation.guestId) {
    return (
      <main className="mx-auto max-w-2xl px-6 py-10">
        <Link
          href={returnTo ?? "/resolution"}
          className="text-sm text-blue-700 underline"
        >
          {returnLinkLabel(returnTo, "← 未解決一覧")}
        </Link>
        <p className="mt-3 text-sm text-zinc-600">この予約は紐付け済みです。</p>
        <Link
          href={withReturnPath(`/guests/${reservation.guestId}`, returnTo)}
          className="mt-4 inline-block text-blue-700 underline"
        >
          お客様情報を見る
        </Link>
      </main>
    );
  }

  syncRepeatMatchSuggestion(id);
  const stored = getRepeatMatchForReservation(id);
  const candidates = findRichCandidates(reservation);
  const primaryGuestId = preferPrimaryDuplicateGuestId(
    reservation.bookerName,
    candidates.map((c) => c.guestId),
    reservation.guestNameKana,
  );
  const sameNameWarn = resolutionSameNameWarningLine(
    reservation.bookerName,
    candidates.map((c) => c.guestId),
  );
  const nameWarnings = findSimilarNameWarnings(
    reservation.bookerName,
    reservation.contactEmail,
    reservation.contactPhone,
    [],
    reservation.guestNameKana,
  );

  return (
    <>
    <ResolutionClientShell />
    <main className="mx-auto max-w-3xl px-6 py-10">
      <Link
        href={returnTo ?? "/resolution"}
        className="text-sm text-blue-700 underline"
      >
        {returnLinkLabel(returnTo, "← 未解決一覧")}
      </Link>
      <h1 className="mt-3 text-2xl font-semibold">同一人物の確認</h1>
      <section className="mt-4 rounded-xl border border-zinc-200 bg-white p-4 text-sm">
        <h2 className="font-medium">予約</h2>
        <dl className="mt-2 grid gap-1 text-zinc-700">
          <div>
            <dt className="inline text-zinc-500">氏名: </dt>
            <dd className="inline">{reservation.bookerName}</dd>
          </div>
          <div>
            <dt className="inline text-zinc-500">日程: </dt>
            <dd className="inline">
              {reservation.checkInDate} – {reservation.checkOutDate}
            </dd>
          </div>
          <div>
            <dt className="inline text-zinc-500">連絡先: </dt>
            <dd className="inline">
              {reservation.contactEmail ?? "—"} / {reservation.contactPhone ?? "—"}
            </dd>
          </div>
          <div>
            <dt className="inline text-zinc-500">予約番号: </dt>
            <dd className="inline">{reservation.externalReservationId}</dd>
          </div>
          <div>
            <dt className="inline text-zinc-500">チャネル: </dt>
            <dd className="inline">{reservation.source ?? "（未記載）"}</dd>
          </div>
          <div>
            <dt className="inline text-zinc-500">予約メモ: </dt>
            <dd className="inline whitespace-pre-wrap">
              {reservation.notes?.trim() ? reservation.notes : "（なし）"}
            </dd>
          </div>
        </dl>
      </section>
      {stored?.status === "pending" && (() => {
        const linkGuestId =
          primaryGuestId ?? stored.candidateGuestId;
        const top =
          candidates.find((c) => c.guestId === linkGuestId) ??
          bestRepeatMatchCandidate(reservation);
        if (!top) return null;
        return (
          <RepeatMatchBanner
            reservationId={id}
            bookerName={reservation.bookerName}
            candidateGuestId={linkGuestId}
            candidateName={top.displayName}
            reasons={stored.reasons}
            requireDeliberateConfirm={top.requireDeliberateConfirm}
            riskLine={top.riskLine}
            facts={buildRepeatMatchFacts(stored.candidateGuestId, id)}
            isProxy={isProxyReservation(reservation)}
            sameNameDuplicate={Boolean(sameNameWarn)}
            returnTo={returnTo}
          />
        );
      })()}
      {stored?.status === "confirmed_different" && stored.decidedAt && (
        <p className="mt-4 text-sm text-zinc-600">
          別の方として記録済み（{stored.decidedBy} ·{" "}
          {formatFacilityDateTime(stored.decidedAt)}）
        </p>
      )}
      {nameWarnings.length > 0 &&
        (() => {
          const warnForUi =
            sameNameWarn && !sameNameWarn.includes("連絡先が異なる")
              ? nameWarnings.filter(
                  (w) => w.reason !== "contact_match_different_name",
                )
              : nameWarnings;
          const { dangerLines, similarGroups } =
            partitionNameWarnings(warnForUi);
          const title = nameWarningsSectionTitle(nameWarnings);
          return (
            <>
              {dangerLines.length > 0 && (
                <section className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-950">
                  <h2 className="font-medium">{title}</h2>
                  <ul className="mt-2 space-y-2">
                    {dangerLines.map((line) =>
                      line.kind === "collapsed" ? (
                        <li key={`c-${line.displayName}`}>
                          <strong>{line.displayName}</strong> — 同じお名前が{" "}
                          {line.count} 件あります。{line.detail}
                        </li>
                      ) : (
                        <li key={line.warning.guestId}>
                          <strong>{line.warning.displayName}</strong> —{" "}
                          {line.warning.detail}
                        </li>
                      ),
                    )}
                  </ul>
                </section>
              )}
              {similarGroups.length > 0 && (
                <section className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
                  <h2 className="font-medium">
                    {dangerLines.length > 0
                      ? "同姓同名・表記ゆれ"
                      : nameWarningsSectionTitle(nameWarnings)}
                  </h2>
                  <ul className="mt-2 space-y-2">
                    {similarGroups.map((g) => (
                      <li key={g.displayName}>
                        <strong>{g.displayName}</strong>
                        {g.count > 1
                          ? ` — 同姓同名の候補が ${g.count} 件あります。${g.detail}`
                          : ` — ${g.detail}`}
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </>
          );
        })()}
      {sameNameWarn && (
        <p className="mt-4 rounded border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-950">
          {sameNameWarn}
        </p>
      )}
      <section className="mt-6">
        <h2 className="font-medium">候補のお客様（{candidates.length} 件）</h2>
        {candidates.length === 0 ? (
          <p className="mt-2 text-sm text-zinc-500">
            候補がありません。新規のお客様として登録してください。
          </p>
        ) : (
          <ul className="mt-3 space-y-2">
            {candidates.map((c) => (
              <li
                key={c.guestId}
                className="rounded-lg border border-zinc-200 bg-white px-4 py-3 text-sm"
              >
                <p className="font-medium">{c.displayName}</p>
                {(() => {
                  const extra = candidateCardExtras(reservation, c.guestId);
                  return (
                    <>
                      <p className="text-xs text-zinc-600">{extra.stayLine}</p>
                      {extra.contactLine && (
                        <p className="mt-1 text-xs text-red-800">
                          {extra.contactLine}
                        </p>
                      )}
                      {extra.distinguishLine && (
                        <p className="mt-1 text-xs text-violet-900">
                          {extra.distinguishLine}
                        </p>
                      )}
                    </>
                  );
                })()}
                {primaryGuestId === c.guestId && candidates.length > 1 && (
                  <p className="mt-1 text-xs text-emerald-900">
                    紐付け先の候補（記録・更新が手厚い方）
                  </p>
                )}
                <p className="mt-1 text-xs text-amber-800">
                  {c.reasons.map(matchReasonLabel).join(" · ")}
                </p>
                <ResolutionActions
                  reservationId={id}
                  mode="link"
                  guestId={c.guestId}
                  guestDisplayName={c.displayName}
                  bookerName={reservation.bookerName}
                  requireDeliberateConfirm={c.requireDeliberateConfirm}
                  safetyPeerWarning={safetyPeerWarningForLink(
                    c.guestId,
                    candidates.map((x) => x.guestId),
                  )}
                />
              </li>
            ))}
          </ul>
        )}
        <div className="mt-6 rounded-lg border border-dashed border-zinc-300 p-4">
          <p className="text-sm font-medium">新規のお客様として登録</p>
          <p className="mt-1 text-xs text-zinc-500">
            予約名・連絡先でお客様を作成し紐付けます。
          </p>
          <ResolutionActions
            reservationId={id}
            mode="create"
            bookerName={reservation.bookerName}
          />
        </div>
      </section>
      <DecisionLogFold
        rows={listDecisionLogForReservation(id).map((r) => ({
          id: r.id,
          action: r.action,
          decidedBy: r.decidedBy,
          decidedAt: r.decidedAt,
        }))}
      />
    </main>
    </>
  );
}
