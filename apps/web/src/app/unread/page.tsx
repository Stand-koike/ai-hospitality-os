import Link from "next/link";
import {
  getSessionFromCookies,
  staffLabelFromSession,
} from "@/lib/auth/request-session";
import { buildUnreadFeed } from "@/lib/read/unread-feed";
import { dynamic } from "@/lib/route-segment-config";
import { UnreadList } from "./unread-list";

export { dynamic };

export default async function UnreadPage() {
  const session = await getSessionFromCookies();
  const staffName = staffLabelFromSession(session);
  const items = buildUnreadFeed(staffName);

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-6 px-6 py-10">
      <header>
        <p className="text-sm text-zinc-500">
          <Link href="/" className="underline">
            Brief
          </Link>
        </p>
        <h1 className="mt-2 text-2xl font-semibold">未読</h1>
        <p className="mt-1 text-sm text-zinc-500">
          他のスタッフが記録した申し送り・Moment（ログイン以降に作成されたもの）
        </p>
      </header>
      <UnreadList items={items} />
    </main>
  );
}