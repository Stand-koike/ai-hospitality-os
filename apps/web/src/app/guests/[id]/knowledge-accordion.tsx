"use client";

import { useMemo } from "react";
import { formatFacilityDate } from "@/lib/time/format-facility";
import type { KnowledgeGroup } from "@/lib/guests/knowledge";

type DateGroup = {
  dateLabel: string;
  items: KnowledgeGroup["items"];
};

function groupItemsByDate(items: KnowledgeGroup["items"]): DateGroup[] {
  const map = new Map<string, KnowledgeGroup["items"]>();
  for (const item of items) {
    const key = formatFacilityDate(item.recordedAt);
    const bucket = map.get(key) ?? [];
    bucket.push(item);
    map.set(key, bucket);
  }
  return [...map.entries()]
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([dateLabel, groupItems]) => ({ dateLabel, items: groupItems }));
}

export function KnowledgeAccordion({ groups }: { groups: KnowledgeGroup[] }) {
  const defaultOpenCategory = useMemo(
    () => (groups.length === 1 ? groups[0]?.categoryId : null),
    [groups],
  );

  if (groups.length === 0) {
    return (
      <p className="mt-3 text-sm text-zinc-500">
        まだナレッジはありません。記録すると、滞在をまたいでここに残ります。
      </p>
    );
  }

  return (
    <div className="mt-3 space-y-2">
      {groups.map((group) => {
        const byDate = groupItemsByDate(group.items);
        const openByDefault = group.categoryId === defaultOpenCategory;
        return (
          <details
            key={group.categoryId}
            className="rounded-lg border border-zinc-200 bg-zinc-50/80"
            open={openByDefault}
          >
            <summary className="cursor-pointer list-none px-3 py-2.5 text-sm font-medium text-zinc-900 marker:content-none [&::-webkit-details-marker]:hidden">
              <span className="flex items-center justify-between gap-2">
                <span>{group.categoryLabel}</span>
                <span className="text-xs font-normal text-zinc-500">
                  {group.items.length} 件
                </span>
              </span>
            </summary>
            <div className="space-y-2 border-t border-zinc-200 px-3 py-2">
              {byDate.map((dateGroup) => (
                <details
                  key={`${group.categoryId}-${dateGroup.dateLabel}`}
                  className="rounded-md border border-zinc-100 bg-white"
                  open={byDate.length === 1}
                >
                  <summary className="cursor-pointer px-2 py-1.5 text-xs font-medium text-zinc-600 marker:content-none [&::-webkit-details-marker]:hidden">
                    {dateGroup.dateLabel}（{dateGroup.items.length}）
                  </summary>
                  <ul className="divide-y divide-zinc-100 px-2 pb-2">
                    {dateGroup.items.map((item) => (
                      <li key={item.id} className="py-2 text-sm text-zinc-800">
                        <p>{item.summary}</p>
                        <p className="mt-0.5 text-[11px] text-zinc-500">
                          {item.createdBy ? `${item.createdBy}` : "記入者なし"}
                        </p>
                      </li>
                    ))}
                  </ul>
                </details>
              ))}
            </div>
          </details>
        );
      })}
    </div>
  );
}