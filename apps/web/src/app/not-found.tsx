import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-lg flex-col justify-center px-6 py-12">
      <p className="text-sm font-medium text-zinc-500">藍 ai</p>
      <h1 className="mt-2 text-2xl font-semibold">ページが見つかりません</h1>
      <p className="mt-3 text-sm text-zinc-600">
        リンクが古いか、アドレスが誤っている可能性があります。
      </p>
      <Link
        href="/"
        className="mt-8 inline-block min-h-11 rounded-lg bg-zinc-900 px-4 py-3 text-center text-sm text-white"
      >
        今日のブリーフへ戻る
      </Link>
    </main>
  );
}