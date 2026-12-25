import Link from "next/link";
import { searchGuests } from "@/lib/guests/search";
import { listGuestsWithStats } from "@/lib/guests/stats";
import { dynamic } from "@/lib/route-segment-config";
import { GuestSearch } from "../guest-search";

export { dynamic };

type Props = {
  searchParams: Promise<{ q?: string }>;
};

export default async function GuestsPage({ searchParams }: Props) {
  const sp = await searchParams;
  const guests = listGuestsWithStats();
  const query = sp.q ?? "";
  const results = searchGuests(query);

  return (
    <main className="mx-auto max-w-3xl px-6 py-10">
      <Link href="/?section=guest-list" className="text-sm text-blue-700 underline">
        ← Gestリスト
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
