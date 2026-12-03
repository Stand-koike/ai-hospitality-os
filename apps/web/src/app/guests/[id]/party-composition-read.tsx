type Party = {
  adultsCount: number;
  childrenCount: number;
  relationshipLabel: string | null;
  memberNames: string | null;
} | null;

export function PartyCompositionRead({ party }: { party: Party }) {
  if (!party) {
    return (
      <p className="mt-3 text-sm text-zinc-500">同行構成はまだありません。</p>
    );
  }
  const names = (party.memberNames ?? "")
    .split(/[、,\n]/)
    .map((s) => s.trim())
    .filter(Boolean);
  return (
    <dl className="mt-3 space-y-1 text-sm text-zinc-700">
      <div>
        <dt className="inline text-zinc-500">人数: </dt>
        <dd className="inline">
          大人 {party.adultsCount} / 子ども {party.childrenCount}
        </dd>
      </div>
      {party.relationshipLabel && (
        <div>
          <dt className="inline text-zinc-500">関係: </dt>
          <dd className="inline">{party.relationshipLabel}</dd>
        </div>
      )}
      {names.length > 0 && (
        <div>
          <dt className="inline text-zinc-500">お名前: </dt>
          <dd className="inline">{names.join("、")}</dd>
        </div>
      )}
    </dl>
  );
}
