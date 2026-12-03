import { formatFacilityDate } from "@/lib/time/format-facility";
import type { KnowledgeGroup } from "@/lib/guests/knowledge";

export function KnowledgeList({ groups }: { groups: KnowledgeGroup[] }) {
  if (groups.length === 0) {
    return (
      <p className="mt-3 text-sm text-zinc-500">
        まだナレッジはありません。記録すると、滞在をまたいでここに残ります。
      </p>
    );
  }
  return (
    <div className="mt-3 space-y-4">
      {groups.map((group) => (
        <div key={group.categoryId}>
          <h3 className="text-xs font-semibold tracking-wide text-zinc-500">
            {group.categoryLabel}
          </h3>
          <ul className="mt-1 space-y-2">
            {group.items.map((item) => (
              <li key={item.id} className="text-sm text-zinc-800">
                <p>{item.summary}</p>
                <p className="mt-0.5 text-[11px] text-zinc-500">
                  {formatFacilityDate(item.recordedAt)}
                  {item.createdBy ? ` · ${item.createdBy}` : ""}
                </p>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
