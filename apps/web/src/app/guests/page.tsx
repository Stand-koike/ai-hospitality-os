import Link from "next/link";
import { searchGuests } from "@/lib/guests/search";
import { listGuestsWithStats } from "@/lib/guests/stats";
import { dynamic } from "@/lib/route-segment-config";
import {
  returnLinkLabel,
  safeReturnPath,
  selfPath,
} from "@/lib/return-path";
import { GuestSearch } from "../guest-search";

export { dynamic };

type Props = {
  searchParams: Promise<{ q?: string; from?: string }>;
};

export default async function GuestsPage({ searchParams }: Props) {
  const sp = await searchParams;
  const guests = listGuestsWithStats();
  const query = sp.q ?? "";
  const results = searchGuests(query);
  const returnTo = safeReturnPath(sp.from);
  const self = selfPath("/guests", returnTo);

  return (
    <main className="mx-auto max-w-3xl px-6 py-10">
      <Link
        href={returnTo ?? "/?section=guest-list"}
        className="text-sm text-blue-700 underline"
      >
        {returnLinkLabel(returnTo, "← Gestリスト")}
      </Link>
      <h1 className="mt-3 text-2xl font-semibold">お客様一覧</h1>
      <p className="mt-2 text-sm text-zinc-600">
        紐付け済みのお客様（{guests.length} 件）
      </p>
      <div className="mt-6">
        <GuestSearch
          results={results}
          query={query}
          formAction="/guests"
          returnTo={self}
        />
      </div>
      {results.length === 0 && !query.trim() && (
        <p className="mt-8 text-zinc-500">
          まだ登録がありません。{" "}
          <Link href="/resolution" className="underline">
            同一人物の確認
          </Link>
          で新規作成してください。
        </p>
      )}
    </main>
  );
}
