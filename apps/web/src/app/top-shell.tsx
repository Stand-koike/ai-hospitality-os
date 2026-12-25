"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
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

export type UnresolvedPreviewRow = {
  id: string;
  bookerName: string;
  checkInDate: string;
  checkOutDate: string;
  externalReservationId: string;
};

type TopShellProps = {
  brief: TodaysBrief;
  initialSection: TopSectionId;
  inHouseRows: InHouseGuestRow[];
  guestResults: GuestSearchResult[];
  guestQuery: string;
  guestTotal: number;
  reservationRows: ReservationViewRow[];
  unresolvedPreview: UnresolvedPreviewRow[];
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
      const checkCount =
        brief.pendingRepeatMatches.length + brief.unresolvedCount;
      return {
        status:
          brief.arrivals.length > 0
            ? `本日の到着 ${brief.arrivals.length} 組`
            : "本日の到着はありません",
        needsAttention: checkCount > 0 || brief.avoidUnconfirmedNames.length > 0,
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

function TodaysInnSection({ props }: { props: TopShellProps }) {
  const { brief } = props;
  const arrivalSplit = splitRepeatRows(brief.arrivals);
  return (
    <div className="flex flex-col gap-6">
      <IdentityCheckPanel
        brief={brief}
        unresolvedRows={props.unresolvedPreview.map((r) => ({
          id: r.id,
          bookerName: r.bookerName,
          checkInDate: r.checkInDate,
          checkOutDate: r.checkOutDate,
        }))}
      />
      <AvoidUnconfirmedNotice brief={brief} />
      {arrivalSplit.repeats.length > 0 && (
        <BriefList
          title={`リピーター到着（${arrivalSplit.repeats.length}）`}
          rows={arrivalSplit.repeats}
          emptyMessage=""
          emphasizeRepeats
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
      />
      <RecognitionMetricsPanel brief={brief} />
    </div>
  );
}

function TodaysOutSection({ brief }: { brief: TodaysBrief }) {
  const departureSplit = splitRepeatRows(brief.departures);
  return (
    <div className="flex flex-col gap-6">
      {departureSplit.repeats.length > 0 && (
        <BriefList
          title={`リピーター出発（${departureSplit.repeats.length}）`}
          rows={departureSplit.repeats}
          emptyMessage=""
          emphasizeRepeats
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
      />
    </div>
  );
}

function StayNowSection({ rows }: { rows: InHouseGuestRow[] }) {
  const staying = rows
    .filter((r) => r.section === "in_house")
    .sort((a, b) => {
      if (a.isRepeatGuest !== b.isRepeatGuest) return a.isRepeatGuest ? -1 : 1;
      return a.displayName.localeCompare(b.displayName, "ja");
    });
  if (staying.length === 0) {
    return <p className="text-sm text-zinc-500">滞在中のお客様はいません。</p>;
  }
  return (
    <ul className="divide-y divide-zinc-100 rounded-xl border border-zinc-200 bg-white">
      {staying.map((row) => (
        <li key={row.reservationId} className="px-4 py-3 text-sm">
          <Link
            href={`/guests/${row.guestId}`}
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
          <span className="mt-2 flex flex-wrap gap-3 text-xs">
            <Link
              href={`/guests/${row.guestId}/stays/${row.reservationId}`}
              className="text-blue-800 underline"
            >
              この滞在の記録
            </Link>
            <Link
              href={`/guests/${row.guestId}#stay-history`}
              className="text-zinc-700 underline"
            >
              滞在履歴
            </Link>
            <Link
              href={`/guests/${row.guestId}/record?reservationId=${row.reservationId}`}
              className="text-zinc-700 underline"
            >
              記録する
            </Link>
          </span>
        </li>
      ))}
    </ul>
  );
}

function renderSectionContent(id: TopSectionId, props: TopShellProps) {
  switch (id) {
    case "todays-inn":
      return <TodaysInnSection props={props} />;
    case "todays-out":
      return <TodaysOutSection brief={props.brief} />;
    case "stay-now":
      return <StayNowSection rows={props.inHouseRows} />;
    case "guest-list":
      return (
        <GuestSearch
          results={props.guestResults}
          query={props.guestQuery}
          formAction="/"
          hiddenSection="guest-list"
        />
      );
    case "reservation":
      return (
        <ReservationView rows={props.reservationRows} today={props.brief.date} />
      );
  }
}

export function TopShell(props: TopShellProps) {
  const [current, setCurrent] = useState<TopSectionId>(props.initialSection);

  useEffect(() => {
    const onPopState = () => {
      const value = new URLSearchParams(window.location.search).get("section");
      setCurrent(isTopSectionId(value) ? value : DEFAULT_TOP_SECTION_ID);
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

  function selectSection(id: TopSectionId) {
    setCurrent(id);
    const url = new URL(window.location.href);
    if (id === DEFAULT_TOP_SECTION_ID) {
      url.searchParams.delete("section");
    } else {
      url.searchParams.set("section", id);
    }
    if (id !== "guest-list") {
      url.searchParams.delete("q");
    }
    window.history.pushState(null, "", url);
    window.scrollTo({ top: 0 });
  }

  return (
    <div className="mx-auto w-full max-w-5xl px-2 py-5 sm:px-6 sm:py-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:gap-6">
        <div className="order-2 min-w-0 w-full flex-1 sm:order-1">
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
            <div className="mt-4">{renderSectionContent(current, props)}</div>
            {activeDef.openHref && activeDef.openLabel && (
              <Link
                href={activeDef.openHref}
                className="mt-5 block rounded-xl bg-zinc-900 px-4 py-3 text-center text-sm font-medium text-white hover:bg-zinc-800"
              >
                {activeDef.openLabel}
              </Link>
            )}
          </section>
        </div>

        <nav
          aria-label="セクション"
          className="sticky top-2 order-1 w-full shrink-0 sm:top-6 sm:order-2 sm:w-44"
        >
          <ul className="flex flex-row gap-1 overflow-x-auto pb-1 sm:flex-col sm:overflow-visible sm:pb-0">
            {TOP_SECTION_DEFS.map((def) => {
              const selected = def.id === current;
              const meta = metas[def.id];
              return (
                <li key={def.id} className="shrink-0 sm:shrink">
                  <button
                    type="button"
                    onClick={() => selectSection(def.id)}
                    aria-current={selected ? "true" : undefined}
                    className={`relative w-auto whitespace-nowrap rounded-full py-2.5 pl-3 pr-5 text-left text-[13px] leading-tight sm:w-full sm:py-2.5 sm:pl-4 sm:text-sm ${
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
