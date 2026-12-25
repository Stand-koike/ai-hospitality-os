"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import type { TodaysBrief } from "@/lib/brief/today";
import { splitRepeatRows } from "@/lib/brief/sort-rows";
import type { GuestSearchResult } from "@/lib/guests/search";
import type { InHouseGuestRow } from "@/lib/in-house/types";
import {
  AvoidUnconfirmedNotice,
  BriefList,
  IdentityCheckPanel,
  RecognitionMetricsPanel,
} from "./brief-section";
import { withReturnPath } from "@/lib/return-path";
import { GuestSearch } from "./guest-search";
import { ReservationView, type ReservationViewRow } from "./reservation-view";
import { StaffLogoutButton } from "./staff-logout-button";
import {
  DEFAULT_TOP_SECTION_ID,
  TOP_SECTION_DEFS,
  isTopSectionId,
  topSectionDef,
  type TopSectionId,
} from "./top-sections";

export type TodaysUnresolvedRow = {
  id: string;
  bookerName: string;
  checkInDate: string;
  checkOutDate: string;
  externalReservationId: string;
};

type TopShellProps = {
  brief: TodaysBrief;
  initialSection: TopSectionId;
  /** URL の view=full（スマホで全画面表示から始めるか） */
  initialFull: boolean;
  inHouseRows: InHouseGuestRow[];
  guestResults: GuestSearchResult[];
  guestQuery: string;
  guestTotal: number;
  reservationRows: ReservationViewRow[];
  todaysUnresolved: TodaysUnresolvedRow[];
  notice?: string;
};

type SectionMeta = {
  /** 見出し直下の1行ステータス */
  status: string;
  /** 要対応ドットを出すかどうか */
  needsAttention: boolean;
};

function sectionMeta(
  id: TopSectionId,
  props: TopShellProps,
): SectionMeta {
  const { brief } = props;
  switch (id) {
    case "todays-inn": {
      return {
        status:
          brief.arrivals.length > 0
            ? `本日の到着 ${brief.arrivals.length} 組`
            : "本日の到着はありません",
        needsAttention:
          brief.identityCheckCount > 0 ||
          brief.avoidUnconfirmedNames.length > 0,
      };
    }
    case "todays-out":
      return {
        status:
          brief.departures.length > 0
            ? `本日の出発 ${brief.departures.length} 組`
            : "本日の出発はありません",
        needsAttention: false,
      };
    case "stay-now":
      return {
        status:
          brief.inHouseCount > 0
            ? `滞在中 ${brief.inHouseCount} 組`
            : "滞在中のお客様はいません",
        needsAttention: false,
      };
    case "guest-list":
      return {
        status: `${props.guestTotal} 名のお客様`,
        needsAttention: false,
      };
    case "reservation":
      return {
        status: `予約 ${props.reservationRows.length} 件`,
        needsAttention: brief.unresolvedCount > 0,
      };
  }
}

function TodaysInnSection({
  props,
  returnTo,
}: {
  props: TopShellProps;
  returnTo: string;
}) {
  const { brief } = props;
  const arrivalSplit = splitRepeatRows(brief.arrivals);
  return (
    <div className="flex flex-col gap-6">
      <IdentityCheckPanel
        brief={brief}
        unresolvedRows={props.todaysUnresolved.map((r) => ({
          id: r.id,
          bookerName: r.bookerName,
          checkInDate: r.checkInDate,
          checkOutDate: r.checkOutDate,
        }))}
        returnTo={returnTo}
      />
      <AvoidUnconfirmedNotice brief={brief} />
      {arrivalSplit.repeats.length > 0 && (
        <BriefList
          title={`リピーター到着（${arrivalSplit.repeats.length}）`}
          rows={arrivalSplit.repeats}
          emptyMessage=""
          emphasizeRepeats
          returnTo={returnTo}
        />
      )}
      <BriefList
        title={
          arrivalSplit.repeats.length > 0
            ? `その他の到着（${arrivalSplit.others.length}）`
            : `到着（${brief.arrivals.length}）`
        }
        rows={arrivalSplit.others}
        emptyMessage="本日の到着はありません。"
        returnTo={returnTo}
      />
      <RecognitionMetricsPanel brief={brief} />
    </div>
  );
}

function TodaysOutSection({
  brief,
  returnTo,
}: {
  brief: TodaysBrief;
  returnTo: string;
}) {
  const departureSplit = splitRepeatRows(brief.departures);
  return (
    <div className="flex flex-col gap-6">
      {departureSplit.repeats.length > 0 && (
        <BriefList
          title={`リピーター出発（${departureSplit.repeats.length}）`}
          rows={departureSplit.repeats}
          emptyMessage=""
          emphasizeRepeats
          returnTo={returnTo}
        />
      )}
      <BriefList
        title={
          departureSplit.repeats.length > 0
            ? `その他の出発（${departureSplit.others.length}）`
            : `出発（${brief.departures.length}）`
        }
        rows={departureSplit.others}
        emptyMessage="本日の出発はありません。"
        returnTo={returnTo}
      />
    </div>
  );
}

function stayingRows(rows: InHouseGuestRow[]): InHouseGuestRow[] {
  const sorted = rows
    .filter((r) => r.section === "in_house")
    .sort((a, b) => {
      if (a.isRepeatGuest !== b.isRepeatGuest) return a.isRepeatGuest ? -1 : 1;
      return a.displayName.localeCompare(b.displayName, "ja");
    });
  // トップの Stay Now は「滞在中のお客様」を見る場所なので、予約が重なってもお客様ごとに1行にする
  const seen = new Set<string>();
  return sorted.filter((r) => {
    if (seen.has(r.guestId)) return false;
    seen.add(r.guestId);
    return true;
  });
}

function StayNowSection({
  rows,
  returnTo,
}: {
  rows: InHouseGuestRow[];
  returnTo: string;
}) {
  const staying = stayingRows(rows);
  if (staying.length === 0) {
    return <p className="text-sm text-zinc-500">滞在中のお客様はいません。</p>;
  }
  return (
    <ul className="divide-y divide-zinc-100 rounded-xl border border-zinc-200 bg-white">
      {staying.map((row) => (
        <li key={row.reservationId} className="px-4 py-3 text-sm">
          <Link
            href={withReturnPath(`/guests/${row.guestId}`, returnTo)}
            className="font-medium text-blue-800 hover:underline"
          >
            {row.displayName}
          </Link>
          {row.isRepeatGuest && (
            <span className="ml-2 rounded bg-sky-800 px-2 py-0.5 text-xs font-semibold text-white">
              リピーター
            </span>
          )}
          <p className="mt-1 text-xs text-zinc-500">
            {row.checkInDate} – {row.checkOutDate}
            {row.roomLabel ? ` · ${row.roomLabel}` : ""}
          </p>
          {row.purpose && (
            <p className="mt-1 text-sm font-medium text-zinc-900">
              目的: {row.purpose}
            </p>
          )}
          {row.safetyLines.length > 0 && (
            <ul className="mt-1 space-y-0.5 text-xs text-red-900">
              {row.safetyLines.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          )}
          <span className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs">
            <Link
              href={withReturnPath(
                `/guests/${row.guestId}/stays/${row.reservationId}`,
                returnTo,
              )}
              className="inline-block py-1.5 text-blue-800 underline"
            >
              この滞在の記録
            </Link>
            <Link
              href={withReturnPath(`/guests/${row.guestId}#stay-history`, returnTo)}
              className="inline-block py-1.5 text-zinc-700 underline"
            >
              滞在履歴
            </Link>
            <Link
              href={withReturnPath(
                `/guests/${row.guestId}/record?reservationId=${row.reservationId}`,
                returnTo,
              )}
              className="inline-block py-1.5 text-zinc-700 underline"
            >
              記録する
            </Link>
          </span>
        </li>
      ))}
    </ul>
  );
}

/**
 * スマホの初期表示（左カード）用の簡易表示。
 * 名前とリピーターかどうかだけを出し、詳細は下部のボタンから全画面で開く。
 * 日付・目的・メモ・リンク類はここには出さない（Inn はオーナー指定、その他も同方針）。
 * Inn の到着では、同一人物の確認の対象の行にだけ左の赤い線を付ける。
 */
type PreviewName = {
  key: string;
  name: string;
  isRepeat: boolean;
  /** 行を押したときの掘り下げ先（お客様画面、または同一人物の確認） */
  href: string;
  /** 同一人物の候補が出ている人。行の左に赤い線だけを付け、文字では説明しない */
  needsCheck?: boolean;
};

function MobileNameList({
  label,
  rows,
  emptyMessage,
  total,
}: {
  label: string;
  rows: PreviewName[];
  emptyMessage: string;
  /** rows が先頭だけのときの全体数 */
  total?: number;
}) {
  return (
    <div className="rounded-xl border border-zinc-200 bg-white px-4 py-3">
      <h2 className="text-sm font-medium text-zinc-900">
        {label}（{total ?? rows.length}）
      </h2>
      {total !== undefined && total > rows.length && (
        <p className="mt-1 text-xs text-zinc-500">
          先頭の{rows.length}名だけ表示しています。
        </p>
      )}
      {rows.length === 0 ? (
        <p className="mt-2 text-sm text-zinc-500">{emptyMessage}</p>
      ) : (
        <ul className="mt-2 divide-y divide-zinc-100">
          {rows.map((row) => (
            <li key={row.key}>
              <Link
                href={row.href}
                className={`flex min-h-11 flex-wrap items-center gap-2 border-l-4 py-2 pl-2 text-sm ${
                  row.needsCheck ? "border-red-400" : "border-transparent"
                }`}
              >
                <span className="font-medium text-zinc-900">{row.name}</span>
                {row.isRepeat && (
                  <span className="rounded bg-sky-800 px-2 py-0.5 text-xs font-semibold text-white">
                    リピーター
                  </span>
                )}
                {row.needsCheck && <span className="sr-only">要確認</span>}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/**
 * スマホの Gestリスト左カード用の検索画面。
 * 狭い幅でも検索ボタンが隠れないよう縦並びにするだけで、
 * 検索の対象・結果の項目（なぜ出たかのヒット表示）は詳細と同じにする。
 */
function MobileGuestSearch({
  results,
  query,
  returnTo,
}: {
  results: GuestSearchResult[];
  query: string;
  returnTo: string;
}) {
  return (
    <div className="rounded-xl border border-zinc-200 bg-white px-4 py-3">
      <form method="get" action="/" className="flex flex-col gap-2">
        <input type="hidden" name="section" value="guest-list" />
        <input
          type="search"
          name="q"
          defaultValue={query}
          placeholder="名前・電話・メール・滞在日・部屋・目的・記録の言葉で探す"
          aria-label="お客様を検索"
          className="min-h-11 w-full rounded-md border border-zinc-300 bg-white px-3 text-sm"
        />
        <button
          type="submit"
          className="min-h-11 w-full rounded-md bg-zinc-900 px-4 text-sm font-medium text-white"
        >
          探す
        </button>
      </form>
      <p className="mt-2 text-xs text-zinc-500">
        記録に書かれた言葉で探します。同行の方、滞在目的、予約メモ、記録カテゴリ、時系列メモも対象です。
      </p>
      {/* 検索する前は検索画面だけにする（お客様の一覧は出さない） */}
      {query.trim() && (
        <p className="mt-3 text-sm text-zinc-600">
          「{query.trim()}」の結果: {results.length} 名
        </p>
      )}
      {query.trim() &&
        (results.length === 0 ? (
          <p className="mt-4 text-sm text-zinc-500">
            当たるお客様はいません。記録された言葉を変えて探してください。
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-zinc-100">
            {results.map((g) => (
              <li key={g.id} className="py-3">
                <Link
                  href={withReturnPath(`/guests/${g.id}`, returnTo)}
                  className="font-medium text-blue-800 hover:underline"
                >
                  {g.displayName}
                </Link>
              <p className="mt-1 text-xs text-zinc-500">
                予約 {g.linkedReservationCount} · 完了滞在 {g.completedStayCount}
                {g.contactEmail ? ` · ${g.contactEmail}` : ""}
                {g.contactPhone ? ` · ${g.contactPhone}` : ""}
              </p>
              {g.hits.length > 0 && (
                <ul className="mt-2 space-y-1 text-xs text-zinc-700">
                  {g.hits.map((hit, i) => (
                    <li key={`${hit.label}-${i}`}>
                      <span className="font-medium text-zinc-500">
                        {hit.label}:{" "}
                      </span>
                      {hit.text}
                    </li>
                  ))}
                </ul>
              )}
              </li>
            ))}
          </ul>
        ))}
    </div>
  );
}

function MobilePreview({
  id,
  props,
  onOpen,
  returnTo,
}: {
  id: TopSectionId;
  props: TopShellProps;
  onOpen: () => void;
  /** 行や赤い枠から進んだ先で、ここへ戻すためのトップの現在地 */
  returnTo: string;
}) {
  const { brief } = props;
  let body: ReactNode = null;
  switch (id) {
    case "todays-inn": {
      const candidateIds = new Set(brief.identityCandidateReservationIds);
      // 候補が出ている人を上に寄せる（左カードの並びだけ。詳細・PCの並びは変えない）
      const arrivalRows = [
        ...brief.arrivals.filter((r) => candidateIds.has(r.reservationId)),
        ...brief.arrivals.filter((r) => !candidateIds.has(r.reservationId)),
      ];
      body = (
        <div className="flex flex-col gap-4">
          {brief.identityCheckCount > 0 && (
            <Link
              href={withReturnPath("/resolution", returnTo)}
              className="block rounded-xl border-2 border-red-400 bg-red-50 px-4 py-3"
            >
              <h2 className="font-semibold text-red-950">
                同一人物の確認（要確認 {brief.identityCheckCount}）
              </h2>
              <p className="mt-1 text-xs text-red-900">
                同じお客様かどうか、まず確認してください。
              </p>
            </Link>
          )}
          <MobileNameList
            label="到着"
            rows={arrivalRows.map((row) => ({
              key: row.reservationId,
              name: row.displayName,
              isRepeat: row.isRepeatGuest,
              href: withReturnPath(row.primaryHref, returnTo),
              // 赤い線は、同一人物の候補が出ている人にだけ付ける
              needsCheck: candidateIds.has(row.reservationId),
            }))}
            emptyMessage="本日の到着はありません。"
          />
        </div>
      );
      break;
    }
    case "todays-out":
      body = (
        <MobileNameList
          label="出発"
          rows={brief.departures.map((row) => ({
            key: row.reservationId,
            name: row.displayName,
            isRepeat: row.isRepeatGuest,
            href: withReturnPath(row.primaryHref, returnTo),
          }))}
          emptyMessage="本日の出発はありません。"
        />
      );
      break;
    case "stay-now":
      body = (
        <MobileNameList
          label="滞在中"
          rows={stayingRows(props.inHouseRows).map((row) => ({
            key: row.reservationId,
            name: row.displayName,
            isRepeat: row.isRepeatGuest,
            href: withReturnPath(`/guests/${row.guestId}`, returnTo),
          }))}
          emptyMessage="滞在中のお客様はいません。"
        />
      );
      break;
    case "guest-list":
      // 左カードから直接探せるよう、最初から検索画面にする（対象・方針は詳細と同じ）
      body = (
        <MobileGuestSearch
          results={props.guestResults}
          query={props.guestQuery}
          returnTo={returnTo}
        />
      );
      break;
    case "reservation": {
      const upcoming = [...props.reservationRows]
        .sort((a, b) => a.checkInDate.localeCompare(b.checkInDate))
        .filter((r) => r.checkInDate >= brief.date);
      const shown = (upcoming.length > 0 ? upcoming : [...props.reservationRows].sort((a, b) => a.checkInDate.localeCompare(b.checkInDate))).slice(0, 8);
      body = (
        <div className="rounded-xl border border-zinc-200 bg-white px-4 py-3">
          <h2 className="text-sm font-medium text-zinc-900">
            {upcoming.length > 0 ? "これからの予約" : "予約"}（
            {upcoming.length > 0 ? upcoming.length : props.reservationRows.length}
            ）
          </h2>
          {shown.length < (upcoming.length > 0 ? upcoming.length : props.reservationRows.length) && (
            <p className="mt-1 text-xs text-zinc-500">
              先頭の{shown.length}件だけ表示しています。
            </p>
          )}
          {shown.length === 0 ? (
            <p className="mt-2 text-sm text-zinc-500">予約はまだありません。</p>
          ) : (
            <ul className="mt-2 divide-y divide-zinc-100">
              {shown.map((row) => (
                <li key={row.id}>
                  <Link
                    href={withReturnPath(
                      row.guestId
                        ? `/guests/${row.guestId}`
                        : `/resolution/${row.id}`,
                      returnTo,
                    )}
                    className="block min-h-11 py-2 text-sm"
                  >
                    <span className="font-medium text-zinc-900">
                      {row.displayName}
                    </span>
                    <span className="ml-2 text-xs text-zinc-600">
                      {row.checkInDate.slice(5).replace("-", "/")} 到着
                    </span>
                    {row.unresolved && (
                      <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 text-xs text-amber-900">
                        紐付け待ち
                      </span>
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      );
      break;
    }
  }
  const def = topSectionDef(id);
  return (
    <div>
      {body}
      {/* 件数が多いタブでも押し直さずに開けるよう、カードの下に留める */}
      <button
        type="button"
        onClick={onOpen}
        className="sticky bottom-2 mt-4 block min-h-11 w-full rounded-xl bg-zinc-900 px-4 py-3 text-center text-sm font-medium text-white shadow-lg hover:bg-zinc-800"
      >
        {def.navLabel}を開く
      </button>
    </div>
  );
}

function renderSectionContent(
  id: TopSectionId,
  props: TopShellProps,
  returnTo: string,
) {
  switch (id) {
    case "todays-inn":
      return <TodaysInnSection props={props} returnTo={returnTo} />;
    case "todays-out":
      return <TodaysOutSection brief={props.brief} returnTo={returnTo} />;
    case "stay-now":
      return <StayNowSection rows={props.inHouseRows} returnTo={returnTo} />;
    case "guest-list":
      return (
        <GuestSearch
          results={props.guestResults}
          query={props.guestQuery}
          formAction="/"
          hiddenSection="guest-list"
          returnTo={returnTo}
        />
      );
    case "reservation":
      return (
        <ReservationView
          rows={props.reservationRows}
          today={props.brief.date}
          returnTo={returnTo}
        />
      );
  }
}

/** トップの現在地 URL。お客様画面などから戻す先として使う。 */
function topHref(section: TopSectionId, full: boolean): string {
  const params = new URLSearchParams();
  if (section !== DEFAULT_TOP_SECTION_ID) params.set("section", section);
  if (full) params.set("view", "full");
  const qs = params.toString();
  return qs ? `/?${qs}` : "/";
}

export function TopShell(props: TopShellProps) {
  const [current, setCurrent] = useState<TopSectionId>(props.initialSection);
  // スマホで右の一覧を隠して1タブを全画面表示しているかどうか（PC幅では使わない）
  const [mobileFull, setMobileFull] = useState(props.initialFull);

  // URL（サーバーから渡る初期値）が変わったら表示を合わせる。
  // お客様画面などから戻ってきたときに、URL と違うタブが出るのを防ぐ。
  useEffect(() => {
    setCurrent(props.initialSection);
    setMobileFull(props.initialFull);
  }, [props.initialSection, props.initialFull]);

  // ブラウザの戻る/進むでは、URL に書かれたタブと全画面かどうかへ戻す。
  // タブ切替では履歴を積まないので、戻る操作で別のタブへは移らない。
  useEffect(() => {
    const onPopState = () => {
      const params = new URLSearchParams(window.location.search);
      const value = params.get("section");
      setCurrent(isTopSectionId(value) ? value : DEFAULT_TOP_SECTION_ID);
      setMobileFull(params.get("view") === "full");
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  const metas = useMemo(() => {
    const map = {} as Record<TopSectionId, SectionMeta>;
    for (const def of TOP_SECTION_DEFS) {
      map[def.id] = sectionMeta(def.id, props);
    }
    return map;
  }, [props]);

  const activeDef = topSectionDef(current);
  const activeMeta = metas[current];

  function writeUrl(url: URL, mode: "replace" | "push") {
    if (mode === "push") {
      window.history.pushState({ lanFull: true }, "", url);
    } else {
      window.history.replaceState(null, "", url);
    }
  }

  function selectSection(id: TopSectionId) {
    setCurrent(id);
    setMobileFull(false);
    const url = new URL(window.location.href);
    if (id === DEFAULT_TOP_SECTION_ID) {
      url.searchParams.delete("section");
    } else {
      url.searchParams.set("section", id);
    }
    url.searchParams.delete("view");
    if (id !== "guest-list") {
      url.searchParams.delete("q");
    }
    // タブの切替で履歴は積まない（戻る操作が別のタブへ行かないようにする）
    writeUrl(url, "replace");
    window.scrollTo({ top: 0 });
  }

  function openFull() {
    setMobileFull(true);
    const url = new URL(window.location.href);
    url.searchParams.set("view", "full");
    // 全画面を開く操作だけ履歴に残す。ブラウザの戻るで2画面へ帰れるようにする
    writeUrl(url, "push");
    window.scrollTo({ top: 0 });
  }

  function closeFull() {
    // 自分で開いた履歴が残っていれば、ブラウザの戻ると同じ動きにする
    const state = window.history.state as { lanFull?: boolean } | null;
    if (state?.lanFull) {
      window.history.back();
      return;
    }
    setMobileFull(false);
    const url = new URL(window.location.href);
    url.searchParams.delete("view");
    writeUrl(url, "replace");
  }

  return (
    <div className="mx-auto w-full max-w-5xl px-2 py-5 sm:px-6 sm:py-8">
      <div className="flex items-start gap-3 sm:gap-6">
        <div className="min-w-0 w-full flex-1">
          <header className="flex items-start justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-zinc-500">藍 ai</p>
              <p className="mt-0.5 text-sm text-zinc-500">{props.brief.date}</p>
            </div>
            <div className="flex items-center gap-3">
              <Link
                href="/import"
                className="text-sm text-zinc-600 underline hover:text-zinc-900"
              >
                取り込み
              </Link>
              <StaffLogoutButton />
            </div>
          </header>

          {props.notice === "unlinked" && (
            <p
              className="mt-4 rounded-lg border border-zinc-200 bg-zinc-50 px-4 py-3 text-sm text-zinc-800"
              role="status"
            >
              紐付けを外しました。この予約の間に書いた記録は予約に残り、正しいお客様に紐付け直すと、そのお客様の記録として引き継がれます。
            </p>
          )}

          <section aria-label={activeDef.title} className="mt-5">
            <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">
              {activeDef.title}
            </h1>
            <p className="mt-1 text-sm text-zinc-600">{activeMeta.status}</p>
            {/* スマホ: 左カードの簡易表示。PC幅では出さない */}
            <div className={mobileFull ? "hidden" : "mt-4 sm:hidden"}>
              <MobilePreview
                id={current}
                props={props}
                onOpen={openFull}
                returnTo={topHref(current, false)}
              />
            </div>
            {/* 詳細: PC幅では常時、スマホでは「開く」を押したときだけ全画面で出す */}
            <div className={mobileFull ? "mt-4" : "hidden sm:mt-4 sm:block"}>
              {mobileFull && (
                <button
                  type="button"
                  onClick={closeFull}
                  className="mb-3 inline-block min-h-11 py-2 text-sm font-medium text-zinc-700 underline sm:hidden"
                >
                  ← 一覧に戻る
                </button>
              )}
              {renderSectionContent(current, props, topHref(current, true))}
              {activeDef.openHref && activeDef.openLabel && (
                <Link
                  href={withReturnPath(
                    activeDef.openHref,
                    topHref(current, true),
                  )}
                  className="mt-5 block rounded-xl bg-zinc-900 px-4 py-3 text-center text-sm font-medium text-white hover:bg-zinc-800"
                >
                  {activeDef.openLabel}
                </Link>
              )}
            </div>
          </section>
        </div>

        <nav
          aria-label="セクション"
          className={`sticky top-2 w-[7.75rem] shrink-0 sm:top-6 sm:w-44 ${
            mobileFull ? "hidden sm:block" : ""
          }`}
        >
          <ul className="flex flex-col gap-1">
            {TOP_SECTION_DEFS.map((def) => {
              const selected = def.id === current;
              const meta = metas[def.id];
              return (
                <li key={def.id}>
                  <button
                    type="button"
                    onClick={() => selectSection(def.id)}
                    aria-current={selected ? "true" : undefined}
                    className={`relative w-full whitespace-nowrap rounded-full py-2.5 pl-3 pr-5 text-left text-xs leading-tight sm:pl-4 sm:text-sm ${
                      selected
                        ? `${def.pillClassName} font-semibold text-zinc-900`
                        : "text-zinc-700 hover:bg-zinc-100"
                    }`}
                  >
                    {def.navLabel}
                    {meta.needsAttention && (
                      <span
                        aria-label="要対応"
                        className="absolute right-2 top-1/2 h-2 w-2 -translate-y-1/2 rounded-full bg-red-600"
                      />
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>
      </div>
    </div>
  );
}
