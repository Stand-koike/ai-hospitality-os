import Link from "next/link";
import { notFound } from "next/navigation";
import { getFacilityToday } from "@/lib/brief/timezone";
import { buildGuestSummary } from "@/lib/guests/summary";
import { getCapturePromptForReservation } from "@/lib/repositories/capture-prompts";
import { dynamic } from "@/lib/route-segment-config";
import { CapturePromptBanner } from "./capture-prompt-banner";
import { PartyCompositionRead } from "./party-composition-read";
import { getPartyByReservationId } from "@/lib/repositories/party";
import { getStayByReservationId } from "@/lib/repositories/stays";
import { getGuestById } from "@/lib/repositories/guests";
import { GuestClientShell } from "./guest-client-shell";
import {
  guestCallName,
  proxyBookerLine,
} from "@/lib/guests/display-name";
import { isReturningGuest } from "@/lib/guests/repeat";
import { buildGuestKnowledge } from "@/lib/guests/knowledge";
import { KnowledgeAccordion } from "./knowledge-accordion";
import {
  buildStayHistory,
  countUnassignedRecords,
  nextReservation,
} from "@/lib/guests/stay-history";
import { StayHistoryList } from "./stay-history-list";
import { buildGuestAttention } from "@/lib/guests/attention";
import { GuestAttentionSection } from "./guest-attention-section";
import {
  returnLinkLabel,
  safeReturnPath,
  selfPath,
  withReturnPath,
} from "@/lib/return-path";
import { RepeatPrepSection } from "./repeat-prep-section";

export { dynamic };

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ from?: string }>;
};

export default async function GuestDetailPage({ params, searchParams }: Props) {
  const { id } = await params;
  const sp = await searchParams;
  const returnTo = safeReturnPath(sp.from);
  const self = selfPath(`/guests/${id}`, returnTo);
  const summary = buildGuestSummary(id);
  if (!summary) notFound();
  const guestRow = getGuestById(id);
  const current = summary.currentReservation;
  const partyRow =
    current?.id != null ? getPartyByReservationId(current.id) : null;
  const currentStay = current ? getStayByReservationId(current.id) : null;

  const today = getFacilityToday();
  const isRepeat = isReturningGuest(id);
  const knowledge = buildGuestKnowledge(id);
  const stayHistory = buildStayHistory(id, today);
  const next = nextReservation(id, today);
  const unassignedRecordCount = countUnassignedRecords(id);
  const attention = buildGuestAttention(id);

  let pendingPrompt: { id: string; promptKind: string } | null = null;
  if (current?.guestId && current.checkInDate === today) {
    const existing = getCapturePromptForReservation(
      id,
      current.id,
      "after_check_in",
      today,
    );
    if (existing?.status === "pending") {
      pendingPrompt = { id: existing.id, promptKind: existing.promptKind };
    }
  }

  const callName = guestCallName(id, current);
  const proxyLine = proxyBookerLine(current);

  return (
    <>
      <GuestClientShell />
    <main className="mx-auto max-w-2xl px-6 py-10">
      <Link
        href={returnTo ?? "/"}
        className="text-sm text-blue-700 underline"
      >
        {returnLinkLabel(returnTo, "← 今日のブリーフ")}
      </Link>
      <Link href="/guests" className="ml-4 text-sm text-blue-700 underline">
        お客様一覧
      </Link>

      <header className="mt-3">
        <p className="text-sm font-medium text-zinc-500">お客様情報（閲覧）</p>
        <div className="mt-1 flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-semibold">{callName}</h1>
          {isRepeat && (
            <span className="rounded bg-sky-800 px-2 py-0.5 text-sm font-semibold text-white">
              リピーター
            </span>
          )}
        </div>
        {proxyLine && (
          <p className="mt-1 text-sm text-zinc-600">{proxyLine}</p>
        )}
        {guestRow?.displayName &&
          guestRow.displayName.trim() !== summary.displayName.trim() && (
            <p className="mt-1 text-sm text-zinc-600">
              登録名: {guestRow.displayName}
            </p>
          )}
        <p className="mt-1 text-sm text-zinc-600">
          {summary.contactEmail ?? "—"} / {summary.contactPhone ?? "—"}
        </p>
        <Link
          href={withReturnPath(
            current
              ? `/guests/${id}/record?reservationId=${current.id}`
              : `/guests/${id}/record`,
            self,
          )}
          className="mt-4 inline-block rounded-lg bg-zinc-900 px-4 py-2 text-sm text-white touch-manipulation"
        >
          記録・編集する
        </Link>
      </header>

      {pendingPrompt && (
        <CapturePromptBanner prompt={pendingPrompt} guestId={id} />
      )}

      <GuestAttentionSection guestId={id} attention={attention} />

      <RepeatPrepSection guestId={id} reservationId={current?.id ?? null} />

      <section className="mt-4 rounded-xl border border-zinc-200 bg-white p-4">
        <h2 className="font-medium text-zinc-800">今回の滞在</h2>
        {current ? (
          <>
          <dl className="mt-3 space-y-1 text-sm text-zinc-700">
            <div>
              <dt className="inline text-zinc-500">日程: </dt>
              <dd className="inline">
                <Link
                  href={withReturnPath(
                    `/guests/${id}/stays/${current.id}`,
                    self,
                  )}
                  className="font-medium text-sky-900 underline"
                >
                  {current.checkInDate}
                </Link>
                {" – "}
                {current.checkOutDate}
              </dd>
            </div>
            <div>
              <dt className="inline text-zinc-500">目的: </dt>
              <dd className="inline font-medium text-zinc-900">
                {currentStay?.purpose?.trim() || "未記入"}
              </dd>
            </div>
            {summary.currentStayRoom && (
              <div>
                <dt className="inline text-zinc-500">部屋: </dt>
                <dd className="inline">{summary.currentStayRoom}</dd>
              </div>
            )}
            {current.source && (
              <div>
                <dt className="inline text-zinc-500">経路: </dt>
                <dd className="inline">{current.source}</dd>
              </div>
            )}
            {current.notes && (
              <div>
                <dt className="inline text-zinc-500">予約メモ: </dt>
                <dd className="inline">{current.notes}</dd>
              </div>
            )}
          </dl>
          <h3 className="mt-4 text-sm font-medium text-zinc-800">同行</h3>
          <PartyCompositionRead party={partyRow ?? null} />
          </>
        ) : (
          <p className="mt-2 text-sm text-zinc-500">紐付け済みの予約がありません。</p>
        )}
      </section>

      <section className="mt-4 rounded-xl border border-zinc-200 bg-white p-4">
        <h2 className="font-medium text-zinc-800">このお客様について</h2>
        <p className="mt-1 text-xs text-zinc-500">
          カテゴリと日付で折りたたんで整理します（注意・NG は上の赤枠に表示）。
        </p>
        <KnowledgeAccordion groups={knowledge} />
      </section>

      <section
        id="stay-history"
        className="mt-4 scroll-mt-4 rounded-xl border border-zinc-200 bg-white p-4"
      >
        <h2 className="font-medium text-zinc-800">滞在履歴</h2>
        <p className="mt-1 text-xs text-zinc-500">
          過ぎた滞在と今回の滞在です。日付を押すと、その滞在の記録だけを見られます。
        </p>
        <StayHistoryList guestId={id} rows={stayHistory} returnTo={self} />
        <p className="mt-3 text-sm">
          <Link
            href={withReturnPath(`/guests/${id}/timeline`, self)}
            className="text-blue-700 underline"
          >
            すべてのメモ・記録を見る
          </Link>
          {unassignedRecordCount > 0 && (
            <span className="ml-2 text-xs text-zinc-500">
              滞在に紐付かないメモ・記録 {unassignedRecordCount} 件
            </span>
          )}
        </p>
      </section>

      {next && (
        <section className="mt-4 rounded-xl border border-zinc-200 bg-white p-4">
          <h2 className="font-medium text-zinc-800">次の予約</h2>
          <p className="mt-2 text-sm text-zinc-700">
            {next.checkInDate} – {next.checkOutDate}
          </p>
        </section>
      )}
    </main>
    </>
  );
}