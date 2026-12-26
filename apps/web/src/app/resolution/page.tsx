import Link from "next/link";
import { listUnresolvedReservations } from "@/lib/repositories/reservations";
import { dynamic } from "@/lib/route-segment-config";
import {
  returnLinkLabel,
  safeReturnPath,
  selfPath,
  withReturnPath,
} from "@/lib/return-path";

export { dynamic };

type Props = {
  searchParams: Promise<{ from?: string }>;
};

export default async function ResolutionListPage({ searchParams }: Props) {
  const sp = await searchParams;
  const returnTo = safeReturnPath(sp.from);
  const self = selfPath("/resolution", returnTo);
  const unresolved = listUnresolvedReservations();

  return (
    <main className="mx-auto max-w-3xl px-6 py-10">
      <Link
        href={returnTo ?? "/"}
        className="text-sm text-blue-700 underline"
      >
        {returnLinkLabel(returnTo, "← 今日のブリーフ")}
      </Link>
      <h1 className="mt-3 text-2xl font-semibold">同一人物の確認</h1>
      <p className="mt-2 text-sm text-zinc-600">
        未紐付けの予約を既存のお客様に紐付けるか、新規で登録します（人の確認必須）。
      </p>
      {unresolved.length === 0 ? (
        <p className="mt-8 text-zinc-500">
          未解決の予約はありません。{" "}
          <Link href="/import" className="underline">取り込み</Link>
        </p>
      ) : (
        <ul className="mt-6 divide-y divide-zinc-200 rounded-xl border border-zinc-200 bg-white">
          {unresolved.map((r) => (
            <li key={r.id} className="px-4 py-3">
              <Link
                href={withReturnPath(`/resolution/${r.id}`, self)}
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
    </main>
  );
}
