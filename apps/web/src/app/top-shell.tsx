"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { TodaysBrief } from "@/lib/brief/today";
import { splitRepeatRows } from "@/lib/brief/sort-rows";
import type { InHouseGuestRow } from "@/lib/in-house/types";
import {
  BriefList,
  BriefSections,
  PendingRepeatMatchesPanel,
  RecognitionMetricsPanel,
} from "./brief-section";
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

export type GuestPreviewRow = {
  id: string;
  displayName: string;
};

type TopShellProps = {
  brief: TodaysBrief;
  initialSection: TopSectionId;
  inHouseRows: InHouseGuestRow[];
  guestPreview: GuestPreviewRow[];
  guestTotal: number;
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
  const metrics = brief.recognitionMetrics;
  switch (id) {
    case "today": {
      const parts: string[] = [];
      if (brief.arrivals.length > 0) parts.push(`到着 ${brief.arrivals.length} 組`);
      if (brief.departures.length > 0)
        parts.push(`出発 ${brief.departures.length} 組`);
      return {
        status:
          parts.length > 0
            ? parts.join(" ・ ")
            : "本日の到着・出発はありません",
        needsAttention: brief.avoidUnconfirmedNames.length > 0,
      };
    }
    case "repeat": {
      const repeatArrivals = brief.arrivals.filter((r) => r.isRepeatGuest).length;
      if (metrics.prepRemainingNames.length > 0) {
        return {
          status: `まだ：準備残り ${metrics.prepRemainingNames.length} 組`,
          needsAttention: true,
        };
      }
      if (brief.pendingRepeatMatches.length > 0) {
        return {
          status: `まだ：リピート候補の確認 ${brief.pendingRepeatMatches.length} 件`,
          needsAttention: true,
        };
      }
      return {
        status:
          repeatArrivals > 0
            ? `リピーター到着 ${repeatArrivals} 組`
            : "本日のリピーター到着はありません",
        needsAttention: false,
      };
    }
    case "in-house":
      return {
        status:
          brief.inHouseCount > 0
            ? `館内滞在 ${brief.inHouseCount} 組`
            : "館内滞在はいません",
        needsAttention: false,
      };
    case "resolution":
      return {
        status:
          brief.unresolvedCount > 0
            ? `まだ：紐付け待ち ${brief.unresolvedCount} 件`
            : "紐付け待ちはありません",
        needsAttention: brief.unresolvedCount > 0,
      };
    case "guests":
      return {
        status: `${props.guestTotal} 名のお客様`,
        needsAttention: false,
      };
    case "import":
      return { status: "予約データの追加・更新", needsAttention: false };
  }
}

function InHouseSection({ rows }: { rows: InHouseGuestRow[] }) {
  const staying = rows.filter((r) => r.section === "in_house");
  if (staying.length === 0) {
    return <p className="text-sm text-zinc-500">館内滞在のお客様はいません。</p>;
  }
  return (
    <ul className="divide-y divide-zinc-100 rounded-xl border border-zinc-200 bg-white">
      {staying.slice(0, 8).map((row) => (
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
          {row.safetyLines.length > 0 && (
            <ul className="mt-1 space-y-0.5 text-xs text-red-900">
              {row.safetyLines.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          )}
        </li>
      ))}
    </ul>
  );
}

function ResolutionSection({ props }: { props: TopShellProps }) {
  return (
    <div className="flex flex-col gap-4">
      <PendingRepeatMatchesPanel brief={props.brief} />
      {props.unresolvedPreview.length === 0 ? (
        <p className="text-sm text-zinc-500">未解決の予約はありません。</p>
      ) : (
        <ul className="divide-y divide-zinc-100 rounded-xl border border-zinc-200 bg-white">
          {props.unresolvedPreview.slice(0, 8).map((r) => (
            <li key={r.id} className="px-4 py-3 text-sm">
              <Link
                href={`/resolution/${r.id}`}
                className="font-medium text-blue-800 hover:underline"
              >
                {r.bookerName}
              </Link>
              <p className="mt-1 text-xs text-zinc-500">
                {r.checkInDate} – {r.checkOutDate} · {r.externalReservationId}
              </p>
            </li>
          ))}
        </ul>
      )}
      {props.brief.unresolvedCount > props.unresolvedPreview.length && (
        <p className="text-xs text-zinc-500">
          ほか {props.brief.unresolvedCount - props.unresolvedPreview.length} 件は「開く」から確認できます。
        </p>
      )}
    </div>
  );
}

function GuestsSection({ props }: { props: TopShellProps }) {
  if (props.guestPreview.length === 0) {
    return <p className="text-sm text-zinc-500">まだ登録がありません。</p>;
  }
  return (
    <ul className="divide-y divide-zinc-100 rounded-xl border border-zinc-200 bg-white">
      {props.guestPreview.slice(0, 8).map((g) => (
        <li key={g.id} className="px-4 py-3 text-sm">
          <Link
            href={`/guests/${g.id}`}
            className="font-medium text-blue-800 hover:underline"
          >
            {g.displayName}
          </Link>
        </li>
      ))}
    </ul>
  );
}

function RepeatSection({ brief }: { brief: TodaysBrief }) {
  const arrivalSplit = splitRepeatRows(brief.arrivals);
  const departureSplit = splitRepeatRows(brief.departures);
  const hasAny = arrivalSplit.repeats.length > 0 || departureSplit.repeats.length > 0;
  return (
    <div className="flex flex-col gap-4">
      <RecognitionMetricsPanel brief={brief} />
      <PendingRepeatMatchesPanel brief={brief} />
      {arrivalSplit.repeats.length > 0 && (
        <BriefList
          title={`リピーター到着（${arrivalSplit.repeats.length}）`}
          rows={arrivalSplit.repeats}
          emptyMessage=""
          emphasizeRepeats
        />
      )}
      {departureSplit.repeats.length > 0 && (
        <BriefList
          title={`リピーター出発（${departureSplit.repeats.length}）`}
          rows={departureSplit.repeats}
          emptyMessage=""
          emphasizeRepeats
        />
      )}
      {!hasAny && (
        <p className="text-sm text-zinc-500">
          本日のリピーター到着・出発はありません。
        </p>
      )}
    </div>
  );
}

function renderSectionContent(id: TopSectionId, props: TopShellProps) {
  switch (id) {
    case "today":
      return <BriefSections brief={props.brief} />;
    case "repeat":
      return <RepeatSection brief={props.brief} />;
    case "in-house":
      return <InHouseSection rows={props.inHouseRows} />;
    case "resolution":
      return <ResolutionSection props={props} />;
    case "guests":
      return <GuestsSection props={props} />;
    case "import":
      return (
        <p className="text-sm leading-relaxed text-zinc-600">
          標準 CSV・手動登録・表データは同一パイプラインで取り込みます。予約の追加や更新は「取り込みを開く」から行ってください。
        </p>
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
            <StaffLogoutButton />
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
