import Link from "next/link";
import { buildInHouseBoard } from "@/lib/in-house/board";
import { dynamic } from "@/lib/route-segment-config";
import {
  returnLinkLabel,
  safeReturnPath,
  selfPath,
} from "@/lib/return-path";
import { InHouseTable } from "./in-house-table";

export { dynamic };

type Props = {
  searchParams: Promise<{ from?: string }>;
};

export default async function InHousePage({ searchParams }: Props) {
  const sp = await searchParams;
  const returnTo = safeReturnPath(sp.from);
  const self = selfPath("/in-house", returnTo);
  const board = buildInHouseBoard();

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-6 px-6 py-10">
      <header>
        <p className="text-sm text-zinc-500">
          <Link href={returnTo ?? "/"} className="underline">
            {returnLinkLabel(returnTo, "← 今日のブリーフ")}
          </Link>
        </p>
        <h1 className="mt-2 text-2xl font-semibold">館内のお客様</h1>
        <p className="mt-1 text-sm text-zinc-500">
          滞在・本日到着・本日出発（{board.date} · 館内タイムゾーン）
        </p>
      </header>
      {board.rows.length === 0 ? (
        <p className="text-sm text-zinc-600">対象のお客様はいません。</p>
      ) : (
        <InHouseTable rows={board.rows} returnTo={self} />
      )}
    </main>
  );
}